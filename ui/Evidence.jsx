import React,{useState} from 'react';
import {PartnerBadge,Timeline} from './Timeline.jsx';
import {explorer,hashes} from './receipts.ts';

const receipts=[
  ['Uniswap swap','5.01 USDC received','Uniswap',hashes.swap],
  ['Allowed USDC payment','0.01 USDC sent','Bloxchain',hashes.allowed],
  ['Rejected WETH payment','The Account guard rejected a WETH transfer','Bloxchain',hashes.rejected],
  ['Settled captioning invoice','25 USDC sent','Bloxchain',hashes.paid]
];
export function Evidence() {
  const [steps,setSteps]=useState([]),[busy,setBusy]=useState(false);
  async function trace(){
    setSteps([]);setBusy(true);
    try {
      const {traceSettlement}=await import('./trace.ts');
      await traceSettlement(s=>setSteps(rows=>[...rows.filter(r=>r.label!==s.label),s]));
    } catch {setSteps([{label:'Fund shortfall',status:'fail',detail:'The trace could not load. Try again.'}]);}
    finally {setBusy(false);}
  }
  return <section className="evidence">
    <h2>Previous Sepolia transactions</h2>
    <p>For the settled 25 USDC job, Fireworks proposed the captioning provider and the owner signed the payment.</p>
    <button className="secondary" onClick={trace} disabled={busy}>{busy?'Reading Sepolia…':'Trace settled payment'}</button>
    {steps.length>0&&<div className="flow archived" aria-live="polite"><h3>Settled job · live receipt checks</h3><Timeline steps={steps} settled/></div>}
    <ul>{receipts.map(([label,detail,partner,hash])=><li key={hash}><a href={explorer(hash)} target="_blank" rel="noreferrer">
      <b>{label}</b><span>{detail} ↗</span></a><PartnerBadge partner={partner} detail={detail+'. See the Sepolia receipt.'} href={explorer(hash)}/></li>)}</ul>
  </section>;
}
