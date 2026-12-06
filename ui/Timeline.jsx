import React,{useId,useState} from 'react';
import ens from './marks/ens.svg';
import uniswap from './marks/uniswap.svg';
import blox from './marks/bloxchain.svg';
import {explorer,hashes} from './receipts.ts';

const marks={ENS:ens,Uniswap:uniswap,Bloxchain:blox};
export function PartnerBadge({partner,detail,href}) {
  const id=useId(),[open,setOpen]=useState(false);
  return <span className="partner" data-open={open}
    onMouseEnter={()=>setOpen(true)} onMouseLeave={()=>setOpen(false)}
    onFocus={()=>setOpen(true)} onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget))setOpen(false);}}
    onKeyDown={event=>{if(event.key==='Escape'){event.currentTarget.querySelector('button').focus();setOpen(false);}}}>
    <button type="button" className="badge-button" aria-expanded={open} aria-controls={id}
      onClick={()=>setOpen(true)}><img src={marks[partner]} alt=""/>{partner}</button>
    <span className="partner-tip" id={id} hidden={!open}>{detail}
      <a href={href} target="_blank" rel="noreferrer">Open evidence ↗</a></span></span>;
}
const list=['ENS discovery','Provider invoice','Model proposal','Purchase checks','Policy decision','Fund shortfall','Owner signs','Pay provider','Verify payment'];
const badge={
  'Fund shortfall':['Uniswap','The recorded swap supplied exactly 5.01 test USDC for the settled job.',hashes.swap],
  'Owner signs':['Bloxchain','The settled transaction contains the owner’s signed Bloxchain authorization.',hashes.paid],
  'Pay provider':['Bloxchain','The broadcaster relayed the signed transfer through the governed Account.',hashes.paid],
  'Verify payment':['Bloxchain','The settled Account transaction contains the Circle USDC Transfer event.',hashes.paid]
};
const statusText={working:'Running',pass:'Complete',fail:'Stopped',waiting:'Waiting',skipped:'Skipped',idle:'Pending'};
export function Timeline({steps,settled=false,name='tabby.eth'}) {
  const decision=steps.find(s=>s.label==='Policy decision');
  const ended=decision?.status==='fail' || (settled && steps.some(s=>s.status==='fail'));
  return <ol className="timeline">{(settled?list.slice(-4):list).map(label=>{
    const step=steps.find(s=>s.label===label);
    let status=step?.status??(ended?'skipped':'idle');
    let detail=step?.detail??'';
    if(!step&&!settled&&decision&&!ended && label==='Fund shortfall') {
      status='skipped'; detail='Funding is outside this read-only quote. Inspect the settled swap below.';
    }
    const integration=badge[label];
    return <li key={label} data-status={status}>
      <div className="step-head"><strong>{label}</strong><span className="step-state">{statusText[status]}</span></div>
      <div className="step-body">{detail&&<p>{detail}</p>}
        {(label==='ENS discovery'||label==='Purchase checks')&&<PartnerBadge partner="ENS" detail={label==='Purchase checks'?'The invoice payee must match the Sepolia address resolved from ENS.':'ENS publishes the invoice endpoint and Sepolia payee for '+name+'.'}
          href={step?.link??('https://sepolia.app.ens.domains/'+encodeURIComponent(name))}/>}
        {integration&&<PartnerBadge partner={integration[0]} detail={integration[1]} href={explorer(integration[2])}/>}
      </div>
    </li>;
  })}</ol>;
}
