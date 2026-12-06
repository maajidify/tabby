import React from 'react';
import {PartnerBadge} from './Timeline.jsx';
import {explorer,hashes} from './receipts.ts';

const receipts=[
  ['Trade','The wallet received 5.01 test USDC','Uniswap',hashes.swap],
  ['First payment','The wallet sent 0.01 test USDC','Bloxchain',hashes.allowed],
  ['Blocked payment','The wallet blocked a WETH payment','Bloxchain',hashes.rejected],
  ['Caption bill','The seller received 25 test USDC','Bloxchain',hashes.paid]
];
export function Evidence() {
  return <section className="evidence" aria-label="Earlier demo receipts">
    <strong>Earlier demo receipts</strong>
    <ul>{receipts.map(([label,detail,partner,hash])=><li key={hash}><a href={explorer(hash)} target="_blank" rel="noreferrer">
      <b>{label}</b><span>{detail} ↗</span></a><PartnerBadge partner={partner} detail={detail+'.'} href={explorer(hash)}/></li>)}</ul>
  </section>;
}
