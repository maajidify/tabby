import {propose} from '../agent/fireworks.ts';

export type Bindings = {
  FIREWORKS_API_KEY?: string;
  PROPOSAL_LIMIT?: {limit(input:{key:string}):Promise<{success:boolean}>};
};

export const reply=(data:object,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});

export async function readDemoPost(request:Request) {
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
  return input;
}

export async function proposalResponse(request: Request, env: Bindings, choose=propose) {
  const input=await readDemoPost(request);
  if(input instanceof Response) return input;
  if(input?.provider!=='tabby.eth'||typeof input.task!=='string'||!input.task.trim()||input.task.length>800)
    return reply({error:'Use tabby.eth and a captioning task of up to 800 characters'},400);
  if(!env.FIREWORKS_API_KEY || !env.PROPOSAL_LIMIT) return reply({error:'Live model proposals are not configured'},503);
  const limit=await env.PROPOSAL_LIMIT.limit({key:request.headers.get('CF-Connecting-IP')??'unknown'});
  if(!limit.success) return reply({error:'Proposal limit reached. Try again in one minute.'},429);
  try {
    const decision=await choose(input.task,{id:'tabby.eth',service:'English captions'},env.FIREWORKS_API_KEY,
      (url,init)=>fetch(url,{...init,redirect:'manual'}));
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
