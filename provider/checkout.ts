import {confirmedPayment} from '../chain/payment.ts';
import {client} from '../chain/public.ts';
import {readDemoPost,reply} from './proposal.ts';
import {sessionFor} from './session.ts';
import {formatUnits} from 'viem';

export async function reconcileTicket(env:any,session:string,ticket:string){
  const turn=await env.TABBY_RUNS.prepare('SELECT id FROM chat_turns WHERE session=? AND ticket=?').bind(session,ticket).first();
  if(!turn)return null;
  const row=await env.PAYMENTS.prepare('SELECT state,hash,terms,decision FROM payments WHERE ticket=?').bind(ticket).first();
  if(!row || row.state!=='verified'||!row.hash)return null;
  const {job,invoice}=JSON.parse(row.terms);
  const proof=await confirmedPayment(client,row.hash,invoice);
  const block=await client.getBlock({blockNumber:BigInt(proof.block)});
  await env.TABBY_RUNS.prepare("INSERT OR IGNORE INTO agent_runs (finished_ms,outcome,reason,bill_check,model,receipt_hash,provider,amount_units,limit_units) VALUES(?,'paid',?,NULL,?,?,?,?,?)")
    .bind(Number(block.timestamp)*1000,'The owner signed. The wallet paid the verified bill.',JSON.parse(row.decision).servedModel,
      proof.hash,invoice.providerId,invoice.amount,job.budget).run();
  return {hash:proof.hash,amount:formatUnits(BigInt(invoice.amount),6),provider:invoice.providerId};
}

export async function checkoutResponse(request:Request,env:any){
  const path=new URL(request.url).pathname;
  if(path==='/api/payment/prepare'||path==='/api/payment/sign')
    return reply({error:'This public chat only reviews bills and receipts.'},410);
  if(path!=='/api/payment/status')return reply({error:'Unknown action.'},404);
  const input=await readDemoPost(request);if(input instanceof Response)return input;
  if(!env.PAYMENTS||!env.TABBY_RUNS||typeof input?.ticket!=='string')return reply({error:'Payment unavailable.'},400);
  const session=await sessionFor(request);
  if(!await env.TABBY_RUNS.prepare('SELECT id FROM chat_turns WHERE session=? AND ticket=?').bind(session.id,input.ticket).first())
    return reply({error:'Unknown payment in this session.'},404);
  const row=await env.PAYMENTS.prepare('SELECT state,hash,detail FROM payments WHERE ticket=?').bind(input.ticket).first();
  if(!row)return reply({error:'Unknown payment.'},404);
  if(row.state==='review'||row.state==='prepared')return reply({state:'closed',hash:null,detail:'This bill review has closed.'});
  if(row.state==='verified'&&!await reconcileTicket(env,session.id,input.ticket))return reply({error:'Payment proof is unavailable.'},503);
  return reply({state:row.state,hash:row.hash,detail:row.detail});
}

export async function sessionPayments(env:any,session:string){
  const rows=await env.TABBY_RUNS.prepare('SELECT ticket FROM chat_turns WHERE session=? AND ticket IS NOT NULL').bind(session).all();
  const paid=[];
  for(const {ticket} of rows.results){const result=await reconcileTicket(env,session,ticket);if(result)paid.push(result);}
  return paid;
}
