import {basicAccountAbi} from '@bloxchain/sdk/abi';
import {buildMetaTxTypedData} from '@bloxchain/sdk';
import {createPublicClient, decodeFunctionData, erc20Abi, http, keccak256,
  parseEventLogs, parseTransaction, recoverTransactionAddress, verifyTypedData} from 'viem';
import type {Hex,Address} from 'viem';
import {sepolia} from 'viem/chains';
import {account,usdc} from './uniswap.ts';
import {resolveProvider} from './discovery.ts';
import {policy,Purchases} from '../agent/purchase.ts';
import type {Job,Invoice} from '../agent/purchase.ts';

const relay='0x04eb2f9a9cddb66ca0c2767609b6f7d84757301f';
const same=(a:string,b:string)=>a.toLowerCase()===b.toLowerCase();
import {paymentData,readOwner} from './payment.ts';
export {paymentData} from './payment.ts';

export async function settle(book: Purchases,job: Job,i: Invoice,rpcURL: string,raw?: Hex, transport=http(rpcURL),onBroadcast?:(hash:Hex)=>Promise<void>,stopAt=Infinity,beforeSend?:(hash:Hex)=>Promise<void>) {
  const state=book.existing(job,i);
  if(!state)throw Error('Reserve the purchase first');
  if(state.status==='paid'||state.status==='failed')return state;
  const client=createPublicClient({chain:sepolia,transport});
  if(await client.getChainId()!==sepolia.id)throw Error('Expected Sepolia');
  const hash=raw?keccak256(raw):state.hash as Hex;
  if(!hash || (state.hash && state.hash!==hash))throw Error('Missing or different authorized transaction');
  const reconcile=async()=>{
    let r;
    try {r=await client.getTransactionReceipt({hash});}
    catch(e){if(e instanceof Error && e.name==='TransactionReceiptNotFoundError')return;throw e;}
    if(!r.to||!same(r.to,account)||!same(r.from,relay))throw Error('Unexpected settlement receipt');
    const transfers=parseEventLogs({abi:erc20Abi,eventName:'Transfer',logs:r.logs.filter(l=>same(l.address,usdc))});
    const paid=r.status==='success' && transfers.some(l=>same(l.args.from,account)&&same(l.args.to,i.payee)&&l.args.value===BigInt(i.amount));
    return book.finish(job,i,hash,paid?{jobId:job.id,invoiceId:i.id,payee:i.payee,amount:i.amount,hash,block:r.blockNumber.toString()}:undefined);
  };
  if(state.status==='submitted'){
    const found=await reconcile();
    if(found||!raw)return found??state;
    try{await client.getTransaction({hash});return state;}
    catch(e){if(!(e instanceof Error) || e.name!=='TransactionNotFoundError')throw e;}
  }
  const refused=policy(job,i);if(refused)throw Error(refused);
  if(!raw)throw Error('Owner-authorized, broadcaster-signed transaction required');
  const tx=parseTransaction(raw);
  if(tx.type!=='eip1559'||tx.chainId!==sepolia.id||!tx.to||!same(tx.to,account)||!tx.data||
     (tx.value??0n)!==0n||!same(await recoverTransactionAddress({serializedTransaction:raw}),relay))throw Error('Unexpected relay envelope');
  const action=decodeFunctionData({abi:basicAccountAbi,data:tx.data});
  if(action.functionName!=='requestAndApproveExecution')throw Error('Only the governed payment handler is allowed');
  const meta=action.args[0],p=meta.txRecord.params,m=meta.params,pay=meta.txRecord.payment,data=paymentData(i);
  const [block,owner]=await Promise.all([client.getBlock(),readOwner(client)]);
  if(!same(p.target,usdc)||!same(p.requester,owner)||p.value!==0n||p.executionSelector!==data.slice(0,10)||
     p.executionParams!=='0x'+data.slice(10)||meta.data!==data||meta.txRecord.txId!==0n||
     pay.nativeTokenAmount!==0n||pay.erc20TokenAmount!==0n||!same(m.signer,owner)||m.chainId!==11155111n||
     !same(m.handlerContract,account)||m.handlerSelector!==tx.data.slice(0,10)||m.action!==3||
     m.deadline>BigInt(i.expires)||m.deadline<=block.timestamp)throw Error('Signed payment differs from the validated invoice');
  const read=async(functionName:'protocolVersion'|'getSignerNonce',args:readonly Address[]=[])=>client.readContract({
    address:account,abi:basicAccountAbi,functionName,args,account:owner
  });
  const version=await read('protocolVersion');
  if(!await verifyTypedData({...buildMetaTxTypedData(meta,account,11155111n,version),address:owner,signature:meta.signature}) ||
     await read('getSignerNonce',[owner])!==m.nonce)throw Error('Invalid or consumed owner authorization');
  if(await client.getTransactionCount({address:relay,blockTag:'pending'})!==tx.nonce)throw Error('Relay nonce has changed; reconcile before retrying');
  // Simulate the exact signed call, including fees and gas. An inner failure may have outer status 1.
  const [simulation]=await client.simulateBlocks({blocks:[{calls:[{account:relay,to:account,data:tx.data,
    gas:tx.gas,maxFeePerGas:tx.maxFeePerGas,maxPriorityFeePerGas:tx.maxPriorityFeePerGas}]}]});
  const result=simulation.calls[0];
  const moves=parseEventLogs({abi:erc20Abi,eventName:'Transfer',logs:(result.logs??[]).filter(l=>same(l.address,usdc))});
  if(result.status!=='success'||!moves.some(t=>same(t.args.from,account)&&same(t.args.to,i.payee)&&t.args.value===BigInt(i.amount)))throw Error('Simulated USDC settlement failed');
  const current=await resolveProvider(client,job.provider.id);
  if(current.endpoint!==job.provider.endpoint || !same(current.payee,i.payee)) {
    throw Error('ENS endpoint or payee changed before broadcast');
  }
  const expired=policy(job,i);if(expired)throw Error(expired);
  await beforeSend?.(hash);
  if(Date.now()>=stopAt||m.deadline<=BigInt(Math.floor(Date.now()/1000)))throw Error('Broadcast window closed');
  if(state.status==='awaiting_owner')book.submit(job,i,hash);
  // Saving the hash before transmission permits recovery after timeout using the identical signed bytes.
  if(await client.sendRawTransaction({serializedTransaction:raw})!==hash)throw Error('Unexpected broadcast hash');
  await onBroadcast?.(hash);
  await client.waitForTransactionReceipt({hash,timeout:90000});
  return reconcile();
}
