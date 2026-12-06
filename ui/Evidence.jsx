import React from 'react';
import {PartnerBadge} from './Timeline.jsx';
import {explorer,hashes} from './receipts.ts';

const receipts=[
  ['Uniswap swap','5.01 USDC received','Uniswap',hashes.swap],
  ['Allowed USDC payment','0.01 USDC sent','Bloxchain',hashes.allowed],
  ['Rejected WETH payment','The Account guard rejected a WETH transfer','Bloxchain',hashes.rejected],
  ['Settled captioning invoice','25 USDC sent','Bloxchain',hashes.paid]
];
export function Evidence() {
  return <section className="evidence" aria-label="Previous Sepolia transactions">
    <strong>Previous Sepolia transactions</strong>
    <ul>{receipts.map(([label,detail,partner,hash])=><li key={hash}><a href={explorer(hash)} target="_blank" rel="noreferrer">
      <b>{label}</b><span>{detail} ↗</span></a><PartnerBadge partner={partner} detail={detail+'. See the Sepolia receipt.'} href={explorer(hash)}/></li>)}</ul>
  </section>;
}
