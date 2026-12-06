import {readFileSync} from 'node:fs';
import {parseArgs} from 'node:util';
import {createPublicClient,http} from 'viem';
import type {Hex} from 'viem';
import {sepolia} from 'viem/chains';
import {propose} from '../agent/fireworks.ts';
import {policy,Purchases} from '../agent/purchase.ts';
import type {Job} from '../agent/purchase.ts';
import {discoverPurchase} from '../chain/discovery.ts';
import type {JobInput} from '../chain/discovery.ts';
import {paymentData,settle} from '../chain/settle.ts';
import {account,usdc} from '../chain/uniswap.ts';

const {values}=parseArgs({options:{job:{type:'string'},invoice:{type:'string'},signed:{type:'string'},
  preview:{type:'boolean'},reconcile:{type:'boolean'},db:{type:'string',default:'purchases.sqlite3'}}});
const json=(p:string)=>JSON.parse(readFileSync(p,'utf8'));

async function run() {
  if (!values.job) throw Error('Supply --job owner-job.json');
  if ([values.preview,values.reconcile,values.signed].filter(Boolean).length>1) throw Error('Select only one purchase mode');
  if (values.invoice && !values.reconcile) throw Error('Local invoices are only accepted for historical receipt reconciliation');
  const input:JobInput=json(values.job);
  if (!values.preview && !input.id) throw Error('Preview first, then add the returned job ID to the job file');
  const rpc=process.env.RPC_URL;
  if (!rpc) throw Error('RPC_URL required for Sepolia');
  const client=createPublicClient({chain:sepolia,transport:http(rpc)});
  const book=values.preview ? undefined : new Purchases(values.db!);
  try {
    const saved=book && input.id ? book.snapshot(input.id) : undefined;
    if (values.reconcile) {
      const prior=saved ?? (values.invoice ? {job:input as Job,invoice:json(values.invoice)} : undefined);
      if (!prior) throw Error('Missing saved purchase terms for reconciliation');
      return await settle(book!,prior.job,prior.invoice,rpc);
    }
    if (saved) {
      if (input.task!==saved.job.task || input.budget!==saved.job.budget || input.provider.id!==saved.job.provider.id ||
          input.provider.service!==saved.job.provider.service) throw Error('Job terms differ from the saved purchase');
      const state=book!.existing(saved.job,saved.invoice);
      if (state?.status==='paid' || state?.status==='failed' || (state?.status==='submitted' && !values.signed)) return state;
    }
    if ('payee' in input.provider || 'endpoint' in input.provider) throw Error('Remove payee and endpoint from the job; ENS supplies both');
    const {job,invoice,blockNumber}=await discoverPurchase(client,input);
    const reason=policy(job,invoice);
    if (reason) return {status:'refused',reason};
    const discovery={provider:job.provider.id,block:blockNumber.toString(),endpoint:job.provider.endpoint,payee:job.provider.payee};
    const payment={chainId:sepolia.id,account,token:usdc,payee:job.provider.payee,amount:invoice.amount,
      calldata:paymentData(invoice),latestDeadline:invoice.expires};
    if (values.preview) return {status:'preview',jobId:job.id,invoiceId:invoice.id,discovery,payment};
    const state=await book!.reserve(job,invoice,()=>propose(job.task,job.provider,process.env.FIREWORKS_API_KEY??''));
    if (state.status==='refused'||state.status==='declined') return state;
    if (values.signed) {
      const raw=readFileSync(values.signed,'utf8').trim() as Hex;
      return await settle(book!,job,invoice,rpc,raw);
    }
    return state.status==='awaiting_owner' ? {...state,jobId:job.id,invoiceId:invoice.id,discovery,payment} : state;
  } finally {book?.db.close();}
}

try {
  console.log(JSON.stringify(await run(),null,2));
} catch (e) {
  // RPC errors may include signed calldata or a credential-bearing URL.
  console.error(e instanceof Error && e.message.length<160 && !/https?:|0x[a-f0-9]{64}/i.test(e.message)?e.message:'Purchase stopped; check ENS, the invoice endpoint and saved job status.');
  process.exitCode=1;
}
