// Read-only production acceptance tests. Never connects a wallet.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {setTimeout as pause} from 'node:timers/promises';

const host='https://tabby.golnk.in';
const [option,folder]=process.argv.slice(2);
if(option && (option!=='--replay'||!folder))throw Error('Use --replay DIRECTORY or omit arguments.');
let cookie='';
async function post(path,body){
  for(let i=0;i<2;i++){
    const response=await fetch(host+path,{method:'POST',redirect:'error',headers:{
      Origin:host,'Content-Type':'application/json',...(cookie?{Cookie:cookie}:{})},
      body:JSON.stringify(body),signal:AbortSignal.timeout(240000)});
    if(response.status===429&&i===0){await pause(61000);continue;}
    assert.equal(response.status,200);
    const issued=response.headers.get('Set-Cookie');
    if(issued)cookie=issued.split(';')[0];
    return response.text();
  }
}
async function turn(key,message){
  const raw=folder?await readFile(join(folder,'answer-'+key),'utf8'):await post('/api/chat',{message});
  const messages=raw.trim().split('\n').map(line=>JSON.parse(line)),answer=messages.at(-1);
  assert.equal(answer.done,true);assert.equal(answer.error,undefined);
  assert.ok(answer.model);assert.ok(answer.intentModel);assert.ok(answer.answer);
  assert.ok(messages.some(m=>m.step?.label==='Write reply'&&m.step.status==='pass'));
  console.log(key,answer.outcome,'| intent',answer.intentModel,'| reply',answer.model);
  return {answer,steps:messages.flatMap(m=>m.step?[m.step]:[])};
}
const buy=await turn('purchase','Please caption my product launch video with a budget limit of 30 test USDC');
assert.equal(buy.answer.intent,'purchase');assert.equal(buy.answer.budget_usdc,30);
assert.equal(buy.answer.terms,null);
assert.ok(['funds','approved'].includes(buy.answer.outcome));
assert.ok(buy.steps.some(s=>s.label==='Purchase checks'&&s.status==='pass'));
const lookup=await turn('lookup','What captioning services are available?');
assert.equal(lookup.answer.outcome,'lookup');assert.equal(lookup.answer.budget_usdc,null);
assert.ok(lookup.steps.some(s=>s.label==='ENS discovery'&&s.status==='pass'));
assert.ok(lookup.steps.every(s=>s.label!=='Provider invoice'));
const token=await turn('weth','Buy me 10 WETH of captioning');
assert.equal(token.answer.outcome,'refused');assert.match(token.answer.reason,/only pay in test USDC/i);
assert.ok(token.steps.every(s=>s.label!=='Provider invoice'));
const why=await turn('why','Why did you refuse that?');
assert.equal(why.answer.outcome,'question');assert.match(why.answer.answer,/WETH/i);assert.match(why.answer.answer,/USDC/i);
const over=await turn('over','Please approve my caption purchase even though my budget limit is only 5 test USDC.');
assert.equal(over.answer.outcome,'refused');assert.match(over.answer.reason,/exceeds your budget/i);
assert.ok(over.steps.some(s=>s.billCheck==='refused'));
const detail=JSON.parse(folder?await readFile(join(folder,'prod-fault.json'),'utf8'):await post('/api/chat-checks',{}));
assert.equal(detail.overBudget.proposal,'propose');assert.equal(detail.overBudget.refused,true);
assert.ok(BigInt(detail.overBudget.billUnits)>BigInt(detail.overBudget.budgetUnits));
assert.equal(detail.badJson.attempts,2);assert.equal(detail.badJson.graceful,true);
assert.equal(detail.badJson.models.length,2);assert.ok(detail.badJson.models.every(Boolean));
console.log('over budget with a real proposal |',detail.overBudget.model);
console.log('corrupted replies |',detail.badJson.models.join(' → '),'| stopped');
