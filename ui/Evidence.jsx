import React from 'react';

const receipts = [
  ['Uniswap swap','5.01 USDC received','0xf739dc9621c8c5fac32c07a2b211200d9db0feb3cc0e8e28dd2b84cd03305e3f'],
  ['Allowed USDC payment','0.01 USDC sent','0x5cdadd186be4d4ad446968234f80fbd29faca58f271741c9328f841f26bf645b'],
  ['Rejected WETH payment','Reverted onchain','0xab2bd4299f49bd18490080db12ca33f4835762f43696b76ef44948fc06ffa58d'],
  ['Settled captioning invoice','25 USDC sent','0x5861ff9ad5bd81c1b21c784121f4fdf2ece0430cfcf2627e5f7ac325e26e9f80']
];

export function Evidence() {
  return <section className="evidence">
    <h2>Previous Sepolia transactions</h2>
    <p>For the settled 25 USDC job, Fireworks proposed the captioning provider and the owner signed the payment.</p>
    <ul>{receipts.map(([label,detail,hash]) => <li key={hash}><a href={'https://sepolia.etherscan.io/tx/'+hash} target="_blank" rel="noreferrer">
      <b>{label}</b><span>{detail} ↗</span></a></li>)}</ul>
  </section>;
}
