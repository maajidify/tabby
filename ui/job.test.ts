import test from 'node:test';
import assert from 'node:assert/strict';
import { makeJob } from './job.ts';

test('exports exactly the inputs for a purchase preview', () => {
  assert.deepEqual(makeJob('  Caption the product demo.  ', '25', 'Tabby.ETH'), {
    task: 'Caption the product demo.', budget: '25000000',
    provider: { id: 'tabby.eth', service: 'English captions' }
  });
});

test('converts the smallest USDC unit and large decimal values exactly', () => {
  assert.equal(makeJob('Captions', '0.000001', 'tabby.eth').budget, '1');
  assert.equal(makeJob('Captions', '9007199254740993.123456', 'captions.tabby.eth').budget, '9007199254740993123456');
});

test('rejects invalid requests before export', () => {
  for (const amount of ['', '0', '-1', '1e2', '2.0000001', '9'.repeat(78)]) {
    assert.throws(() => makeJob('Captions', amount, 'tabby.eth'));
  }
  for (const name of ['', 'tabby', 'https://tabby.eth', 'bad..eth', '0x1234']) {
    assert.throws(() => makeJob('Captions', '25', name));
  }
  assert.throws(() => makeJob(' ', '25', 'tabby.eth'));
});

import {isReceiptRequest,lastPreviewFromHistory,parseChat} from './chat.ts';
test('chat accepts an explicit limit or asks for one and keeps the task',()=>{
  const parsed=parseChat('Caption my product demo, max 25 USDC');
  assert.ok('job' in parsed);
  assert.equal(parsed.job.task,'Caption my product demo');
  assert.equal(parsed.job.budget,'25000000');
  const missing=parseChat('Caption a 30-second product demo');
  assert.ok('question' in missing);
  const follow=parseChat('25.01 USDC',missing.task);
  assert.ok('job' in follow);
  assert.equal(follow.job.task,'Caption a 30-second product demo');
  assert.equal(follow.job.budget,'25010000');
  for(const value of ['-5 USDC','1e3 USDC','5 USDC or 25 USDC','0 USDC','5 ETH','5 to 20 USDC','0.0000001 USDC']){
    assert.ok('question' in parseChat('caption my demo, max '+value),value);
  }
});

test('reruns and new tasks inherit the last limit; an explicit limit replaces it',()=>{
  const last={task:'Caption the trailer',limit:'0.123456'};
  for(const cmd of ['go',' AGAIN! ','retry.']){
    const result=parseChat(cmd,'',last);
    assert.ok('job' in result);
    assert.deepEqual(result.terms,last);
    assert.equal(result.job.budget,'123456');
  }
  const budgetReply=parseChat('max 25 USDC','Caption my ETH demo');
  assert.ok('job' in budgetReply);
  assert.equal(budgetReply.terms.limit,'25');
  const next=parseChat('Caption demo 2','',last);
  assert.ok('job' in next);
  assert.deepEqual(next.terms,{task:'Caption demo 2',limit:last.limit});
  const updated=parseChat('again, max 3 USDC','',next.terms);
  assert.ok('job' in updated);
  assert.deepEqual(updated.terms,{task:'Caption demo 2',limit:'3'});
  assert.ok('question' in parseChat('retry'));
  assert.ok('question' in parseChat('Caption demo 3'));
  for(const message of ['caption it, max -4 USDC','caption it for 5 ETH','caption it, max 0 USDC']){
    assert.ok('question' in parseChat(message,'',last));
  }
});
test('an existing chat recovers the most recent attempted preview across budget clarification',()=>{
  const rows=[{id:'a',user:true,text:'Caption the trailer, max 3 USDC'},{id:'aENS discovery'},
    {id:'b',user:true,text:'Caption my demo'},{id:'c',user:true,text:'2.50 USDC'},{id:'cENS discovery'},
    {id:'d',user:true,text:'Trace settled payment'},{id:'x',user:true,text:'Approve'}];
  assert.deepEqual(lastPreviewFromHistory(rows),{task:'Caption my demo',limit:'2.50'});
});
test('both receipt commands open the earlier payment without replacing a remembered job',()=>{
  assert.ok(isReceiptRequest('Check the earlier payment'));
  assert.ok(isReceiptRequest('Trace settled payment'));
  assert.ok(!isReceiptRequest('Caption my payment demo'));
});
