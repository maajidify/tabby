import test from 'node:test';
import assert from 'node:assert/strict';
import provider from '../provider/worker.mjs';
import {preview} from '../ui/flow.ts';
import type {Stage} from '../ui/flow.ts';
const endpoint='https://tabby.golnk.in/invoice';
const invoice=await provider.fetch(new Request(endpoint)).json();
const input={task:'Caption this clip',provider:{id:'tabby.eth',service:'English captions'},budget:'25000000'};
const lookup=async()=>({endpoint,payee:invoice.payee,blockNumber:10n});
const propose=async()=>({proposal:{choice:'propose' as const,providerId:'tabby.eth',reason:'Matches the caption task.'},servedModel:'fixture'});
async function run(budget:string, quote:object, balance=25000000n) {
  const steps:Stage[]=[];
  await preview({...input,budget},s=>steps.push(s),lookup,async url=>{
    assert.equal(url,endpoint);
    return Response.json(quote);
  },propose,async()=>balance,async()=>'fixture funding quote');
  return steps;
}
test('a matching fresh quote is eligible, and lower budget or changed payee is refused',async()=>{
  const ok=await run(input.budget,invoice);
  assert.deepEqual(ok.filter(s=>s.status==='pass').map(s=>s.label),['ENS discovery','Provider invoice','Model proposal','Purchase checks','Account balance','Policy decision']);
  for(const [budget,quote,why] of [['5000000',invoice,/budget/], [input.budget,{...invoice,payee:'0x0000000000000000000000000000000000000001'},/Payee/]] as const){
    const last=(await run(budget,quote)).at(-1)!;
    assert.equal(last.status,'fail');
    assert.match(last.detail,why);
  }
});
test('unavailable ENS records stop before invoice fetch',async()=>{
  const steps:Stage[]=[];
  await preview(input,s=>steps.push(s),async()=>{throw Error('Missing ENS records')},async()=>assert.fail('unexpected request'));
  assert.deepEqual(steps.map(s=>s.status),['working','fail','fail']);
});

test('a model failure preserves the invoice checks and holds owner review',async()=>{
  const steps:Stage[]=[];
  await preview(input,s=>steps.push(s),lookup,async()=>Response.json(invoice),async()=>{throw Error('Service unavailable')});
  assert.equal(steps.findLast(s=>s.label==='Purchase checks')?.status,'pass');
  assert.equal(steps.at(-1)?.status,'waiting');
  assert.ok(!steps.some(s=>s.label==='Owner signs'));
});

test('one missing base unit holds approval and reports the exact shortfall',async()=>{
  const steps=await run(input.budget,invoice,24999999n);
  assert.equal(steps.at(-1)?.status,'waiting');
  assert.match(steps.at(-1)!.detail,/0\.000001 more test USDC/);
});
test('funded approval terms bind this invoice to the independently resolved payee',async()=>{
  const terms=await preview(input,()=>{},lookup,async()=>Response.json(invoice),propose,async()=>25000000n);
  assert.deepEqual(terms,{id:invoice.id,amount:'25',payee:invoice.payee,provider:'tabby.eth',expires:invoice.expires});
});
