import test from 'node:test';
import assert from 'node:assert/strict';
import {understand,explain,InvalidAnswer,intentSchema} from '../agent/dialogue.ts';
import {checkIntent,matchesPayee} from '../agent/intent-policy.ts';
import {policy} from '../agent/policy.ts';
import provider from '../provider/worker.mjs';
import {sendChat} from '../ui/flow.ts';

const empty={task:null,limit:null};
const sample=intentSchema.parse({intent:'purchase',task:'Caption my product launch video',budget_usdc:30,currency:'USDC',payee_hint:null,missing_fields:[]});
test('a validated purchase keeps the stated limit exactly',()=>{
  const decision=checkIntent(sample,'Please caption my product launch video with a budget limit of 30 test USDC',empty);
  assert.equal(decision.kind,'purchase');
  if(decision.kind==='purchase')assert.equal(decision.units,'30000000');
  assert.equal(checkIntent(sample,'Caption my 30-second video',empty).kind,'need_budget');
  assert.equal(checkIntent(sample,'Caption my 30-minute video with a 5 USDC limit',empty).kind,'need_budget');
  assert.equal(checkIntent(sample,'Caption my video, up to 30',empty).kind,'purchase');
  assert.equal(checkIntent(sample,'30',{task:'Caption the launch',limit:null}).kind,'purchase');
  assert.equal(checkIntent({...sample,budget_usdc:300},'My budget is 30 test USDC',empty).kind,'need_budget');
  assert.equal(checkIntent({...sample,budget_usdc:30},'Lower my limit to 5 USDC',{task:'Caption',limit:'30'}).kind,'need_budget');
});
test('budget questions apply to purchases only; unsupported currencies fail first',()=>{
  for(const intent of ['lookup','question','chitchat'] as const)assert.equal(checkIntent({...sample,intent,budget_usdc:null},'Anything?',empty).kind,intent);
  for(const currency of ['WETH','ETH','DAI','USDT','BTC'])
    assert.equal(checkIntent({...sample,currency,budget_usdc:null},'Buy captioning',empty).kind,'refused');
  const wrong=checkIntent({...sample,currency:'USDC',budget_usdc:null},'Buy me 10 WETH of captioning',empty);
  assert.equal(wrong.kind,'refused');
  assert.ok('requested' in wrong&&wrong.requested==='10 WETH');
  assert.equal(checkIntent({...sample,currency:'USDC'},'Use 30 USDC, not WETH.',empty).kind,'purchase');
});
test('payee evidence and session memory cannot authorize another recipient',()=>{
  const addr='0x0000000000000000000000000000000000000001';
  assert.ok(matchesPayee(['tabby.eth',addr],'tabby.eth',addr));
  assert.ok(!matchesPayee(['other.eth'],'tabby.eth',addr));
  assert.ok(!matchesPayee(['0x0000000000000000000000000000000000000002'],'tabby.eth',addr));
  const result=checkIntent({...sample,task:null,budget_usdc:null},'again',{task:'Caption my launch',limit:'30'});
  assert.equal(result.kind,'purchase');
  if(result.kind==='purchase')assert.equal(result.limit,'30');
});
test('Zod rejects extra fields, retries once, and returns the actual serving model',async()=>{
  let n=0;const result=await understand('Find services',{},async()=>{
    n++;return {content:JSON.stringify(n===1?{...sample,authorized:true}:sample),model:'fixture-'+n};
  });
  assert.equal(n,2);assert.equal(result.model,'fixture-2');
  let invalid=0;
  await assert.rejects(understand('Find services',{},async()=>{invalid++;return {content:'{bad',model:'fixture'};}),
    e=>e instanceof InvalidAnswer&&e.models.length===2);
  assert.equal(invalid,2);
});
test('the reply validator rejects invented hashes, amounts and changed outcomes',async()=>{
  const facts={reason:'This bill exceeds your budget.',bill:'25 test USDC',limit:'5 test USDC'};
  for(const [outcome,text] of [['approved','I approved it.'],['refused','I paid 25 test USDC.'],
    ['refused','The bill was 900 test USDC.'],['refused','The receipt is 0x12345678.']]){
    await assert.rejects(explain('Why?', 'refused',facts,async()=>({model:'fixture',content:text})),InvalidAnswer);
  }
  const good=await explain('Why?','refused',facts,async()=>({model:'fixture',content:'Your 5 USDC limit is below the 25 USDC bill.'}));
  assert.equal(good.model,'fixture');
});
test('strict intent accepts a complete object at the token limit',async()=>{
  const intent=await understand('caption the launch',{},async()=>({model:'fixture',finish:'length',content:JSON.stringify(sample)}));
  assert.equal(intent.attempts,1);
});
test('plain replies repair an incomplete sentence and preserve the actual model',async()=>{
  let calls=0;
  const result=await explain('again','refused',{reason:'The bill is above your limit.'},async(name,schema,messages,repair)=>{
    assert.equal(name,'tabby_answer');assert.equal(schema,null);
    calls++;
    if(calls===1)return {model:'first-fixture',finish:'length',content:'The bill is'};
    assert.equal(repair,true);
    return {model:'second-fixture',finish:'stop',content:'The bill is above your limit.'};
  });
  assert.equal(result.model,'second-fixture');assert.equal(calls,2);
});
test('a model proposal cannot pay a real invoice above the owner limit',async()=>{
  const invoice=await provider.fetch(new Request('https://tabby.golnk.in/invoice')).json();
  const suggested={choice:'propose',amount:invoice.amount};
  const job={id:invoice.jobId,provider:{id:invoice.providerId,service:'English captions',payee:invoice.payee},task:'Captions',budget:'5000000'};
  assert.equal(suggested.choice,'propose');assert.equal(policy(job,invoice),'Invoice exceeds job budget');
});
test('the browser streams fragmented events and shows the model that answered',async()=>{
  const step={label:'Understand request',status:'working',detail:'Reading your request…'};
  const lines=JSON.stringify({step})+'\n'+JSON.stringify({done:true,answer:'The seller offers captions.',model:'fixture'})+'\n';
  const chunks=new TextEncoder().encode(lines);
  const read=async()=>new Response(new ReadableStream({start(c){c.enqueue(chunks.slice(0,8));c.enqueue(chunks.slice(8));c.close();}}));
  const stages=[];const result=await sendChat('find services',s=>stages.push(s),read);
  assert.deepEqual(stages,[step]);assert.equal(result.model,'fixture');
});
