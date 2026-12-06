import {basicAccountAbi} from '@bloxchain/sdk/abi';
import {buildMetaTxTypedData} from '@bloxchain/sdk';
import {encodeFunctionData,erc20Abi,hashTypedData,parseEventLogs,toFunctionSelector} from 'viem';
import type {Address,Hex,PublicClient} from 'viem';
import {discoverPurchase} from './discovery.ts';
import {policy} from '../agent/policy.ts';
import type {Job,Invoice} from '../agent/purchase.ts';
import {account,usdc} from './uniswap.ts';

export const relayAddress='0x04eb2f9a9cddb66ca0c2767609b6f7d84757301f';
export const gasLimit=1_900_000n;
export const feeCeiling=1_150_000n;
export const priorityCeiling=100_000n;
const handler='requestAndApproveExecution';
export const same=(a:string,b:string)=>a.toLowerCase()===b.toLowerCase();
export const paymentData=(i:Invoice)=>encodeFunctionData({abi:erc20Abi,functionName:'transfer',args:[i.payee as Address,BigInt(i.amount)]});
export const readOwner=(c:PublicClient)=>c.readContract({address:account,abi:basicAccountAbi,functionName:'owner'});

export async function recheck(c:PublicClient,job:Job,invoice:Invoice,request=fetch){
  const first=policy(job,invoice);
  if(first)throw Error(first);
  if(job.provider.id!=='tabby.eth'||job.provider.service!=='English captions')throw Error('Unexpected provider');
  const observed=await discoverPurchase(c,job,request);
  const reason=policy(observed.job,observed.invoice);
  if(reason)throw Error(reason);
  if(observed.job.provider.endpoint!==job.provider.endpoint || !same(observed.job.provider.payee,invoice.payee) ||
    ['id','jobId','providerId','amount','expires','chainId'].some(k=>observed.invoice[k]!==invoice[k]) ||
    !same(observed.invoice.token,invoice.token))throw Error('ENS or invoice terms changed');
  const balance=await c.readContract({address:usdc,abi:erc20Abi,functionName:'balanceOf',args:[account]});
  if(balance<BigInt(invoice.amount))throw Error('Insufficient Sepolia USDC in the governed Account');
}

export async function authorization(c:PublicClient,invoice:Invoice,blockNumber:bigint,deadline:number){
  if(await c.getChainId()!==11155111 || !Number.isSafeInteger(deadline) || deadline>invoice.expires ||
    deadline<=Math.floor(Date.now()/1000))throw Error('Wrong network or expired authorization');
  const read=(fn:string,args:readonly unknown[]=[],from?:Address)=>c.readContract({
    address:account,abi:basicAccountAbi,functionName:fn,args,blockNumber,account:from
  } as Parameters<typeof c.readContract>[0]) as Promise<any>;
  const owner=await read('owner') as Address;
  const data=paymentData(invoice),sel=data.slice(0,10) as Hex,payload=('0x'+data.slice(10)) as Hex;
  const [schema,nonce,version,broadcasters]=await Promise.all([
    read('getFunctionSchema',[sel],owner),read('getSignerNonce',[owner],owner),
    read('protocolVersion',[],owner),read('getBroadcasters',[],owner)
  ]);
  if(!broadcasters.some((a:string)=>same(a,relayAddress)))throw Error('Broadcaster is no longer authorized');
  const handlerSelector=toFunctionSelector(basicAccountAbi.find(f=>f.type==='function'&&f.name===handler)!);
  const params={chainId:11155111n,nonce,handlerContract:account,handlerSelector,action:3,deadline:BigInt(deadline),maxGasPrice:feeCeiling,signer:owner};
  const meta=await read('generateUnsignedMetaTransactionForNew',[owner,usdc,0n,0n,schema.operationType,sel,payload,params],owner);
  const p=meta.txRecord.params;
  if(!same(p.target,usdc)||!same(p.requester,owner)||p.value!==0n||p.gasLimit!==0n||
    p.operationType!==schema.operationType||p.executionSelector!==sel||p.executionParams!==payload||
    meta.data!==data||meta.txRecord.txId!==0n||meta.txRecord.payment.nativeTokenAmount!==0n||
    meta.txRecord.payment.erc20TokenAmount!==0n||Object.entries(params).some(([k,v])=>
      typeof v==='string'?!same(meta.params[k],v):meta.params[k]!==v))throw Error('Unexpected governed authorization');
  const typed=buildMetaTxTypedData(meta,account,11155111n,version);
  const digest=hashTypedData(typed);
  if(digest!==meta.message)throw Error('Bloxchain authorization hash mismatch');
  return {owner,typed,digest,nonce,encode:(signature:Hex)=>encodeFunctionData({abi:basicAccountAbi,functionName:handler,args:[{...meta,signature}]})};
}

export async function confirmedPayment(c:PublicClient,hash:Hex,invoice:Invoice){
  if(await c.getChainId()!==11155111)throw Error('Wrong receipt network');
  const receipt=await c.getTransactionReceipt({hash});
  const block=await c.getBlock({blockNumber:receipt.blockNumber});
  if(!receipt.to||!same(receipt.to,account)||!same(receipt.from,relayAddress)||receipt.status!=='success'||
    receipt.transactionHash!==hash||receipt.blockHash!==block.hash)throw Error('Unexpected settlement receipt');
  const transfers=parseEventLogs({abi:erc20Abi,eventName:'Transfer',logs:receipt.logs.filter(l=>same(l.address,usdc))});
  if(!transfers.some(t=>same(t.args.from,account)&&same(t.args.to,invoice.payee)&&t.args.value===BigInt(invoice.amount)))
    throw Error('Settlement lacks the invoice USDC transfer');
  return {hash,block:receipt.blockNumber.toString(),invoiceId:invoice.id,amount:invoice.amount,payee:invoice.payee};
}
