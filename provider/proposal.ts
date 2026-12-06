import {reserveProposal} from './payments.mjs';
import {policy} from '../agent/policy.ts';
import {checkProposal,propose} from '../agent/fireworks.ts';

type Bindings = {
  PAYMENTS?:any; MODEL?:{fetch:(request:Request)=>Promise<Response>}; PAYMENT_STOP_AT?:string;
  FIREWORKS_API_KEY?: string;
  PROPOSAL_LIMIT?: {limit(input:{key:string}):Promise<{success:boolean}>};
};

export async function proposalResponse(request: Request, env: Bindings, choose=propose) {
  const reply=(data:object,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
  if(request.method!=='POST') return reply({error:'Use POST'},405);
  if(request.headers.get('Origin')!==new URL(request.url).origin) return reply({error:'Use the Tabby preview'},403);
  if(!request.headers.get('Content-Type')?.startsWith('application/json')) return reply({error:'Expected JSON'},415);
  if(Number(request.headers.get('Content-Length')??0)>4096) return reply({error:'Task is too long'},413);
  // Bound even chunked bodies before passing user text to the inference endpoint.
  const reader=request.body?.getReader();
  if(!reader) return reply({error:'Missing task'},400);
  const decoder=new TextDecoder();
  let bytes=0,body='';
  for (;;) {
    const {done,value}=await reader.read(); if(done)break;
    bytes+=value.length;
    if(bytes>4096){await reader.cancel();return reply({error:'Task is too long'},413);}
    body+=decoder.decode(value,{stream:true});
  }
  let input;
  try {input=JSON.parse(body+decoder.decode());}catch{return reply({error:'Invalid JSON'},400);}
  if(input?.provider!=='tabby.eth'||typeof input.task!=='string'||!input.task.trim()||input.task.length>800)
    return reply({error:'Use tabby.eth and a captioning task of up to 800 characters'},400);
  if(input.terms){
    const {job,invoice}=input.terms;
    if(!job?.provider||!invoice||job.task!==input.task||job.provider.id!==input.provider||
      job.provider.service!=='English captions'||typeof job.provider.endpoint!=='string'||
      policy(job,invoice))return reply({error:'Invalid invoice context'},400);
  }
  if((!env.FIREWORKS_API_KEY&&!env.MODEL) || !env.PROPOSAL_LIMIT) return reply({error:'Live model proposals are not configured'},503);
  const limit=await env.PROPOSAL_LIMIT.limit({key:request.headers.get('CF-Connecting-IP')??'unknown'});
  if(!limit.success) return reply({error:'Proposal limit reached. Try again in one minute.'},429);
  try {
    let decision;
    if(env.MODEL){
      const response=await env.MODEL.fetch(new Request('https://tabby.golnk.in/api/proposal',{method:'POST',
        headers:{Origin:'https://tabby.golnk.in','Content-Type':'application/json'},body:JSON.stringify({task:input.task,provider:input.provider})}));
      if(!response.ok)return reply({error:'Model service unavailable'},response.status);
      decision=await response.json();
    }else decision=await choose(input.task,{id:'tabby.eth',service:'English captions'},env.FIREWORKS_API_KEY!,
      (url,init)=>fetch(url,{...init,redirect:'manual'}));
    if(input.terms && env.PAYMENTS && checkProposal(decision.proposal,input.provider).choice==='propose'){
      const ticket=await reserveProposal(env.PAYMENTS,input.terms,decision);
      return reply({...decision,ticket,stopAt:Number(env.PAYMENT_STOP_AT)||null});
    }
    return reply(decision);
  } catch (error) {
    const message=error instanceof Error ? error.message : '';
    // Only publish known diagnostic categories. Never forward upstream response bodies.
    const http=/^Fireworks HTTP (\d{3})$/.exec(message);
    const category=http ? 'upstream HTTP '+http[1] :
      message==='Incomplete Fireworks proposal' ? 'incomplete response' :
      message==='Invalid Fireworks proposal' ? 'invalid proposal' :
      error instanceof SyntaxError ? 'invalid JSON' :
      /redirect/i.test(message) ? 'unsupported redirect' :
      /illegal invocation/i.test(message) ? 'transport invocation' :
      /AbortSignal|not a function/i.test(message) ? 'runtime capability' :
      /timeout|abort/i.test(message) ? 'request timed out' : 'transport error';
    return reply({error:'Fireworks could not complete the proposal',category},502);
  }
}
