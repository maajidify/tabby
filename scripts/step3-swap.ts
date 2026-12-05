// Read-only Sepolia preview. Run with Node 22.18+ and the owner key in its local role file.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {encodeFunctionData as encode, decodeFunctionResult as decode, encodeAbiParameters,
  parseAbiParameters, erc20Abi, toFunctionSelector, toHex, parseAbi, hashTypedData} from 'viem';
import {privateKeyToAccount} from 'viem/accounts';
import {basicAccountAbi as abi} from '@bloxchain/sdk/abi';
import {buildMetaTxTypedData} from '@bloxchain/sdk';
import {account, weth, usdc, router, quoter, invoice, inputCap, allowanceData, swapData, swapAbi, quoteAbi} from '../chain/uniswap.ts';

const owner = '0xcdb08382062ebae1678ac1a5962ee6386e9cd789';
const broadcaster = '0x04eb2f9a9cddb66ca0c2767609b6f7d84757301f';
const ownerRole = '0xb19546dff01e856fb3f010c267a7b1c60363cf8a4664e21cc89c26224620214e';
const relayRole = '0x4a20cc833c13f0b7e71c8c74810a8f97737829513da1fbb806c0d9d370cf497e';
const pack = (types, args) => encodeAbiParameters(parseAbiParameters(types), args);
const selector = name => toFunctionSelector(abi.find(f => f.name === name));
const funds = {approve: 'approve(address,uint256)', swap: 'exactOutputSingle((address,address,uint24,address,uint256,uint256,uint160))'};
const hex = n => toHex(BigInt(n));
const bufferGas = gas => ((gas * 145n / 100n + 9999n) / 10000n) * 10000n;
const envValue = (file, key) => readFileSync(file, 'utf8').split(/\r?\n/).find(s => s.startsWith(key + '='))?.slice(key.length + 1).trim();

export async function preview(rpc, localSigner) {
  assert.equal(Number(await rpc('eth_chainId', [])),11155111);
  const head = await rpc('eth_getBlockByNumber',['latest',false]);
  const block = await rpc('eth_getBlockByNumber',[hex(BigInt(head.number)-2n),false]);
  const at = block.number, timestamp = BigInt(block.timestamp) + 1n, deadline = timestamp + 1n;
  // The simulated block is just after the snapshot. Every signature is already expired on live Sepolia.
  assert.ok(deadline < BigInt(head.timestamp));
  const priority = 1_000_000n;
  const feeCap = BigInt(head.baseFeePerGas) * 2n + priority;
  const modelPrice = BigInt(head.baseFeePerGas) + priority;
  const sim = async calls => (await rpc('eth_simulateV1',[{blockStateCalls:[{
    blockOverrides:{time:hex(timestamp),baseFeePerGas:head.baseFeePerGas},calls
  }],validation:false},at]))[0].calls;
  let sequence = [];
  async function read(to, contract, fn, args=[]) {
    const data = encode({abi:contract,functionName:fn,args});
    const results = await sim([...sequence,{from:owner,to,data}]);
    const last = results.at(-1);
    if (Number(last.status)!==1) throw Error('Read failed: '+fn+' '+(last.error?.data?.slice(0,10)??''));
    return decode({abi:contract,functionName:fn,data:last.returnData});
  }
  const state = (fn,args=[]) => read(account,abi,fn,args);
  const balance = token => read(token,erc20Abi,'balanceOf',[account]);
  const allowance = () => read(weth,erc20Abi,'allowance',[account,router]);
  const initialUSDC = await balance(usdc), initialWETH = await balance(weth);
  const output = invoice-initialUSDC;
  if (output<=0n) return {block:Number(at),initialUSDC,swapRequired:false};
  const wrappedNative = await read(router,parseAbi(['function WETH9() view returns (address)']),'WETH9');
  assert.equal(wrappedNative.toLowerCase(),weth);
  const quotes = [];
  for(const fee of [100,500,3000,10000]){
    const data = encode({abi:quoteAbi,functionName:'quoteExactOutputSingle',args:[{tokenIn:weth,tokenOut:usdc,amount:output,fee,sqrtPriceLimitX96:0n}]});
    const [r] = await sim([{from:owner,to:quoter,data}]);
    if(Number(r.status)===1){
      const [amount] = decode({abi:quoteAbi,functionName:'quoteExactOutputSingle',data:r.returnData});
      if(amount>0n) quotes.push({fee,amount});
    }
  }
  assert.ok(quotes.length,'no viable quote');
  const best = quotes.reduce((a,b)=>a.amount<=b.amount?a:b);
  const cap = inputCap(best.amount), wrap = cap>initialWETH?cap-initialWETH:0n;
  assert.equal(await allowance(),0n,'unexpected existing router allowance');
  const ownerETH = BigInt(await rpc('eth_getBalance',[owner,at]));
  const relayETH = BigInt(await rpc('eth_getBalance',[broadcaster,at]));
  const version = await state('protocolVersion');
  const signer = localSigner();
  assert.equal(signer.address.toLowerCase(),owner);
  const registered = await state('getSupportedFunctions');
  const functions = [
    {signature:funds.approve,name:'TABBY_WETH_APPROVE',target:weth},
    {signature:funds.swap,name:'TABBY_UNISWAP_EXACT_OUTPUT',target:router}
  ].map(f=>({...f,sel:toFunctionSelector(f.signature)}));
  const guardActions = [], roleActions = [];
  for(const f of functions){
    let targets = [];
    if(registered.includes(f.sel)){
      const schema = await state('getFunctionSchema',[f.sel]);
      assert.equal(schema.supportedActionsBitmap & 72,72);
      targets = (await state('getFunctionWhitelistTargets',[f.sel])).map(x=>x.toLowerCase());
    }else guardActions.push({actionType:2,data:pack('string,string,uint8[]',[f.signature,f.name,[3,6]])});
    assert.ok(targets.every(t=>t===f.target.toLowerCase()),'existing allowlist exceeds scope');
    if(!targets.length) guardActions.push({actionType:0,data:pack('bytes4,address',[f.sel,f.target])});
  }
  for(const [role,actions] of [[ownerRole,8],[relayRole,64]]){
    const existing = await state('getActiveRolePermissions',[role]);
    for(const f of functions){
      const prior = existing.find(p=>p.functionSelector===f.sel);
      if(prior){assert.equal(prior.grantedActionsBitmap,actions);continue;}
      roleActions.push({actionType:4,data:pack('bytes32,(bytes4,uint16,bytes4[])',[role,[f.sel,actions,[f.sel]]])});
    }
  }
  async function governed(target,data,handler){
    const sel=data.slice(0,10), payload='0x'+data.slice(10);
    const schema = await state('getFunctionSchema',[sel]), nonce = await state('getSignerNonce',[owner]);
    const params={chainId:11155111n,nonce,handlerContract:account,handlerSelector:selector(handler),action:3,deadline,maxGasPrice:feeCap,signer:owner};
    const meta=await state('generateUnsignedMetaTransactionForNew',[owner,target,0n,0n,schema.operationType,sel,payload,params]);
    const p=meta.txRecord.params;
    assert.equal(p.target.toLowerCase(),target.toLowerCase());assert.equal(p.requester.toLowerCase(),owner);
    assert.equal(p.value,0n);assert.equal(p.gasLimit,0n);assert.equal(p.operationType,schema.operationType);
    assert.equal(meta.txRecord.txId,0n);assert.equal(meta.txRecord.payment.nativeTokenAmount+meta.txRecord.payment.erc20TokenAmount,0n);
    assert.equal(p.executionSelector,sel);assert.equal(p.executionParams,payload);assert.equal(meta.data,data);
    for(const [k,v] of Object.entries(params)){
      const normalize=x=>typeof x==='string'?x.toLowerCase():x;
      assert.equal(normalize(meta.params[k]),normalize(v));
    }
    const typed=buildMetaTxTypedData(meta,account,11155111n,version);
    assert.equal(hashTypedData(typed),meta.message);meta.signature=await signer.signTypedData(typed);
    return encode({abi,functionName:handler,args:[meta]});
  }
  const relayCaps={guard:24_000_000n,roles:22_000_000n,approve:6_000_000n,swap:7_000_000n,clear:5_000_000n};
  if(!guardActions.length) delete relayCaps.guard;
  if(!roleActions.length) delete relayCaps.roles;
  async function pass(limits){
    sequence=[];const rows=[];
    async function add(name,from,to,data,value=0n){
      const tx={from,to,data,value:hex(value),gas:hex(limits[name]),maxFeePerGas:hex(feeCap),maxPriorityFeePerGas:hex(priority)};
      const res=(await sim([...sequence,tx])).at(-1);
      if(Number(res.status)!==1)throw Error(name+' reverted '+(res.error?.data?.slice(0,10)??res.error?.message));
      sequence.push(tx);rows.push({name,gas:BigInt(res.gasUsed),peak:BigInt(res.maxUsedGas??res.gasUsed),limit:limits[name]});
    }
    const reserve=Object.keys(relayCaps).reduce((sum,k)=>sum+limits[k]*feeCap,0n);
    const topup=reserve>relayETH?reserve-relayETH:0n;
    if(topup) await add('topup',owner,broadcaster,'0x',topup);
    if(wrap){
      await add('wrap',owner,weth,'0xd0e30db0',wrap);
      await add('fund',owner,weth,encode({abi:erc20Abi,functionName:'transfer',args:[account,wrap]}));
      assert.equal(await balance(weth),initialWETH+wrap);
    }
    if(guardActions.length){
      const data=encode({abi,functionName:'executeGuardConfigBatch',args:[guardActions]});
      await add('guard',broadcaster,account,await governed(account,data,'guardConfigBatchRequestAndApprove'));
    }
    for(const f of functions) assert.deepEqual((await state('getFunctionWhitelistTargets',[f.sel])).map(x=>x.toLowerCase()),[f.target.toLowerCase()]);
    if(roleActions.length){
      const data=encode({abi,functionName:'executeRoleConfigBatch',args:[roleActions]});
      await add('roles',broadcaster,account,await governed(account,data,'roleConfigBatchRequestAndApprove'));
    }
    for(const [r,n] of [[ownerRole,8],[relayRole,64]]){
      const permissions=await state('getActiveRolePermissions',[r]);
      for(const f of functions) assert.equal(permissions.find(p=>p.functionSelector===f.sel)?.grantedActionsBitmap,n);
    }
    const exec='requestAndApproveExecution';
    await add('approve',broadcaster,account,await governed(weth,allowanceData(router,cap),exec));
    assert.equal(await allowance(),cap);
    await add('swap',broadcaster,account,await governed(router,swapData(output,cap,best.fee),exec));
    const finalUSDC=await balance(usdc), finalWETH=await balance(weth);
    const spent=initialWETH+wrap-finalWETH;
    assert.equal(finalUSDC,invoice);assert.ok(spent>0n&&spent<=cap);
    if(await allowance()>0n) await add('clear',broadcaster,account,await governed(weth,allowanceData(router,0n),exec));
    assert.equal(await allowance(),0n);
    return {rows,topup,finalUSDC,finalWETH,spent};
  }
  const generous={topup:600_000n,wrap:1_000_000n,fund:1_000_000n,...relayCaps};
  const draft=await pass(generous), limits={...generous};
  for(const row of draft.rows)limits[row.name]=bufferGas(row.peak);
  const result=await pass(limits);
  const gas=result.rows.reduce((s,r)=>s+r.gas,0n), maxGas=result.rows.reduce((s,r)=>s+r.limit,0n);
  return {block:Number(at),feeBlock:Number(head.number),ownerETH,relayETH,initialUSDC,initialWETH,output,quotes,best,cap,wrap,...result,gas,maxGas,modelPrice,feeCap,estimatedETHWei:gas*modelPrice,maxFeesWei:maxGas*feeCap};
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const url=process.env.RPC_URL||envValue('.env','RPC_URL');
  const rpc=async(method,params)=>{
    assert.ok(['eth_chainId','eth_getBalance','eth_getBlockByNumber','eth_simulateV1'].includes(method));
    const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:1,jsonrpc:'2.0',method,params})});
    const body=await response.json();if(!response.ok||body.error)throw Error('RPC failed for '+method+' ('+response.status+')');return body.result;
  };
  preview(rpc,()=>privateKeyToAccount(envValue('.wallets/owner/.env','OWNER_PRIVATE_KEY')))
    .then(result=>console.log(JSON.stringify(result,(_,v)=>typeof v==='bigint'?v.toString():v,2)))
    .catch(e=>{console.error(String(e.message).replace(/0x[0-9a-f]{64,}/gi,'[hex]').slice(0,200));process.exitCode=1;});
}
