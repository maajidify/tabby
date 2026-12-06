import React,{useId,useState} from 'react';
import ens from './marks/ens.svg';
import uniswap from './marks/uniswap.svg';
import blox from './marks/bloxchain.svg';
import {account} from '../chain/uniswap.ts';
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
      <a href={href} target="_blank" rel="noreferrer">View record ↗</a></span></span>;
}
const badge={
  'Fund shortfall':['Uniswap','Uniswap supplied the missing 5.01 test USDC.',hashes.swap],
  'Owner signs':['Bloxchain','The wallet checked the owner’s signature.',hashes.paid],
  'Pay provider':['Bloxchain','The wallet sent the signed payment.',hashes.paid],
  'Verify payment':['Bloxchain','The receipt shows who received the money.',hashes.paid]
};
const titles={
  'ENS discovery':'Find the seller', 'Provider invoice':'Get the bill',
  'Model proposal':'Ask the AI', 'Purchase checks':'Check the bill',
  'Account balance':'Check the wallet', 'Policy decision':'Decision',
  'Fund shortfall':'Check the earlier trade', 'Owner signs':'Check the signature',
  'Pay provider':'Find the payment', 'Verify payment':'Check the receipt'
};
const statusText={working:'Running',pass:'Complete',fail:'Stopped',waiting:'Waiting',skipped:'Skipped',idle:'Pending'};
export function ChatStep({step,recorded}) {
  const {label,status,detail}=step;
  let integration;
  if(recorded && badge[label]){
    const [partner,text,hash]=badge[label];
    integration=[partner,text,explorer(hash)];
  } else if(label==='ENS discovery'||label==='Purchase checks'){
    integration=['ENS',label==='ENS discovery'?'ENS supplies the seller’s billing link and wallet.':'Tabby checks the bill against the seller’s ENS address.','https://sepolia.app.ens.domains/tabby.eth'];
  } else if(label==='Account balance' && step.link){
    integration=['Bloxchain','This wallet holds the test USDC available for payment.','https://sepolia.etherscan.io/address/'+account];
  }
  return <div className="stage" data-status={status}>
    <div className="step-head"><strong>{titles[label]??label}</strong><small>{statusText[status]}</small></div>
    <p>{detail}</p>
    {step.facts?.length>0&&<details className="chat-details"><summary>Details</summary>
      <dl>{step.facts.map(([name,value])=><div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
    </details>}
    {integration&&<PartnerBadge partner={integration[0]} detail={integration[1]} href={integration[2]}/>}
  </div>;
}
