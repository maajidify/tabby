import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {custom,encodeAbiParameters,encodeEventTopics,erc20Abi,padHex} from 'viem';
import {propose,checkProposal} from '../agent/fireworks.ts';
import {Purchases,policy} from '../agent/purchase.ts';
import {settle} from '../chain/settle.ts';
import {account,usdc} from '../chain/uniswap.ts';

const payee='0xcdb08382062ebae1678ac1a5962ee6386e9cd789';
const job={id:'job-a',task:'Caption a short demo',budget:'5000000',provider:{id:'caption-demo',service:'English captions',payee}};
const invoice={id:'inv-a',jobId:job.id,providerId:job.provider.id,chainId:11155111,token:usdc,payee,amount:'3000000',expires:Math.floor(Date.now()/1000)+3600};
const decision={servedModel:'test-model',proposal:{choice:'propose' as const,providerId:job.provider.id,reason:'Matches the task.'}};
const forbidden=async()=>{throw Error('unexpected call');};

test('integer amounts, exact budget, payee, expiry and chain policy',()=>{
  assert.equal(policy(job,invoice),undefined);
  assert.equal(policy(job,{...invoice,amount:job.budget}),undefined);
  for(const changed of [{amount:'5000001'},{amount:'1.5'},{amount:'0'},{expires:0},{payee:account},{chainId:1},{token:account},{jobId:'wrong'}]){
    assert.ok(policy(job,{...invoice,...changed}));
  }
});
test('model cannot supply payment terms and malformed or truncated responses stop the action',async()=>{
  assert.throws(()=>checkProposal({...decision.proposal,amount:'100'},job.provider.id));
  assert.throws(()=>checkProposal({...decision.proposal,providerId:'other'},job.provider.id));
  await assert.rejects(propose(job.task,job.provider,'fixture',async()=>Response.json({model:'test-model',choices:[{finish_reason:'length',message:{content:'{}'}}]})));
});
test('refusal, atomic reservation, confirmed receipt and replay after restart',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'tabby-step5-')),file=join(dir,'ledger.sqlite3');
  let book=new Purchases(file);
  try{
    assert.equal((await book.reserve(job,{...invoice,amount:'8000000'},forbidden)).status,'refused');
    await Promise.all([book.reserve(job,invoice,async()=>decision),book.reserve(job,invoice,async()=>decision)]);
    assert.equal((await book.reserve(job,invoice,forbidden)).status,'awaiting_owner');
    await assert.rejects(book.reserve(job,{...invoice,amount:'2000000'},forbidden));
    const hash=padHex('0x11',{size:32}),blockHash=padHex('0x22',{size:32});
    book.submit(job,invoice,hash);
    book.db.close();book=new Purchases(file);
    const topics=encodeEventTopics({abi:erc20Abi,eventName:'Transfer',args:{from:account,to:payee}});
    const log={address:usdc,topics,data:encodeAbiParameters([{type:'uint256'}],[3000000n]),blockHash,blockNumber:'0x10',transactionHash:hash,logIndex:'0x0',transactionIndex:'0x0',removed:false};
    const relay='0x04eb2f9a9cddb66ca0c2767609b6f7d84757301f';
    const transport=custom({request:async({method})=>{
      if(method==='eth_chainId')return '0xaa36a7';
      if(method==='eth_getTransactionReceipt')return {transactionHash:hash,blockHash,blockNumber:'0x10',transactionIndex:'0x0',from:relay,to:account,status:'0x1',gasUsed:'0x5208',cumulativeGasUsed:'0x5208',logs:[log],type:'0x2'};
      throw Error('Unexpected RPC '+method);
    }});
    const paid=await settle(book,job,invoice,'',undefined,transport);
    assert.equal(paid?.status,'paid');
    assert.deepEqual((await book.reserve(job,invoice,forbidden)),paid);
  }finally{book.db.close();rmSync(dir,{recursive:true,force:true});}
});
