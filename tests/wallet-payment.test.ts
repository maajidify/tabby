import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {paymentRoute,reserveProposal} from '../provider/payments.mjs';
import {account,usdc} from '../chain/deployment.ts';
import {confirmedPayment,relayAddress} from '../chain/payment.ts';
import {encodeEventTopics,encodeAbiParameters,erc20Abi} from 'viem';

const origin='https://tabby.example';
const token='1'.repeat(64), digest='0x'+'2'.repeat(64), signature='0x'+'3'.repeat(130), hash='0x'+'4'.repeat(64);
const expires=Math.floor(Date.now()/1000)+120;
function fixture(){
  const sql=new DatabaseSync(':memory:');
  sql.exec(readFileSync(new URL('../provider/payments.sql',import.meta.url),'utf8'));
  const db={prepare(text:string){return {bind(...values:unknown[]){
    const q=sql.prepare(text);return {first:async()=>q.get(...values),run:async()=>({meta:q.run(...values)})};
  },first:async()=>sql.prepare(text).get()};}};
  const env={PAYMENTS:db,RELAY_TOKEN_SHA256:createHash('sha256').update(token).digest('hex')};
  const terms={job:{id:'job'},invoice:{id:'inv',expires}};
  const post=(route:string,body:object,internal=false)=>paymentRoute(new Request(origin+'/api/payment/'+route,{method:'POST',
    headers:{Origin:origin,'Content-Type':'application/json',...(internal?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body)}),env);
  return {db,post,terms};
}
test('one invoice binds one authorization and repeated submissions keep the original receipt',async()=>{
  const {db,post,terms}=fixture();
  const ticket=await reserveProposal(db,terms,{});
  await assert.rejects(reserveProposal(db,terms,{}));
  assert.equal((await post('relay',{action:'next'})).status,401);
  assert.equal((await post('sign',{ticket,digest,signature})).status,409);
  const prep={ticket,digest,anchor:'123',deadline:expires-10};
  assert.equal((await (await post('prepare',prep)).json()).state,'prepared');
  assert.equal((await post('prepare',{...prep,digest:hash})).status,409);
  for(let i=0;i<2;i++)assert.equal((await (await post('sign',{ticket,digest,signature})).json()).state,'queued');
  const next=await (await post('relay',{action:'next'},true)).json();
  assert.equal(next.row.signature,signature);
  assert.equal((await post('relay',{ticket,state:'submitted',hash,detail:'Pending'},true)).status,409);
  assert.equal((await post('relay',{action:'reserveHash',ticket,hash},true)).status,200);
  assert.equal((await post('relay',{action:'reserveHash',ticket,hash:digest},true)).status,409);
  await post('relay',{ticket,state:'submitted',hash,detail:'Pending'},true);
  assert.equal((await post('relay',{ticket,state:'verified',hash:digest,detail:'wrong'},true)).status,409);
  await post('relay',{ticket,state:'verified',hash,detail:'Verified'},true);
  for(const route of ['status','sign','prepare'])assert.deepEqual(await (await post(route,{ticket,digest,signature})).json(),{state:'verified',hash,detail:'Verified'});
  assert.equal((await (await post('relay',{action:'next'},true)).json()).row,undefined);
});
test('the deadline closes new signing while reconciliation stays readable',async()=>{
  const {db,post,terms}=fixture();
  const ticket=await reserveProposal(db,{...terms,invoice:{id:'inv',expires:1}},{});
  assert.equal((await post('prepare',{ticket,digest,anchor:'1',deadline:1})).status,410);
  assert.equal((await post('status',{ticket})).status,200);
});
test('verification requires the exact USDC transfer and canonical block',async()=>{
  const payee='0x0000000000000000000000000000000000000001';
  const topics=encodeEventTopics({abi:erc20Abi,eventName:'Transfer',args:{from:account,to:payee}});
  const receipt={transactionHash:hash,to:account,from:relayAddress,status:'success',blockHash:digest,blockNumber:1n,
    logs:[{address:usdc,topics,data:encodeAbiParameters([{type:'uint256'}],[25000000n])}]};
  const c={getChainId:async()=>11155111,getTransactionReceipt:async()=>receipt,getBlock:async()=>({hash:digest})};
  const i={id:'invoice',amount:'25000000',payee};
  assert.equal((await confirmedPayment(c as any,hash as any,i as any)).hash,hash);
  await assert.rejects(confirmedPayment(c as any,hash as any,{...i,amount:'1'} as any),/transfer/);
  receipt.blockHash=hash;
  await assert.rejects(confirmedPayment(c as any,hash as any,i as any),/receipt/);
});
