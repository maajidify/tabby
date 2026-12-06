import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {previewResponse,agentStateResponse} from '../provider/monitor.ts';
import {dashboardResponse,saveRun,trackRun} from '../provider/run-log.ts';

const origin='https://tabby.golnk.in';
const schema=readFileSync(new URL('../provider/dashboard.sql',import.meta.url),'utf8');
function store(){
  const db=new DatabaseSync(':memory:');
  db.exec(schema);db.exec(schema);
  function prepare(sql:string,args:unknown[]=[]):any {
    return {bind:(...args:unknown[])=>prepare(sql,args),run:()=>db.prepare(sql).run(...args as []),
      all:()=>({results:db.prepare(sql).all(...args as [])})};
  }
  return {prepare,batch:(queries:any[])=>queries.map(q=>q.all())};
}
const post=(data:object)=>new Request(origin+'/api/preview',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(data)});
test('the shared log records measured steps and excludes private chat data',async()=>{
  const db=store();let time=100;
  const timer=trackRun(()=>time);
  timer.observe({label:'Model proposal',status:'working',detail:'Private task'});
  time+=27;
  timer.observe({label:'Model proposal',status:'pass',detail:'Private response',facts:[['AI model','fixture'],['AI explanation','Private wording']]});
  timer.observe({label:'Purchase checks',status:'pass',detail:'Private limit',billCheck:'passed'});
  timer.observe({label:'Policy decision',status:'waiting',detail:'Private balance',outcome:'funds'});
  await saveRun(db,timer.finish());
  const json=await (await dashboardResponse(new Request(origin+'/api/dashboard'),db)).json();
  assert.equal(json.latest.model,'fixture');
  assert.deepEqual(json.latest.steps[0],{label:'Model proposal',status:'pass',elapsedMs:27});
  assert.equal(json.latest.outcome,'funds');assert.equal(json.purchases.length,1);
  assert.equal(json.purchases[0].amount_units,'25000000');assert.deepEqual(json.checks,{passed:2,refused:0});
  assert.doesNotMatch(JSON.stringify(json),/Private/);
});
test('refusals skip the AI, count once, and page without duplicates',async()=>{
  const db=store();
  for(let i=0;i<14;i++){
    const t=trackRun();
    t.observe({label:'Model proposal',status:'skipped',detail:''});
    t.observe({label:'Purchase checks',status:'fail',detail:'',billCheck:'refused'});
    t.observe({label:'Policy decision',status:'fail',detail:'This bill exceeds your budget.',outcome:'refused'});
    await saveRun(db,t.finish());
  }
  const page=async(path:string)=>(await dashboardResponse(new Request(origin+path),db)).json();
  const first=await page('/api/dashboard'),next=await page('/api/dashboard?before='+first.nextBefore);
  assert.deepEqual(first.checks,{passed:1,refused:14});
  assert.equal(first.latest.model,null);assert.equal(first.latest.steps[0].elapsedMs,null);
  assert.equal(next.nextBefore,null);
  assert.equal(new Set([...first.activity,...next.activity].map(x=>x.id)).size,15);
});
test('the preview publishes its decision before closing the response',async()=>{
  const db=store();const env={TABBY_RUNS:db,PROPOSAL_LIMIT:{limit:async()=>({success:true})}};
  const response=await previewResponse(post({task:'Caption the private clip',budget:'5000000'}),env,undefined,
    ()=>{throw Error('Unexpected invoice read');},async(_job,emit)=>{
      emit({label:'Policy decision',status:'fail',outcome:'refused',detail:'This bill exceeds your budget.'});return undefined;
    });
  const events=(await response.text()).trim().split('\n').map(x=>JSON.parse(x));
  assert.equal(events[0].step.outcome,'refused');assert.deepEqual(events.at(-1),{done:true,terms:null});
  assert.equal((await (await dashboardResponse(new Request(origin),db)).json()).latest.outcome,'refused');
  assert.equal((await previewResponse(post({task:'Task',budget:'0'}),env,undefined,()=>new Response())).status,400);
});
test('a failed balance or ENS read does not become a zero reading',async()=>{
  const state=await (await agentStateResponse(new Request(origin),async()=>{throw Error('offline')},
    async()=>({units:'0',block:'10'}))).json();
  assert.equal(state.records,null);assert.equal(state.balance.units,'0');
  const offline=await (await agentStateResponse(new Request(origin),async()=>{throw Error('offline')},
    async()=>{throw Error('offline')})).json();
  assert.equal(offline.balance,null);
});
