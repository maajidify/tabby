# Tabby

Tabby is an ETHGlobal Agentic Markets project for Ethereum Sepolia. The Step 3 demo funds a 25 test USDC captioning invoice. The purchasing agent checks the owner’s payment budget separately at settlement. ENS identifies the provider, Uniswap supplies the invoice-token shortfall, and a ParticleCS Bloxchain governed Account controls execution.

[Project](https://tabby.golnk.in/) · [Chat](https://tabby.golnk.in/chat) · [Dashboard](https://tabby.golnk.in/dashboard) · [Builder feedback](FEEDBACK.md)

## Sepolia governed Account

Step 1 is complete. The owner called the official Bloxchain BasicFactory once to create Tabby’s Account. Step 2 payment permissions and transaction evidence are recorded below. [Purchase specification](SPEC.md)

| Mint evidence | Verified value |
| --- | --- |
| Governed Account | [0x3C4a96563C916C35eE2EA483e693749AE573Ce45](https://sepolia.etherscan.io/address/0x3C4a96563C916C35eE2EA483e693749AE573Ce45) |
| Mint transaction | [0x7183e15f11c9dc8663821a42afff90d66fbcffe58f6cc9e8136e438d0df494bf](https://sepolia.etherscan.io/tx/0x7183e15f11c9dc8663821a42afff90d66fbcffe58f6cc9e8136e438d0df494bf) |
| Confirmation | [Sepolia block 12,278,500](https://sepolia.etherscan.io/block/12278500), successful receipt |
| Factory | [0xd0B7fb73518a6F02A06213c909EcB9F410C48Da8](https://sepolia.etherscan.io/address/0xd0B7fb73518a6F02A06213c909EcB9F410C48Da8) |
| Owner | `0xCDb08382062eBAE1678aC1a5962EE6386E9CD789` |
| Sole broadcaster | `0x04Eb2f9A9CDdb66Ca0C2767609B6f7D84757301f` |
| Recovery | `0xa542BD950f96dE9d580B9Ce0C931B8F0F8A4EbC2` |
| Direct approval timelock | 86,400 seconds (one day) |
| Mint cost | 76,738,279 gas at 1,001,534 wei per gas, totaling **0.000076855995519986 Sepolia ETH** |

To verify the deployment, inspect the factory’s `BloxCloned` event in the receipt. Its clone address matches the Account above. At the mint block, the factory’s `isClone(account)` returned true. Reading `owner()`, `getBroadcasters()`, `getRecovery()`, and `getTimeLockPeriodSec()` on the clone returned the values in the table.

The mint used the Sepolia catalog from `@bloxchain/contracts@2.0.0`, the ABI and `basicFactorySendGasLimit` from `@bloxchain/sdk@2.0.2`, and `viem@2.58.10` for encoding, signing and decoding. The gas helper returned a 100,000,000 gas limit. [Bloxchain integration guide](https://github.com/PracticalParticle/Bloxchain-Protocol/blob/main/docs/getting-started.md) · [Phase 0 setup evidence](IMPLEMENTATION.md)

## Step 2 funding and payment permissions

| Confirmed on Sepolia | Evidence |
| --- | --- |
| The governed Account received 20 test USDC (20,000,000 base units). | [USDC deposit](https://sepolia.etherscan.io/tx/0x0045a7087700630c32bc5f230811347ef040633aedcbf6fc46f5b1ac26134cc7) |
| The owner sent 0.000020 test ETH to the broadcaster for relay fees. The owner paid 0.000000218985426 ETH in gas. | [Broadcaster funding](https://sepolia.etherscan.io/tx/0xca5de37b78d7ab1ad7091ee694c7bebfafe1b41110ea2687c1cbdcb4bb3ccd76) |
| The broadcaster submitted the owner-signed USDC allowlist change. The transaction used 2,399,117 gas and cost 0.000002931581825214 Sepolia ETH. | [Allowlist transaction](https://sepolia.etherscan.io/tx/0xdca23a5e8d7226e62c63fff7a67d39605ad71138ece83798b10b2f8790ad7ada) |
| The owner signed the two role grants and the broadcaster submitted them. At block 12,278,609, the owner role had transfer action bitmap 8 (sign), and the broadcaster role had bitmap 64 (relay). | [Role grants](https://sepolia.etherscan.io/tx/0xc71918bf6526c6fe615f68af4e2a80467f70b073b28a16a6391c184e16605526) |
| The Account paid the owner’s demo address 0.01 test USDC. The USDC contract emitted a `Transfer` of 10,000 base units, and both balance changes matched. The Account held 19.99 test USDC after payment. | [Allowed USDC payment](https://sepolia.etherscan.io/tx/0x5cdadd186be4d4ad446968234f80fbd29faca58f271741c9328f841f26bf645b) |
| The Account rejected a transfer with the same recipient and base-unit amount targeting Sepolia WETH. The receipt has status 0 and no logs. Both WETH balances stayed unchanged. | [Rejected WETH payment](https://sepolia.etherscan.io/tx/0xab2bd4299f49bd18490080db12ca33f4835762f43696b76ef44948fc06ffa58d) |

At block 12,278,582, `getFunctionWhitelistTargets(0xa9059cbb)` on the Account returned only [Circle’s Sepolia USDC](https://sepolia.etherscan.io/address/0x1c7d4b196cb0c7b01d743fbc6116a902379c7238). This rule restricts the token contract. The recipient and amount are encoded separately in the transfer.

To verify the rejection reason, replay the mined WETH transaction with `eth_call` using its sender, target and calldata at the preceding block (12,278,612). The Account returns `TargetNotWhitelisted(0xfFf9976782d46CC05630D1f6eBAb18b2324d6B14, 0xa9059cbb)`.

The owner signed each exact payment as a Bloxchain meta-transaction. The broadcaster paid gas to relay it. With these grants, the owner can pre-sign a known payment within its nonce and deadline constraints. A newly quoted payment still needs an owner signature. The five Step 2 transactions, including broadcaster funding and the rejected call, cost **0.000011672883651214 Sepolia ETH** in gas.

## Step 3 swap preview

From the repo root with Node 22.18+ and the local owner and RPC configuration, run `npm install` and `npm run step3:preview`. The script uses viem, Bloxchain's ABI and EIP-712 helpers, and Uniswap's Sepolia QuoterV2 and SwapRouter02. Its RPC methods only read or simulate. The simulation uses a recent historical block and owner signatures whose deadlines have already passed on live Sepolia. [Uniswap Sepolia deployments](https://developers.uniswap.org/docs/protocols/v3/deployments/v3-ethereum-deployments)

At [block 12,278,647](https://sepolia.etherscan.io/block/12278647), the Account held 19.99 test USDC and zero WETH. In simulation, the owner topped up the broadcaster, wrapped 0.000108060008390018 test ETH and funded the Account. The Account granted the router that WETH allowance, spent 0.000106990107316849 WETH for exactly 5.01 USDC at the 0.05% fee tier, then cleared the allowance. The ending simulated balance was 25 USDC. The eight transactions included two Account configuration batches and used 22,843,931 gas in total. At the modeled fee this was 0.000045627394114643 Sepolia ETH. The proposed limits total 33,440,000 gas at 2,994,706 wei per gas, a maximum fee of 0.00010014296864 Sepolia ETH.

## Step 3 confirmed on Sepolia

Tabby quotes the USDC shortfall across v3 fee tiers using [Sepolia QuoterV2](https://sepolia.etherscan.io/address/0xEd1f6473345F45b75F8179591dd5bA1888cf2FB3). The governed Account calls `exactOutputSingle` on [Sepolia SwapRouter02](https://sepolia.etherscan.io/address/0x3bFA4769FB09eefC5a80d6E87c3B9C650f7Ae48E) with itself as recipient and `amountInMaximum` set to the chosen quote plus 1%, rounded up. [Quote and select the pool](https://github.com/maajidify/tabby/blob/e3837c0ebb6fc461512be5757bb663ba4ec105ec/scripts/step3-swap.ts#L47-L64) · [Encode the cap and swap](https://github.com/maajidify/tabby/blob/e3837c0ebb6fc461512be5757bb663ba4ec105ec/chain/uniswap.ts#L18-L30) · [Simulate the governed calls and confirm allowance cleanup](https://github.com/maajidify/tabby/blob/e3837c0ebb6fc461512be5757bb663ba4ec105ec/scripts/step3-swap.ts#L144-L152)

| Action | Receipt | Gas used |
| --- | --- | ---: |
| Fund broadcaster | [Block 12,278,668](https://sepolia.etherscan.io/tx/0xd0a54eecfd9580463f2a9f2c3b66c04c842f83622b2f8330069cbfb296db2dc8) | 21,000 |
| Wrap owner ETH | [Block 12,278,669](https://sepolia.etherscan.io/tx/0x11a3ee5bfe0760a8694dba3ab32222e245ff5bbe0fbc4548e2dcab1d2b27c84c) | 133,058 |
| Fund Account with WETH | [Block 12,278,670](https://sepolia.etherscan.io/tx/0x4387bf74d75b90cc0fafceaa25fcaf7c595b9648f9bcb28ef69a6772f7a18e9c) | 129,198 |
| Configure swap and approval targets | [Block 12,278,672](https://sepolia.etherscan.io/tx/0xffa61da7bed8ee7df81dc3949032631f2c14dcb780255f320a8e4e65d5d6903b) | 9,244,896 |
| Grant signer and broadcaster permissions | [Block 12,278,674](https://sepolia.etherscan.io/tx/0x625e78afd89d09bb00809a72c1e3e383f535e5e459c17d3aafdc96bd0ad3b2dc) | 8,494,419 |
| Approve capped WETH | [Block 12,278,677](https://sepolia.etherscan.io/tx/0xb3828f42c617674c47c21a954cce8f4878d95b7f235f0fb6ba780834b4e47fb2) | 1,518,349 |
| Swap WETH for exactly 5.01 USDC | [Block 12,278,678](https://sepolia.etherscan.io/tx/0xf739dc9621c8c5fac32c07a2b211200d9db0feb3cc0e8e28dd2b84cd03305e3f) | 2,002,248 |
| Clear router allowance | [Block 12,278,680](https://sepolia.etherscan.io/tx/0xf6da5b31c381d739115290ac2acc3f3a0ab6a9c25ba89a7a81a76d8cfd530acf) | 1,300,749 |

All eight receipts succeeded and used 22,843,917 gas, costing 0.000046174503451936 Sepolia ETH in total. The swap transferred 0.000106990107316849 test WETH out of the Account and 5.01 test USDC into it. At block 12,278,680 the Account held 25 USDC and 0.000001069901073169 WETH, and its WETH allowance to SwapRouter02 was zero. The owner-authorized provider payment remains a separate Step 5 action. [Swap encoding](chain/uniswap.ts) · [Simulation and balance checks](scripts/step3-swap.ts)

## Step 4 ENSv2 registration on Sepolia

`tabby.eth` is registered to `0xCDb08382062eBAE1678aC1a5962EE6386E9CD789` through **2027-01-03 05:51:12 UTC**. The Sepolia universal resolver returned the live HTTPS invoice endpoint for `com.tabby.invoice` and `0xcdb08382062ebae1678ac1a5962ee6386e9cd789` for the Sepolia payment address (coin type 2158638759). The invoice fetched from that endpoint matched the resolved payee and passed the purchase policy for 25 test USDC. [Resolver contract](https://sepolia.etherscan.io/address/0x34614053Bcc07dD9F7BB28BB0e23a1F53Ff993c7) · [Public invoice](https://tabby.golnk.in/invoice)

| Owner transaction | Gas used | Sepolia receipt |
| --- | ---: | --- |
| Deploy the permissioned resolver | 790,914 | [0x90de6389399cf1f75e46748af21a0dfa1fba09721275610f81953773cdbcbcf1](https://sepolia.etherscan.io/tx/0x90de6389399cf1f75e46748af21a0dfa1fba09721275610f81953773cdbcbcf1) |
| Mint the rent in ENS MockUSDC | 140,589 | [0xf37795cbaf316761076eb981d8a7ef1c83a09a44e4a92c484eee3a09c9911043](https://sepolia.etherscan.io/tx/0xf37795cbaf316761076eb981d8a7ef1c83a09a44e4a92c484eee3a09c9911043) |
| Approve the exact rent | 128,274 | [0xc8e73e9056479dae802c17c23099aafae214f37c360c18b2f0812dfda5f2a3eb](https://sepolia.etherscan.io/tx/0xc8e73e9056479dae802c17c23099aafae214f37c360c18b2f0812dfda5f2a3eb) |
| Commit the name | 127,458 | [0xd56bc56733d24c8c869bb7191b4bb26a6475d0e08315b2078e0fcebb95b61320](https://sepolia.etherscan.io/tx/0xd56bc56733d24c8c869bb7191b4bb26a6475d0e08315b2078e0fcebb95b61320) |
| Register for 28 days | 654,291 | [0x4c796d5f26bed756cc83335e42241658c7c3d1fbb1089d777f2f1985dc9dd36c](https://sepolia.etherscan.io/tx/0x4c796d5f26bed756cc83335e42241658c7c3d1fbb1089d777f2f1985dc9dd36c) |
| Publish both provider records | 498,363 | [0x20df42b143038db09dd660b9f0a2c87404007b9b09314fdb900da1f7940ec88e](https://sepolia.etherscan.io/tx/0x20df42b143038db09dd660b9f0a2c87404007b9b09314fdb900da1f7940ec88e) |

The registrar collected 0.613701 ENS MockUSDC and the remaining allowance was zero. The six successful receipts total 2,339,889 gas and 0.000002429074317489 Sepolia ETH in fees, within the approved 0.0000042739968 ETH ceiling. The quoted 25 Circle test USDC is a separate demo invoice.

## Step 5 purchasing agent

The owner supplies the task, budget and provider ENS name. The CLI resolves the invoice endpoint and Sepolia payment address at the same block, fetches the invoice over HTTPS and checks the payee before calling Fireworks. The TypeScript policy checks the job, provider, chain, token, amount, budget and expiry. [Discovery](chain/discovery.ts) · [Purchase policy](agent/purchase.ts)

With Node 22.18+ and dependencies installed, set `RPC_URL` to a Sepolia RPC. Save this as `job.json` and preview a 25 test USDC captioning job.

```json
{"task":"Caption a 30-second product demo in English.","budget":"25000000","provider":{"id":"tabby.eth","service":"English captions"}}
```

```sh
npm run step5 -- --job job.json --preview
```

Preview reads ENS, fetches a quote and prints the job ID, invoice ID, payment terms and expiry. Add the returned `jobId` as the top-level `id` in the job file to use that same quote on every subsequent invocation. Set `FIREWORKS_API_KEY` for the proposal and run `npm run step5 -- --job job.json`. An accepted proposal returns `awaiting_owner` and reserves the invoice. The earlier live proposal used GLM-5.3 Flash through Fireworks Nexus and cost $0.00004014. A separate 8 USDC invoice was refused against a 5 USDC budget.

For settlement, the owner signs the exact Bloxchain payment with a deadline within the invoice validity period. The broadcaster signs a Sepolia transaction calling `requestAndApproveExecution`. Supply its serialized hex with `--signed FILE` and the same job and database. The CLI rediscovers the provider, fetches the bound invoice, validates both signatures, simulates the USDC transfer and rechecks ENS immediately before broadcast. A changed payee or endpoint stops settlement. [Settlement client](chain/settle.ts)

Use `--reconcile` with the original job to check the receipt after a restart, including after quote expiry. Older database entries without stored terms require their original job and `--invoice FILE` for read-only reconciliation. Run `node --test tests/*.test.ts` for the discovery, invoice and settlement tests.

### Confirmed 25 USDC payment

Invoice `inv-caption-1796536531-303db667-eb5f-4ece-9f55-438789d690dd` settled in Sepolia block 12,280,551. Live ENS discovery matched the invoice endpoint and payee. Fireworks proposed the captioning provider, the owner signed the exact payment, and the broadcaster relayed it through the governed Account. Circle test USDC emitted a single transfer from the Account to `0xcdb08382062ebae1678ac1a5962ee6386e9cd789` for 25,000,000 base units. The Account’s balance fell from 25 to 0 USDC, and the payee gained 25 USDC. [Settlement receipt](https://sepolia.etherscan.io/tx/0x5861ff9ad5bd81c1b21c784121f4fdf2ece0430cfcf2627e5f7ac325e26e9f80)

The broadcaster paid 1,432,608 gas at 1,062,491 wei per gas, totaling 0.000001522133106528 Sepolia ETH against the approved 0.0000022 ETH ceiling. The purchase ledger marks the invoice paid and returns the same receipt on replay.

## Live demo

Open the dashboard for the current wallet balance, live ENS records, purchase receipts, decisions and measured step times. The historical demo includes 22 Sepolia transactions. Its 25.01 test USDC total includes the 0.01 permission test and the 25 USDC caption purchase. The six highlights link to their receipts. All 22 receipts together cost 0.000138673577144716 test ETH, including the reverted WETH call. [Dashboard](https://tabby.golnk.in/dashboard)

1. Ask “What captioning services are available?” Tabby returns the seller’s current ENS records. A lookup needs no budget.
2. Ask “Please caption my product launch video with a budget limit of 30 test USDC”. The chat streams the actual lookup, bill, model proposal, checks and wallet balance. A shortfall stops payment. “Again” reuses the task and limit.
3. Try “Buy me 10 WETH of captioning”, then “Why did you refuse that?” The explanation uses the recorded decision for your session. “What did you pay?” uses verified receipts. The history distinguishes the earlier public demo from your purchases.
4. A funded bill can enter owner review during the signing window. Connect the registered Sepolia owner, review the exact USDC transfer and approve it in the browser wallet. The separate broadcaster must be online to submit. Tabby verifies the transfer before displaying a paid receipt.
5. Choose **Check the earlier payment** to inspect the original 25 USDC receipt. Hover, focus or tap partner badges to open the records. [Chat](https://tabby.golnk.in/chat)

The Worker sends free text to Fireworks Nexus with high reasoning and temperature zero. Zod checks the intent. After a truncated response, the one retry leaves more room for the final JSON. The payment policy validates the token, resolved payee, exact integer amount, spending limit and expiry. A separate Fireworks call explains the checked outcome. Each answer names its serving model. The current Fireworks credential supports Nexus routing. Direct requests for Kimi K3.1 Pro returned HTTP 403. [Fireworks Nexus](https://fireworks.ai/product/nexus) · [Intent and replies](agent/dialogue.ts) · [Spending checks](agent/intent-policy.ts) · [Invoice checks](agent/policy.ts)

A secure HTTP-only cookie identifies a private chat session. D1 stores factual decisions before generating their explanations. The public dashboard stores decision categories, timings, model names and verified payment receipts. Earlier CLI payments have no step timings. [Session storage](provider/session.ts) · [Public log](provider/run-log.ts)

During the December 6 production checks, the 30 USDC request reached a real 25 USDC bill. The spending wallet held 20 test USDC. Tabby reported the 5 USDC shortfall. The six acceptance cases spent nothing. A separate check confirmed the earlier 25 USDC settlement. [Balance check block](https://sepolia.etherscan.io/block/12281846) · [Earlier payment](https://sepolia.etherscan.io/tx/0x5861ff9ad5bd81c1b21c784121f4fdf2ece0430cfcf2627e5f7ac325e26e9f80) · [Production test script](scripts/check-chat.mjs)

Badge artwork comes from the ENS brand page, the Uniswap protocol brand kit and Bloxchain’s own product mark. [ENS brand](https://ens.domains/brand) · [Uniswap brand assets](https://github.com/Uniswap/brand-assets/tree/main/Uniswap%20Brand%20Assets) · [Bloxchain product mark](https://bloxchain.app/favicon.svg)

### Worker routes and deployment

The existing `tabby-demo-invoice` Worker serves the landing page at `/`, the chat at `/chat`, the dashboard at `/dashboard` and hashed static files under `/assets/`. Its invoice handler serves [GET /invoice](https://tabby.golnk.in/invoice), with the original 30-minute quote, `GET /invoice?jobId=<returned jobId>` replay, HEAD support and JSON error responses. The application uses Workers Static Assets with automatic HTML handling and no SPA fallback. Publish only `ui/dist` as static assets. [Cloudflare routing](https://developers.cloudflare.com/workers/static-assets/routing/advanced/html-handling/)

**Add the demo video.** Open Cloudflare → Workers & Pages → **tabby-demo-invoice** → **Settings** → **Variables and Secrets**. Add a **Text** variable named `DEMO_VIDEO_URL`, paste the public or unlisted YouTube watch/share URL, and select **Deploy**. Refresh the homepage. The poster appears until a valid link is set. The page loads the video ID from `/api/demo-video`, so updating the link requires no frontend rebuild.

Build and test from the repository root with Node 22.18+:

```sh
npm install
npm --prefix ui ci
npm --prefix ui run build
npm --prefix ui run build:worker
node --test --test-isolation=none tests/*.test.ts ui/job.test.ts
```

Publish `provider/dist/worker.mjs` and `ui/dist` to `tabby-demo-invoice` with compatibility date `2026-12-01`. Route `/invoice` and all Tabby `/api/` endpoints to the Worker before static assets. Keep the encrypted `FIREWORKS_API_KEY`, optional `DEMO_VIDEO_URL`, and existing `PROPOSAL_LIMIT` binding. Its limit is five AI requests per IP per minute at each Cloudflare location. Fireworks credentials belong on the server. [Workers Direct Upload](https://developers.cloudflare.com/workers/static-assets/direct-upload/)

Bind `TABBY_RUNS` to the dashboard D1 database. Apply `provider/dashboard.sql` and `provider/sessions.sql`. Bind `PAYMENTS` to the existing Sepolia payments database with `provider/payments.sql`. The `RELAY` service binding targets `tabby-payment-preview`. Keep `PAYMENT_STOP_AT=1796562000` for the event’s 6:30 p.m. IST signing cutoff. Separate keys authorize and relay payments. On the broadcaster host, supply owner-readable files through `BROADCASTER_KEY_FILE` and `RELAY_TOKEN_FILE`. The relay Worker stores the token’s SHA-256 verifier. Preserve `RELAY_STATE_DIR` across restarts. Run `node scripts/relay.ts` with `TABBY_URL` set to the relay service’s HTTPS origin and `STOP_AT=2026-12-06T18:30:00+05:30`. [Broadcaster](scripts/relay.ts) · [Settled receipt checks](chain/payment.ts)

On the registered broadcaster host, start the existing relay with its protected files:

```sh
TABBY_URL=https://tabby-payment-preview.abdulmaajid7002.workers.dev \
BROADCASTER_KEY_FILE="$HOME/.config/tabby-relay/broadcaster.key" \
RELAY_TOKEN_FILE="$HOME/.config/tabby-relay/relay.token" \
RELAY_STATE_DIR="$HOME/.local/state/tabby-relay" \
STOP_AT=2026-12-06T18:30:00+05:30 node scripts/relay.ts
```

Production acceptance checks are read-only. A same-origin `POST /api/chat-checks` with an empty JSON object runs two cases. It corrupts two real completions to verify the retry limit. It also compares a real invoice to a smaller budget after a separate model recommends the seller. The response includes the model identifiers and policy result. The public `GET` uses a labeled malformed fixture. Run `node scripts/check-chat.mjs` to repeat the six public checks without a wallet. [Acceptance checks](provider/checks.ts)

Open the live demo, then check that `curl -fsS https://tabby.golnk.in/invoice` returns JSON with `providerId` equal to `tabby.eth`, `chainId` equal to `11155111` and `amount` equal to `"25000000"`. Browsing and chat need no wallet or API key.
