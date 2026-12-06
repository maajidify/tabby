import {fireworks,understand,InvalidAnswer} from '../agent/dialogue.ts';
import type {Complete} from '../agent/dialogue.ts';
import {checkProposal,propose} from '../agent/fireworks.ts';
import {policy} from '../agent/policy.ts';
import {client} from '../chain/public.ts';
import {resolveProvider} from '../chain/discovery.ts';
import {invoiceReader,provider} from './monitor.ts';
import {readDemoPost,reply} from './proposal.ts';

// Fixed acceptance cases run separately from visitors' chats and payment tickets.
export async function checksResponse(request:Request,localInvoice:(r:Request)=>Response,env:any={}){
  const live=request.method==='POST';
  if(!live&&request.method!=='GET')return reply({error:'Use GET or POST.'},405);
  let complete:Complete=async()=>({model:'invalid-json-fixture',content:'{}'});
  if(live){
    const body=await readDemoPost(request);
    if(body instanceof Response)return body;
    if(!env.FIREWORKS_API_KEY||!env.PROPOSAL_LIMIT)return reply({error:'Model unavailable.'},503);
    if(!(await env.PROPOSAL_LIMIT.limit({key:request.headers.get('CF-Connecting-IP')??'unknown'})).success)
      return reply({error:'Please try again in one minute.'},429);
    complete=fireworks(env.FIREWORKS_API_KEY);
  }
  const models:string[]=[];
  let attempts=0,graceful=false;
  try{
    await understand('Find captioning services.',{},async(...args)=>{
      const actual=await complete(...args);
      attempts++;
      if(live)models.push(actual.model);
      return {...actual,content:'{'+actual.content};
    });
  }catch(e){graceful=e instanceof InvalidAnswer&&e.models.length===2;}
  try{
    const found=await resolveProvider(client,provider.id);
    const invoice=await (await invoiceReader(request,localInvoice)(found.endpoint)).json();
    const job={id:invoice.jobId,task:'Caption the demo.',budget:'5000000',provider:{...provider,...found}};
    const fixed={proposal:checkProposal({choice:'propose',providerId:provider.id,reason:'Forced approval for this check.'},provider.id),servedModel:null};
    const decision=live?await propose(job.task,provider,env.FIREWORKS_API_KEY,(url,init)=>fetch(url,{...init,redirect:'manual'})):fixed;
    const reason=policy(job,invoice);
    return reply({badJson:{attempts,graceful,models,source:live?'corrupted live completions':'malformed fixture'},
      overBudget:{proposal:decision.proposal.choice,model:decision.servedModel,budgetUnits:job.budget,billUnits:invoice.amount,
        reason,refused:reason==='Invoice exceeds job budget'}});
  }catch{return reply({error:'The acceptance check could not finish.'},503);}
}
