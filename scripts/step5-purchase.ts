import {readFileSync} from 'node:fs';
import {parseArgs} from 'node:util';
import {propose} from '../agent/fireworks.ts';
import {Purchases} from '../agent/purchase.ts';
import type {Job,Invoice} from '../agent/purchase.ts';
import {paymentData,settle} from '../chain/settle.ts';
import {account,usdc} from '../chain/uniswap.ts';
import type {Hex} from 'viem';

const {values}=parseArgs({options:{job:{type:'string'},invoice:{type:'string'},signed:{type:'string'},
  reconcile:{type:'boolean'},db:{type:'string',default:'purchases.sqlite3'}}});
if(!values.job||!values.invoice)throw Error('Supply --job owner-job.json and --invoice provider-invoice.json');
const json=(p:string)=>JSON.parse(readFileSync(p,'utf8'));
const job:Job=json(values.job), invoice:Invoice=json(values.invoice);
const book=new Purchases(values.db!);
try{
  const state=await book.reserve(job,invoice,()=>propose(job.task,job.provider,process.env.FIREWORKS_API_KEY??''));
  let result:unknown=state;
  if(values.signed||values.reconcile){
    if(state.status==='refused'||state.status==='declined')throw Error(state.reason);
    const url=process.env.RPC_URL;if(!url)throw Error('RPC_URL required for settlement');
    const raw=values.signed?readFileSync(values.signed,'utf8').trim() as Hex:undefined;
    result=await settle(book,job,invoice,url,raw);
  }else if(state.status==='awaiting_owner'){
    result={...state,payment:{chainId:11155111,account,token:usdc,payee:invoice.payee,amount:invoice.amount,
      calldata:paymentData(invoice),latestDeadline:invoice.expires}};
  }
  console.log(JSON.stringify(result,null,2));
}catch(e){
  // RPC errors may include signed calldata or a credential-bearing URL.
  console.error(e instanceof Error && e.message.length<160 && !/https?:|0x[a-f0-9]{64}/i.test(e.message)?e.message:'Purchase stopped; inspect the saved job status.');
  process.exitCode=1;
}finally{book.db.close();}
