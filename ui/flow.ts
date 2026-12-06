import {createPublicClient, erc20Abi, formatUnits, http} from 'viem';
import {account,usdc} from '../chain/uniswap.ts';
import {sepolia} from 'viem/chains';
import {resolveProvider} from '../chain/discovery.ts';
import {quoteShortfall} from './funding.ts';
import {policy} from '../agent/policy.ts';
import {checkProposal} from '../agent/fireworks.ts';
import type {JobInput} from '../chain/discovery.ts';
import type {Invoice} from '../agent/purchase.ts';

export const client = createPublicClient({
  chain: sepolia, transport: http('https://ethereum-sepolia-rpc.publicnode.com', {timeout:10000,retryCount:1}), ccipRead:false
});
export type Stage = {label:string; detail:string; status:'working'|'pass'|'fail'|'waiting'|'skipped'; link?:string};
const nextPaint=()=>new Promise<void>(done=>setTimeout(done,0));

async function requestProposal(job:JobInput,terms?:object) {
  const response=await fetch('/api/proposal',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({provider:job.provider.id,task:job.task,terms}),signal:AbortSignal.timeout(95000)});
  if(!response.ok) throw Error(response.status===503?'Live model is unconfigured':response.status===429?'Model rate limit reached':'Model unavailable');
  const result=await response.json();
  if(typeof result.servedModel!=='string'||!result.servedModel)throw Error('Missing serving model');
  return {proposal:checkProposal(result.proposal,job.provider.id),servedModel:result.servedModel,ticket:result.ticket,stopAt:result.stopAt};
}
export async function preview(input:JobInput,emit:(stage:Stage)=>void,
  lookup=(name:string)=>resolveProvider(client,name),request=fetch,choose=requestProposal,
  readBalance=()=>client.readContract({address:usdc,abi:erc20Abi,functionName:'balanceOf',args:[account]}),
  quote=(shortfall:bigint)=>quoteShortfall(client,shortfall)) {
  let label='ENS discovery';
  try {
    emit({label,status:'working',detail:'Resolving the invoice endpoint and Sepolia payee…'});
    const {endpoint,payee,blockNumber}=await lookup(input.provider.id);
    emit({label,status:'pass',detail:`${input.provider.id} · block ${blockNumber}\n${endpoint}\n${payee}`,
      link:`https://sepolia.app.ens.domains/${encodeURIComponent(input.provider.id)}`});
    label='Provider invoice';
    emit({label,status:'working',detail:'Requesting a fresh quote…'});
    const response=await request(endpoint,{redirect:'error',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(15000)});
    if(!response.ok)throw Error('Invoice endpoint returned HTTP '+response.status);
    const invoice:Invoice=await response.json();
    if(!invoice||typeof invoice.id!=='string')throw Error('Invalid invoice');
    emit({label,status:'pass',detail:invoice.id});
    const job={...input,id:invoice.jobId,provider:{...input.provider,endpoint,payee}};
    const preflight=policy(job,invoice);
    label='Model proposal';
    let ticket:string|undefined,stopAt:number|undefined;
    let choice: 'propose'|'decline'|undefined;
    if(preflight) emit({label,status:'skipped',detail:'Invoice preflight refused this quote before inference.'});
    else {
      emit({label,status:'working',detail:'Fireworks is evaluating the captioning task…'});
      try {
        const result=await choose(input,{job,invoice});
        ticket=result.ticket;stopAt=result.stopAt;
        choice=result.proposal.choice;
        emit({label,status:choice==='propose'?'pass':'fail',detail:`${result.servedModel} · ${choice}\n${result.proposal.reason}`});
      } catch (error) {
        emit({label,status:'fail',detail:(error instanceof Error?error.message:'Model unavailable')+'. Policy preview continues.'});
      }
    }
    label='Purchase checks';
    emit({label,status:'working',detail:'Checking chain, token, payee, budget and expiry…'});
    await nextPaint();
    const refusal=policy(job,invoice);
    if(refusal) {
      emit({label,status:'fail',detail:refusal});
      emit({label:'Policy decision',status:'fail',detail:'Refused. '+refusal+'.'});return;
    }
    emit({label,status:'pass',detail:`Provider, Sepolia chain, USDC token and payee match. Quote expires at ${new Date(invoice.expires*1000).toLocaleTimeString()}.\n${formatUnits(BigInt(invoice.amount),6)} USDC quoted · ${formatUnits(BigInt(input.budget),6)} USDC limit.`});
    if(choice==='decline') {emit({label:'Policy decision',status:'fail',detail:'Model declined this task. No authorization requested.'});return;}
    if(!choice) {emit({label:'Policy decision',status:'waiting',detail:'Invoice checks passed. A model proposal is still required before owner review.'});return;}
    label='Account balance';
    emit({label,status:'working',detail:'Reading the governed Account’s Sepolia USDC balance…'});
    const balance=await readBalance();
    const amount=BigInt(invoice.amount);
    const balanceLink='https://sepolia.etherscan.io/address/'+account;
    emit({label,status:'pass',detail:formatUnits(balance,6)+' test USDC available.',link:balanceLink});
    const reason=policy(job,invoice);
    if(reason){emit({label:'Policy decision',status:'fail',detail:reason});return;}
    if(balance<amount){
      emit({label:'Funding quote',status:'working',detail:'Reading Uniswap Sepolia pools…'});
      try {emit({label:'Funding quote',status:'pass',detail:await quote(amount-balance)});}
      catch{emit({label:'Funding quote',status:'skipped',detail:'No live swap quote available. You can pre-fund with test USDC.'});}
      emit({label:'Policy decision',status:'waiting',detail:'Funding required. The Account needs '+formatUnits(amount-balance,6)+' more test USDC to pay this invoice.'});
      return;
    }
    emit({label:'Policy decision',status:'pass',detail:'The proposal, invoice and available balance passed review.'});
    return {id:invoice.id,amount:formatUnits(amount,6),payee,provider:input.provider.id,expires:invoice.expires,...(ticket?{ticket,stopAt,job,invoice}:{})};
  } catch(error) {
    const reason=error instanceof Error&&error.message.length<160?error.message:'Live lookup failed. Try again.';
    emit({label,status:'fail',detail:reason});
    emit({label:'Policy decision',status:'fail',detail:'Stopped. Required information could not be verified.'});
  }
}
