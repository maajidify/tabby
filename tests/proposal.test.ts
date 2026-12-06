import test from 'node:test';
import assert from 'node:assert/strict';
import {proposalResponse} from '../provider/proposal.ts';
const origin='https://tabby.golnk.in';
const env={FIREWORKS_API_KEY:'fixture',PROPOSAL_LIMIT:{limit:async()=>({success:true})}};
const post=(provider='tabby.eth')=>new Request(origin+'/api/proposal',{method:'POST',
  headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({task:'Caption this clip',provider})});
test('public model route delegates only bounded Tabby proposals',async()=>{
  const decision={servedModel:'fixture',proposal:{providerId:'tabby.eth',choice:'propose' as const,reason:'Captions match.'}};
  const calls:string[]=[];
  const choose=async(task:string)=>{calls.push(task);return decision};
  assert.deepEqual(await (await proposalResponse(post(),env,choose)).json(),decision);
  assert.equal((await proposalResponse(post('wrong.eth'),env,choose)).status,400);
  assert.equal((await proposalResponse(post(),{},choose)).status,503);
  assert.equal((await proposalResponse(post(),{...env,PROPOSAL_LIMIT:{limit:async()=>({success:false})}},choose)).status,429);
  assert.equal((await proposalResponse(new Request(origin+'/api/proposal'),env,choose)).status,405);
  assert.deepEqual(calls,['Caption this clip']);
});
