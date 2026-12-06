import {erc20Abi} from 'viem';
import {sepolia} from 'viem/chains';
import {propose} from '../agent/fireworks.ts';
import {preview} from '../agent/preview.ts';
import {resolveProvider} from '../chain/discovery.ts';
import {client} from '../chain/public.ts';
import {account,usdc} from '../chain/uniswap.ts';
import {readDemoPost,reply} from './proposal.ts';
import type {Bindings} from './proposal.ts';
import {saveRun,trackRun} from './run-log.ts';
import type {RunDatabase} from './run-log.ts';

export const provider={id:'tabby.eth',service:'English captions'};

async function walletBalance() {
  if(await client.getChainId()!==sepolia.id)throw Error('Wrong network');
  const block=await client.getBlockNumber({cacheTime:0});
  const units=await client.readContract({address:usdc,abi:erc20Abi,functionName:'balanceOf',args:[account],blockNumber:block});
  return {units:String(units),block:String(block)};
}

export async function agentStateResponse(request:Request,lookup=resolveProvider,balance=walletBalance) {
  if(request.method!=='GET')return reply({error:'Use GET.'},405);
  const [name,funds]=await Promise.allSettled([lookup(client,provider.id),balance()]);
  const records=name.status==='fulfilled'?{endpoint:name.value.endpoint,payee:name.value.payee,block:String(name.value.blockNumber)}:null;
  return reply({name:provider.id,wallet:account,records,balance:funds.status==='fulfilled'?funds.value:null,
    checkedAt:Date.now()});
}

export function invoiceReader(request:Request,localInvoice:(request:Request)=>Response):typeof fetch {
  const origin=new URL(request.url).origin;
  return async (target,init)=>{
    const url=new URL(target instanceof Request?target.url:String(target));
    // Use the local handler for our own resolved URL. External HTTPS sellers use fetch.
    if(url.origin===origin && url.pathname==='/invoice')return localInvoice(new Request(url));
    return fetch(target,init);
  };
}

type Context={waitUntil:(work:Promise<void>)=>void};
export async function previewResponse(request:Request,env:Bindings & {TABBY_RUNS?:RunDatabase},
  ctx:Context|undefined,localInvoice:(request:Request)=>Response,runPreview=preview) {
  const input=await readDemoPost(request);
  if(input instanceof Response)return input;
  if(typeof input?.task!=='string'||!input.task.trim()||input.task.length>800||
    typeof input.budget!=='string'||!/^[1-9]\d{0,77}$/.test(input.budget)||BigInt(input.budget)>=2n**256n) {
    return reply({error:'Send a caption task and a valid limit.'},400);
  }
  const db=env.TABBY_RUNS;
  if(!db||!env.PROPOSAL_LIMIT)return reply({error:'The preview is unavailable.'},503);
  const rate=await env.PROPOSAL_LIMIT.limit({key:request.headers.get('CF-Connecting-IP')??'unknown'});
  if(!rate.success)return reply({error:'Please try again in one minute.'},429);

  const readBill=invoiceReader(request,localInvoice);
  const encoder=new TextEncoder();
  let connected=true;
  const stream=new ReadableStream({
    start(controller) {
      const send=(value:object)=>{if(connected)controller.enqueue(encoder.encode(JSON.stringify(value)+'\n'));};
      const run=async()=>{
        const clock=trackRun();
        try {
          const terms=await runPreview({task:input.task,budget:input.budget,provider},step=>{
            clock.observe(step);send({step});
          },undefined,readBill,job=>propose(job.task,provider,env.FIREWORKS_API_KEY??'',
            (url,init)=>fetch(url,{...init,redirect:'manual'})));
          await saveRun(db,clock.finish());
          send({done:true,terms:terms??null});
        } catch {send({error:'The preview could not finish. Please try again.'});}
        finally {if(connected)controller.close();}
      };
      const work=run();
      ctx?.waitUntil(work);
      return work;
    },
    cancel(){connected=false;}
  });
  return new Response(stream,{headers:{'Content-Type':'application/x-ndjson; charset=utf-8','Cache-Control':'no-store'}});
}
