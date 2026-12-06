import {formatUnits} from 'viem';
import {fireworks,understand,explain,InvalidAnswer,ModelServiceError} from '../agent/dialogue.ts';
import type {Complete,Facts,Intent} from '../agent/dialogue.ts';
import {checkIntent,matchesPayee} from '../agent/intent-policy.ts';
import type {Memory} from '../agent/intent-policy.ts';
import {propose} from '../agent/fireworks.ts';
import {preview} from '../agent/preview.ts';
import type {PreviewOutcome,Stage} from '../agent/preview.ts';
import {resolveProvider} from '../chain/discovery.ts';
import {client} from '../chain/public.ts';
import {account} from '../chain/uniswap.ts';
import {policy} from '../agent/policy.ts';
import {readDemoPost,reply} from './proposal.ts';
import {invoiceReader,provider} from './monitor.ts';
import {history,saveTurn,saveAnswer,sessionFor} from './session.ts';
import {sessionPayments} from './checkout.ts';
import {reserveProposal} from './payments.mjs';
import {saveRun,trackRun} from './run-log.ts';

const decimal=(raw:string)=>formatUnits(BigInt(raw),6);
const publicReasons={lookup:'ENS returned the seller’s details.',question:'Answered from the session and verified records.',
  chitchat:'The agent answered a chat message.',need_budget:'A purchase needs a confirmed spending limit.',
  need_task:'The agent needs a caption task.'};
type Turn={outcome:PreviewOutcome;facts:Facts;memo?:Memory;terms?:any};
type Execution={env:any;request:Request;localInvoice:(r:Request)=>Response;emit:(s:Stage)=>void;session:string;message:string};
async function execute(intent:Intent,prior:Awaited<ReturnType<typeof history>>,ops:Execution):Promise<Turn>{
  const {env,emit,message}=ops;
  const action=checkIntent(intent,message,prior.memory);
  if(action.kind==='question'){
    const paid=await sessionPayments(env,ops.session);
    const last=prior.turns.at(-1),lastRefusal=prior.lastRefusal;
    const facts:Facts={provider:provider.id,session_paid:paid.length?paid.map(r=>r.amount+' test USDC to '+r.provider+'; receipt '+r.hash).join('\n'):
      'This session has no verified payments.',service:'Tabby checks caption bills on Sepolia and only pays test USDC.'};
    if(last)facts.previous=JSON.stringify({outcome:last.outcome,facts:Object.fromEntries(Object.entries(last.facts).filter(([k])=>!['previous','last_refusal','recent_activity'].includes(k)))});
    const recent=prior.turns.filter((t:any)=>!['question','chitchat'].includes(t.outcome))
      .map((t:any)=>({outcome:t.outcome,facts:t.facts}));
    if(recent.length)facts.recent_activity=JSON.stringify(recent);
    if(prior.memory.limit)facts.last_spending_limit=prior.memory.limit+' test USDC';
    if(lastRefusal)facts.last_refusal=JSON.stringify(lastRefusal);
    const demo=await env.TABBY_RUNS.prepare("SELECT amount_units,provider,receipt_hash FROM agent_runs WHERE receipt_hash IS NOT NULL ORDER BY id LIMIT 1").first();
    if(demo)facts.recorded_demo='An earlier public demo paid '+decimal(demo.amount_units)+' test USDC to '+demo.provider+'. Receipt '+demo.receipt_hash;
    return {outcome:'question',facts};
  }
  if(action.kind==='chitchat')return {outcome:'chitchat',facts:{service:'Tabby can find a caption seller and review test USDC bills.'}};
  if(action.kind==='refused')return {outcome:'refused',facts:{reason:action.reason,
    ...('currency' in action&&action.currency?{requested_currency:action.currency}:{}),
    ...('requested' in action&&action.requested?{user_requested_amount:action.requested+' requested. No payment was sent.'}:{})}};
  if(action.kind==='need_budget'||action.kind==='need_task')return {outcome:action.kind,facts:{reason:action.reason},
    memo:action.kind==='need_budget'?{task:action.task,limit:null}:undefined};
  if(action.kind==='lookup'){
    emit({label:'ENS discovery',status:'working',detail:'Looking up the seller on Sepolia…'});
    try{
      const record=await resolveProvider(client,provider.id);
      emit({label:'ENS discovery',status:'pass',detail:'Found the seller’s billing link and wallet.',
        facts:[['Billing link',record.endpoint],['Payment address',record.payee],['Sepolia block',String(record.blockNumber)]]});
      return {outcome:'lookup',facts:{provider:provider.id,service:provider.service,billing_link:record.endpoint,
        payment_address:record.payee,mode:'Lookup only. No budget or payment is needed.'}};
    }catch{emit({label:'ENS discovery',status:'fail',detail:'The seller’s name could not be verified.'});
      return {outcome:'error',facts:{reason:'The seller’s name could not be verified.'}};}
  }
  if(action.kind!=='purchase')throw Error('Unknown action');
  const memo={task:action.task,limit:action.limit};
  const facts:Facts={task:action.task,limit:action.limit+' test USDC',provider:provider.id};
  let resolved:Awaited<ReturnType<typeof resolveProvider>>|undefined, invoice:any,decision:any, final:PreviewOutcome='error';
  let reason='The bill could not be verified.',wrongPayee=false;
  const read=invoiceReader(ops.request,ops.localInvoice);
  const saved=await preview({task:action.task,budget:action.units,provider},step=>{
    if(step.label==='Account balance'&&step.status==='pass')facts.balance=step.detail;
    if(step.outcome){final=step.outcome;reason=step.detail;return;}
    emit(step);
  },async name=>{
    resolved=await resolveProvider(client,name);
    if(!matchesPayee(action.hints,name,resolved.payee)){wrongPayee=true;throw Error('Payee mismatch');}
    return resolved;
  },async(url,init)=>{
    const response=await read(url,init);
    if(response.ok)invoice=await response.clone().json();
    return response;
  },async job=>{
    decision=await propose(job.task,provider,env.FIREWORKS_API_KEY,(url,init)=>fetch(url,{...init,redirect:'manual'}));
    return decision;
  });
  if(wrongPayee){facts.requested_payee=action.hints.join(', ');final='refused';reason='The requested recipient differs from the registered seller.';}
  facts.reason=reason;
  if(final==='funds')facts.next='The spending wallet needs funds before another review. No payment was sent.';
  if(invoice && /^[1-9]\d{0,77}$/.test(invoice.amount))facts.bill=decimal(invoice.amount)+' test USDC';
  if(!saved||!resolved||!invoice||!decision)return {outcome:final,memo,facts};
  const job={id:invoice.jobId,task:action.task,budget:action.units,provider:{...provider,endpoint:resolved.endpoint,payee:resolved.payee}};
  const refusal=policy(job,invoice);
  if(refusal)return {outcome:'refused',memo,facts:{...facts,reason:'The bill changed or expired before review.'}};
  const stopAt=Number(env.PAYMENT_STOP_AT);
  if(!env.PAYMENTS||!env.RELAY||!Number.isFinite(stopAt)||Date.now()>=stopAt*1000)
    return {outcome:'approved',memo,facts:{...facts,reason:'The bill passed. The signing window is closed. No payment was sent.'}};
  let ticket:string;
  try{ticket=await reserveProposal(env.PAYMENTS,{job,invoice},decision);}
  catch(error){
    if(error instanceof Error&&error.message==='Invoice already reserved. Request a new invoice.')
      return {outcome:'refused',memo,facts:{...facts,reason:'This bill already has a payment review.'}};
    throw error;
  }
  return {outcome:'approved',memo,facts:{...facts,next:'The owner must sign the exact bill. No payment has been sent.'},
    terms:{...saved,ticket,stopAt,job,invoice}};
}

export async function conversationResponse(request:Request,env:any,ctx:any,localInvoice:(r:Request)=>Response,override?:Complete){
  const input=await readDemoPost(request);if(input instanceof Response)return input;
  if(typeof input?.message!=='string'||!input.message.trim()||input.message.length>800)return reply({error:'Send a message under 801 characters.'},400);
  if(!env.FIREWORKS_API_KEY||!env.TABBY_RUNS||!env.PROPOSAL_LIMIT)return reply({error:'Chat is unavailable.'},503);
  if(!(await env.PROPOSAL_LIMIT.limit({key:request.headers.get('CF-Connecting-IP')??'unknown'})).success)return reply({error:'Please try again in one minute.'},429);
  const session=await sessionFor(request),message=input.message.trim(),complete=override??fireworks(env.FIREWORKS_API_KEY);
  const headers=new Headers({'Content-Type':'application/x-ndjson; charset=utf-8','Cache-Control':'no-store'});
  if(session.cookie)headers.set('Set-Cookie',session.cookie);
  let connected=true;
  const body=new ReadableStream({start(controller){
    const encoder=new TextEncoder(),clock=trackRun();
    const send=(value:object)=>{if(connected)controller.enqueue(encoder.encode(JSON.stringify(value)+'\n'));};
    const emit=(step:Stage)=>{clock.observe(step);send({step});};
    const work=async()=>{
      let phase='Understand request',operation='session_read',intentModel:string|null=null;
      try{
        emit({label:phase,status:'working',detail:'Reading your request…'});
        const prior=await history(env.TABBY_RUNS,session.id);
        operation='intent_model';
        const understood=await understand(message,{memory:prior.memory,last_outcome:prior.turns.at(-1)?.outcome??null},complete);
        const intent=understood.value;intentModel=understood.model;
        emit({label:phase,status:'pass',detail:'The AI read your request.',facts:[['AI model',intentModel],['Intent',intent.intent]]});
        phase='Check request';operation='policy_and_records';
        const result=await execute(intent,prior,{env,request,localInvoice,emit,session:session.id,message});
        const summary=result.outcome==='funds'?'The wallet needs more test USDC.':publicReasons[result.outcome as keyof typeof publicReasons]??result.facts.reason;
        // Publish only the decision category and code-authored reason. Keep private facts in the session.
        const stopped=result.outcome==='refused'||result.outcome==='error';
        const waiting=['need_budget','need_task','funds','model'].includes(result.outcome);
        emit({label:'Policy decision',status:stopped?'fail':waiting?'waiting':'pass',outcome:result.outcome,detail:summary});
        operation='session_write';
        const storedFacts=Object.fromEntries(Object.entries(result.facts).filter(([k])=>!['previous','recent_activity','last_refusal'].includes(k)));
        const recorded=await saveTurn(env.TABBY_RUNS,session.id,message,result.memo??null,result.outcome,storedFacts,'',result.terms?.ticket);
        phase='Write reply';operation='reply_model';emit({label:phase,status:'working',detail:'Writing from the checked facts…'});
        const answer=await explain(message,result.outcome,result.facts,complete);
        emit({label:phase,status:'pass',detail:'The AI answered from the checked facts.',facts:[['AI model',answer.model]]});
        operation='session_write';
        await saveAnswer(env.TABBY_RUNS,session.id,recorded.meta.last_row_id,answer.value.text);
        await saveRun(env.TABBY_RUNS,clock.finish());
        const effectiveLimit=result.memo?.limit??null;
        send({done:true,intent:intent.intent,parsed_budget_usdc:intent.budget_usdc,
          budget_usdc:effectiveLimit===null?null:Number(effectiveLimit),outcome:result.outcome,reason:result.facts.reason,
          answer:answer.value.text,model:answer.model,intentModel,terms:result.terms??null});
      }catch(error){
        const info=error instanceof InvalidAnswer?{attempts:error.models.length,models:error.models,issues:error.issues}:{};
        emit({label:phase,status:'fail',detail:'This step could not finish.'});
        await saveRun(env.TABBY_RUNS,clock.finish()).catch(()=>{});
        send({done:true,operation,error:error instanceof ModelServiceError?error.message:error instanceof InvalidAnswer?'The AI could not return a valid answer. Please try again.':'Chat could not finish this turn. Please try again.',intentModel,...info});
      }finally{if(connected)controller.close();}
    };
    const task=work();ctx?.waitUntil(task);return task;
  },cancel(){connected=false;}});
  return new Response(body,{headers});
}
