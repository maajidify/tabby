import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {history,saveTurn,saveAnswer,sessionFor} from '../provider/session.ts';

test('private decisions survive a failed reply, longer conversations, and other visitors',async()=>{
  const db=new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('../provider/sessions.sql',import.meta.url),'utf8'));
  const store={prepare(sql:string){const query=db.prepare(sql);
    return {bind(...args:any[]){return {all:()=>({results:query.all(...args)}),run:()=>{
      const row=query.run(...args);return {meta:{last_row_id:row.lastInsertRowid}};
    }};}};
  },batch:(statements:any[])=>statements.map(s=>s.all())};
  const first=await sessionFor(new Request('https://tabby.example'));
  const second=await sessionFor(new Request('https://tabby.example'));
  assert.notEqual(first.id,second.id);
  assert.match(first.cookie!,/HttpOnly; Secure; SameSite=Strict/);
  const same=await sessionFor(new Request('https://tabby.example',{headers:{Cookie:first.cookie!.split(';')[0]}}));
  assert.equal(first.id,same.id);
  try{
    const saved=await saveTurn(store,first.id,'captions up to 5 USDC',{task:'captions',limit:'5'},'refused',
      {bill:'25 test USDC',reason:'This bill exceeds your budget.'},'');
    await saveAnswer(store,first.id,Number(saved.meta.last_row_id),'The bill costs more than your limit.');
    for(let i=0;i<9;i++)await saveTurn(store,first.id,'hello',null,'chitchat',{service:'English captions'},'Hello.');
    const recorded=await history(store,first.id),other=await history(store,second.id);
    assert.equal(recorded.turns.length,8);
    assert.equal(recorded.lastRefusal.bill,'25 test USDC');
    assert.deepEqual(recorded.memory,{task:'captions',limit:'5'});
    assert.equal(other.lastRefusal,null);assert.equal(other.turns.length,0);
  }finally{db.close();}
});
