import {formatEther, formatUnits} from 'viem';
import {explorer, hashes} from './receipts.ts';

type ReceiptDetails = {
  milestone?: [partner: 'Bloxchain' | 'Uniswap' | 'ENS', note: string];
  paid?: bigint;
  blocked?: boolean;
};
type Receipt = [action: string, hash: string, block: number, feeWei: bigint, details?: ReceiptDetails];

// Recorded Sepolia receipts, oldest first. Paid amounts are outgoing USDC base units.
const receipts: Receipt[] = [
  ["Created the wallet", "0x7183e15f11c9dc8663821a42afff90d66fbcffe58f6cc9e8136e438d0df494bf", 12278500, 76855995519986n,
    {milestone: ['Bloxchain', 'The owner opened a wallet with built-in safety rules.']}],
  ["Added 20 test USDC", "0x0045a7087700630c32bc5f230811347ef040633aedcbf6fc46f5b1ac26134cc7", 12278549, 18987097563n],
  ["Added money for network fees", "0xca5de37b78d7ab1ad7091ee694c7bebfafe1b41110ea2687c1cbdcb4bb3ccd76", 12278569, 218985426000n],
  ["Allowed USDC payments", "0xdca23a5e8d7226e62c63fff7a67d39605ad71138ece83798b10b2f8790ad7ada", 12278582, 2931581825214n],
  ["Set who could sign and send", "0xc71918bf6526c6fe615f68af4e2a80467f70b073b28a16a6391c184e16605526", 12278609, 6381477700000n],
  ["Allowed the first payment", hashes.allowed, 12278611, 2004693600000n,
    {milestone: ['Bloxchain', 'The wallet sent 0.01 test USDC.'], paid: 10000n}],
  ["Blocked the WETH payment", hashes.rejected, 12278613, 136145100000n,
    {milestone: ['Bloxchain', 'The wallet blocked this currency. The recipient received nothing.'], blocked: true}],
  ["Added money for trade fees", "0xd0a54eecfd9580463f2a9f2c3b66c04c842f83622b2f8330069cbfb296db2dc8", 12278668, 41596674000n],
  ["Changed test ETH into WETH", "0x11a3ee5bfe0760a8694dba3ab32222e245ff5bbe0fbc4548e2dcab1d2b27c84c", 12278669, 278800552198n],
  ["Added WETH to the wallet", "0x4387bf74d75b90cc0fafceaa25fcaf7c595b9648f9bcb28ef69a6772f7a18e9c", 12278670, 261381894978n],
  ["Chose which services could trade", "0xffa61da7bed8ee7df81dc3949032631f2c14dcb780255f320a8e4e65d5d6903b", 12278672, 19044208413120n],
  ["Allowed the wallet to trade", "0x625e78afd89d09bb00809a72c1e3e383f535e5e459c17d3aafdc96bd0ad3b2dc", 12278674, 16880797484739n],
  ["Set a WETH spending limit", "0xb3828f42c617674c47c21a954cce8f4878d95b7f235f0fb6ba780834b4e47fb2", 12278677, 2958544021923n],
  ["Bought the missing USDC", hashes.swap, 12278678, 4132481694408n,
    {milestone: ['Uniswap', 'The trade added exactly 5.01 test USDC to the wallet.']}],
  ["Removed permission to spend WETH", "0xf6da5b31c381d739115290ac2acc3f3a0ab6a9c25ba89a7a81a76d8cfd530acf", 12278680, 2576692716570n],
  ["Set up storage for the name", "0x90de6389399cf1f75e46748af21a0dfa1fba09721275610f81953773cdbcbcf1", 12280493, 825433441530n],
  ["Created test money for the name", "0xf37795cbaf316761076eb981d8a7ef1c83a09a44e4a92c484eee3a09c9911043", 12280494, 146547021231n],
  ["Approved the name fee", "0xc8e73e9056479dae802c17c23099aafae214f37c360c18b2f0812dfda5f2a3eb", 12280495, 133723977438n],
  ["Requested the name", "0xd56bc56733d24c8c869bb7191b4bb26a6475d0e08315b2078e0fcebb95b61320", 12280496, 132448490532n],
  ["Registered tabby.eth", "0x4c796d5f26bed756cc83335e42241658c7c3d1fbb1089d777f2f1985dc9dd36c", 12280502, 676625223285n],
  ["Saved the seller’s details", hashes.records, 12280503, 514296163473n,
    {milestone: ['ENS', 'Tabby could now find the billing link and wallet through tabby.eth.']}],
  ["Paid the caption bill", hashes.paid, 12280551, 1522133106528n,
    {milestone: ['Bloxchain', 'The owner signed. The seller received 25 test USDC.'], paid: 25000000n}]
];

export function renderDashboard(): string {
  const blocked = receipts.filter(([, , , , details]) => details?.blocked).length;
  const paid = receipts.reduce((sum, [, , , , details]) => sum + (details?.paid ?? 0n), 0n);
  const fees = formatEther(receipts.reduce((sum, [, , , fee]) => sum + fee, 0n));
  const milestones = receipts.map(([action, hash, , , details]) => {
    if (!details?.milestone) return '';
    const [partner, note] = details.milestone;
    return `<li class="event${details.blocked ? ' blocked' : ''}">
      <span class="event-partner"><img src="/marks/${partner.toLowerCase()}.svg" alt="">${partner}</span>
      <div><h4>${action}</h4><p>${note}</p></div>
      <a href="${explorer(hash)}" aria-label="View receipt on Etherscan: ${action}">View receipt ↗</a>
    </li>`;
  }).join('');
  const archive = [...receipts].reverse().map(([action, hash, block, , details]) =>
    `<li><a href="${explorer(hash)}"><strong>${action}</strong>
      <span>Block ${block.toLocaleString('en-US')} · ${details?.blocked ? 'Blocked' : 'Confirmed'} ↗</span></a></li>`
  ).join('');
  return `<dl class="stats">
    <div><dt>Recorded transactions</dt><dd>${receipts.length}</dd></div>
    <div><dt>Results</dt><dd class="results"><span>${receipts.length - blocked} <small>confirmed</small></span>
      <span class="blocked-count">${blocked} <small>blocked</small></span></dd></div>
    <div><dt>Total paid</dt><dd>${formatUnits(paid, 6)} <small>test USDC</small></dd></div>
    <div><dt>Network fees</dt><dd>≈${Number(fees).toFixed(6)} <small>test ETH</small></dd></div>
  </dl>
  <details class="dashboard-details"><summary>Details</summary>
    <p>Payments count money sent from the wallet in test USDC.</p>
    <p>Network fees totaled ${fees} test ETH, including the blocked payment.</p>
    <a href="https://sepolia.etherscan.io/address/0x3C4a96563C916C35eE2EA483e693749AE573Ce45">View the demo wallet ↗</a>
  </details>
  <h3 class="events-title">The demo, in order</h3>
  <ol class="events">${milestones}</ol>
  <details class="receipt-archive"><summary>
    <span class="when-closed">Show all ${receipts.length} transactions</span>
    <span class="when-open">Hide all ${receipts.length} transactions</span>
  </summary><ol aria-label="Receipts, newest first">${archive}</ol></details>`;
}
