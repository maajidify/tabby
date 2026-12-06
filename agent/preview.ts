import {erc20Abi, formatUnits} from 'viem';
import {account,usdc} from '../chain/uniswap.ts';
import {client} from '../chain/public.ts';
import {resolveProvider} from '../chain/discovery.ts';
import {policy} from './policy.ts';
import {checkProposal} from './fireworks.ts';
import type {JobInput} from '../chain/discovery.ts';
import type {Invoice} from './purchase.ts';

export type PreviewOutcome = 'approved'|'refused'|'funds'|'model'|'error'|'lookup'|'question'|'chitchat'|'need_budget'|'need_task';
export type Stage = {outcome?:PreviewOutcome; billCheck?:'passed'|'refused'; label:string; detail:string; status:'working'|'pass'|'fail'|'waiting'|'skipped'; link?:string; facts?:[string,string][]};
const nextPaint=()=>new Promise<void>(done=>setTimeout(done,0));
const refusalCopy:Record<string,string>={
  'Invoice identity mismatch':'The bill’s details don’t match this job and seller.',
  'Payee mismatch':'Tabby could not match the seller’s payment address.',
  'Unexpected chain or token':'The bill uses the wrong network or currency.',
  'Invalid base-unit amount':'The bill or budget has an invalid amount.',
  'Invoice exceeds job budget':'This bill exceeds your budget.',
  'Invoice expired':'This bill has expired. Ask for a fresh bill.'
};
const explainRefusal=(reason:string)=>refusalCopy[reason]??'Tabby could not verify this bill.';

async function requestProposal(job:JobInput) {
  const response=await fetch('/api/proposal',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({provider:job.provider.id,task:job.task}),signal:AbortSignal.timeout(95000)});
  if(!response.ok) throw Error(response.status===503?'Live model is unconfigured':response.status===429?'Model rate limit reached':'Model unavailable');
  const result=await response.json();
  if(typeof result.servedModel!=='string'||!result.servedModel)throw Error('Missing serving model');
  return {proposal:checkProposal(result.proposal,job.provider.id),servedModel:result.servedModel};
}
export async function preview(input:JobInput,emit:(stage:Stage)=>void,
  lookup=(name:string)=>resolveProvider(client,name),request=fetch,choose=requestProposal,
  readBalance=()=>client.readContract({address:usdc,abi:erc20Abi,functionName:'balanceOf',args:[account]})) {
  let label='ENS discovery';
  try {
    emit({label,status:'working',detail:'Looking up the seller’s billing link and wallet…'});
    const {endpoint,payee,blockNumber}=await lookup(input.provider.id);
    emit({label,status:'pass',detail:`Found the billing link and wallet for ${input.provider.id}.`,
      facts:[['Billing link',endpoint],['Payment address',payee],['Sepolia block',String(blockNumber)]],
      link:`https://sepolia.app.ens.domains/${encodeURIComponent(input.provider.id)}`});
    label='Provider invoice';
    emit({label,status:'working',detail:'Asking the seller for a fresh bill…'});
    const response=await request(endpoint,{redirect:'error',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(15000)});
    if(!response.ok)throw Error('Invoice endpoint returned HTTP '+response.status);
    const invoice:Invoice=await response.json();
    if(!invoice||typeof invoice.id!=='string')throw Error('Invalid invoice');
    emit({label,status:'pass',detail:'The seller sent a bill.',facts:[['Bill number',invoice.id]]});
    const job={...input,id:invoice.jobId,provider:{...input.provider,endpoint,payee}};
    const preflight=policy(job,invoice);
    label='Model proposal';
    let choice: 'propose'|'decline'|undefined;
    if(preflight) emit({label,status:'skipped',detail:'Tabby spotted a problem before asking the AI.'});
    else {
      emit({label,status:'working',detail:'The AI is checking whether the seller offers this service…'});
      try {
        const result=await choose(input);
        choice=result.proposal.choice;
        const facts:[string,string][]=[['AI model',result.servedModel]];
        const reason=result.proposal.reason.trim();
        if(reason.split(/\s+/).length<=12) facts.push(['AI explanation',reason]);
        emit({label,status:choice==='propose'?'pass':'fail',facts,detail:choice==='propose'
          ?'The AI suggests using this seller.':'The AI declined this request.'});
      } catch (error) {
        const busy=error instanceof Error && error.message==='Model rate limit reached';
        emit({label,status:'fail',detail:busy?'The AI is busy. Try again in one minute.':'The AI could not answer. Tabby will still check the bill.'});
      }
    }
    label='Purchase checks';
    emit({label,status:'working',detail:'Checking the recipient, currency, network, price, and deadline…'});
    await nextPaint();
    const refusal=policy(job,invoice);
    if(refusal) {
      const why=explainRefusal(refusal);
      emit({label,status:'fail',billCheck:'refused',detail:why});
      emit({label:'Policy decision',status:'fail',outcome:'refused',detail:why});return;
    }
    emit({label,status:'pass',billCheck:'passed',detail:`The bill is ${formatUnits(BigInt(invoice.amount),6)} test USDC. Your limit is ${formatUnits(BigInt(input.budget),6)} test USDC.`,
      facts:[['Bill expires',new Date(invoice.expires*1000).toLocaleString()]]});
    if(choice==='decline') {emit({label:'Policy decision',status:'fail',outcome:'refused',detail:'The AI declined. Tabby stopped before asking for approval.'});return;}
    if(!choice) {emit({label:'Policy decision',status:'waiting',outcome:'model',detail:'The bill passed. Tabby still needs an answer from the AI.'});return;}
    label='Account balance';
    emit({label,status:'working',detail:'Checking how much test USDC the wallet holds…'});
    const balance=await readBalance();
    const amount=BigInt(invoice.amount);
    const balanceLink='https://sepolia.etherscan.io/address/'+account;
    emit({label,status:'pass',detail:formatUnits(balance,6)+' test USDC available.',link:balanceLink});
    const reason=policy(job,invoice);
    if(reason){emit({label:'Policy decision',status:'fail',outcome:'refused',billCheck:'refused',detail:explainRefusal(reason)});return;}
    if(balance<amount){
      emit({label:'Policy decision',status:'waiting',outcome:'funds',detail:'The wallet needs '+formatUnits(amount-balance,6)+' more test USDC.'});
      return;
    }
    emit({label:'Policy decision',status:'pass',outcome:'approved',detail:'The bill passed. The wallet has enough to pay.'});
    return {id:invoice.id,amount:formatUnits(amount,6),payee,provider:input.provider.id,expires:invoice.expires};
  } catch {
    const errors:Record<string,string>={
      'ENS discovery':'Tabby could not verify the seller’s billing link and wallet.',
      'Provider invoice':'Tabby could not read the seller’s bill.',
      'Account balance':'Tabby could not read the wallet balance.'
    };
    const cause=errors[label]??'Tabby could not finish this check.';
    emit({label,status:'fail',detail:cause});
    emit({label:'Policy decision',status:'fail',outcome:'error',detail:cause});
  }
}
