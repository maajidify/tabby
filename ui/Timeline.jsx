import React,{useId,useState} from 'react';
import ens from './marks/ens.svg';
import uniswap from './marks/uniswap.svg';
import blox from './marks/bloxchain.svg';
import {account,quoter} from '../chain/uniswap.ts';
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
const badge={
  'Fund shortfall':['Uniswap','The recorded swap supplied exactly 5.01 test USDC for the settled job.',hashes.swap],
  'Owner signs':['Bloxchain','The settled transaction contains the owner’s signed Bloxchain authorization.',hashes.paid],
  'Pay provider':['Bloxchain','The broadcaster relayed the signed transfer through the governed Account.',hashes.paid],
  'Verify payment':['Bloxchain','The settled Account transaction contains the Circle USDC Transfer event.',hashes.paid]
};
const statusText={working:'Running',pass:'Complete',fail:'Stopped',waiting:'Waiting',skipped:'Skipped',idle:'Pending'};
export function ChatStep({step,recorded}) {
  const {label,status,detail}=step;
  let integration;
  if(recorded && badge[label]){
    const [partner,text,hash]=badge[label];
    integration=[partner,text,explorer(hash)];
  } else if(label==='ENS discovery'||label==='Purchase checks'){
    integration=['ENS','Tabby checks the invoice against the endpoint and payee published by tabby.eth.','https://sepolia.app.ens.domains/tabby.eth'];
  } else if(label==='Funding quote'){
    integration=['Uniswap','Read-only exact-output quote for the Account’s USDC shortfall.','https://sepolia.etherscan.io/address/'+quoter];
  } else if(label==='Account balance' && step.link){
    integration=['Bloxchain','Tabby reads the USDC balance held by this governed Account.','https://sepolia.etherscan.io/address/'+account];
  }
  return <div className="stage" data-status={status}>
    <div className="step-head"><strong>{label}</strong><small>{statusText[status]}</small></div>
    <p>{detail}</p>
    {integration&&<PartnerBadge partner={integration[0]} detail={integration[1]} href={integration[2]}/>}
  </div>;
}
