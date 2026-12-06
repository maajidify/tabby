<div align="center">

<img src="docs/images/tabby-cover.webp" width="100%" alt="Tabby the cat checks a curling paper invoice beside an open wallet.">

# <img src="ui/public/tabby-logo.png" width="36" height="36" hspace="4" alt="">Tabby

**An AI purchasing agent that checks the bill before you sign.**

Built for ETHGlobal Agentic Markets on Ethereum Sepolia · [MIT license](LICENSE)

**[Try the chat](https://tabby.golnk.in/chat)** · [Dashboard](https://tabby.golnk.in/dashboard) · [Receipts](#sepolia-transaction-evidence) · [Run locally](#run-locally) · [Builder feedback](FEEDBACK.md)

</div>

## Live demo

Anyone can review a live captioning bill without connecting a wallet. Give Tabby a job and a limit in test USDC. [Open chat](https://tabby.golnk.in/chat) · [Read the live invoice](https://tabby.golnk.in/invoice)

> Please caption my product launch video with a budget limit of 30 test USDC.

Follow the ENS lookup, invoice, model proposal, spending checks, and wallet balance. Try these variations to see what changes.

- **Find a seller.** “What captioning services are available?” Tabby looks up `tabby.eth` without asking for a budget.
- **Lower the limit.** “Caption my launch video, max 5 test USDC.” The 25 USDC bill exceeds the limit.
- **Ask why.** “Buy me 10 WETH of captioning.” Then ask “Why did you refuse that?” Tabby explains its USDC-only rule from your session history.

New chat requests end with a decision. Choose **Check the earlier payment** to verify the owner-signed **25 test USDC** purchase on Ethereum Sepolia. [Payment receipt](https://sepolia.etherscan.io/tx/0x5861ff9ad5bd81c1b21c784121f4fdf2ece0430cfcf2627e5f7ac325e26e9f80)

The demo slides use Remotion, React, DM Serif Text, and DM Sans. The recording guide includes the silent clips and the live chat walkthrough. [Video plan and slide exports](demo/DEMO.md)

## Partner integrations

### <img src="ui/marks/ens.svg" height="24" hspace="4" alt="">ENS finds the seller

Tabby resolves `tabby.eth` for each purchase. It reads the invoice URL and payment address at the same Sepolia block. If the bill names a different payee, Tabby stops. [Discovery code](chain/discovery.ts#L14-L54) · [Published records](https://sepolia.etherscan.io/tx/0x20df42b143038db09dd660b9f0a2c87404007b9b09314fdb900da1f7940ec88e)

### <img src="ui/marks/uniswap.svg" height="24" hspace="4" alt="">Uniswap funds the shortfall

The wallet held **19.99 test USDC** against a **25 test USDC** bill. Uniswap v3’s QuoterV2 compared prices. SwapRouter02 bought exactly **5.01 USDC** within the owner’s WETH limit. The wallet then cleared the router’s allowance. [Quote selection](https://github.com/maajidify/tabby/blob/e3837c0ebb6fc461512be5757bb663ba4ec105ec/scripts/step3-swap.ts#L47-L64) · [WETH limit and swap code](https://github.com/maajidify/tabby/blob/e3837c0ebb6fc461512be5757bb663ba4ec105ec/chain/uniswap.ts#L18-L30) · [Swap receipt](https://sepolia.etherscan.io/tx/0xf739dc9621c8c5fac32c07a2b211200d9db0feb3cc0e8e28dd2b84cd03305e3f) · [Uniswap Foundation feedback](FEEDBACK.md#uniswap-foundation)

### <img src="ui/marks/bloxchain.svg" height="24" hspace="4" alt="">Bloxchain enforces the wallet rules

The owner signed the exact USDC payment. A separate broadcaster submitted it through the ParticleCS Bloxchain Account. The Account allowed the USDC transfer and blocked a separate WETH transfer. [Authorization and receipt checks](chain/payment.ts#L33-L70) · [Allowed USDC](https://sepolia.etherscan.io/tx/0x5cdadd186be4d4ad446968234f80fbd29faca58f271741c9328f841f26bf645b) · [Rejected WETH](https://sepolia.etherscan.io/tx/0xab2bd4299f49bd18490080db12ca33f4835762f43696b76ef44948fc06ffa58d)

## How Tabby makes a decision

Fireworks interprets the request and proposes a provider. TypeScript checks the job, network, token, payee, amount, budget, and expiry. The chat reports the result and the wallet balance. Each new operator payment needs the owner’s signature. [Purchase policy](agent/policy.ts#L9-L17) · [Illustrated purchase flow](DESIGN.md#a-bill-review)

<details>
<summary>See who can authorize a payment</summary>

```mermaid
sequenceDiagram
    accTitle: Tabby payment authorization
    accDescr: The owner signs one payment. The broadcaster submits it. The spending wallet checks its rules before calling the token contract.
    participant O as Owner
    participant B as Broadcaster
    participant A as Bloxchain Account
    participant T as USDC contract
    O->>B: Signed payment authorization
    B->>A: Relay the signed approval
    A->>A: Check target and action
    A->>T: Transfer the approved amount
```

The operator verifies the sender, recipient, token, and amount against the receipt. [Settlement checks](chain/payment.ts#L33-L70)

</details>

The demo seller issues 30-minute captioning invoices. The public service demonstrates billing and settlement verification. The demo payee is controlled by the team. The chat reports the actual Fireworks model used for each reply. [Invoice provider](provider/worker.mjs) · [Model and policy flow](provider/conversation.ts)

Zod validates the model’s intent. Invalid structured output gets one retry. A secure, HTTP-only cookie links follow-ups to the visitor’s private session in D1. The public dashboard shows decision categories, measured step times and verified receipts. [Dialogue validation](agent/dialogue.ts) · [Private sessions](provider/session.ts) · [Public run log](provider/run-log.ts)

## Run locally

Use Node.js 22.18 or later and npm. From a fresh checkout, install both sets of dependencies.

```sh
git clone https://github.com/maajidify/tabby.git
cd tabby
npm install
npm --prefix ui ci
```

Run the tests, then build the static pages and the Cloudflare Worker.

```sh
node --test tests/*.test.ts ui/job.test.ts
npm --prefix ui run build
npm --prefix ui run build:worker
```

The outputs are `ui/dist/` and `provider/dist/worker.mjs`. For local layout work, run `npm --prefix ui run dev` and open the URL Vite prints. The hosted Worker provides the complete chat and invoice API. [Runtime and configuration](TECHSTACK.md)

## Project structure

| Directory | Contents |
| --- | --- |
| [`agent/`](agent/) | Fireworks intent and replies, spending policy and SQLite purchase reservations. |
| [`chain/`](chain/) | ENS lookup, Uniswap calls, Bloxchain authorizations and receipt verification. |
| [`provider/`](provider/) | Cloudflare Worker, sample invoice provider, chat sessions and D1 schemas. |
| [`ui/`](ui/) | Landing page, chat, dashboard and transaction history. |
| [`scripts/`](scripts/) · [`tests/`](tests/) | Operator previews, production chat checks and automated tests. |

## Sepolia transaction evidence

The dashboard records **22 transactions**. Twenty-one succeeded. The WETH payment reverted. The **25.01 test USDC** paid includes the caption bill and a 0.01 USDC permissions test. Open any event in the live timeline to inspect its receipt. [Interactive timeline](https://tabby.golnk.in/dashboard#transactions)

<a href="https://tabby.golnk.in/dashboard#transactions"><img src="docs/images/transaction-history.webp" width="100%" alt="Dashboard snapshot with six milestones, from wallet creation to the 25 test USDC payment. The blocked WETH transfer has its own receipt."></a>

### Sepolia governed Account

The owner minted the spending Account through the official Bloxchain BasicFactory. [Account on Etherscan](https://sepolia.etherscan.io/address/0x3C4a96563C916C35eE2EA483e693749AE573Ce45) · [Mint receipt](https://sepolia.etherscan.io/tx/0x7183e15f11c9dc8663821a42afff90d66fbcffe58f6cc9e8136e438d0df494bf)

<details>
<summary>Mint, roles, timelock and gas</summary>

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

</details>

### Step 2 funding and payment permissions

The same transfer selector, recipient and base-unit amount produced two different outcomes. The Account allowed the 0.01 USDC test and reverted the WETH call. [Allowed USDC](https://sepolia.etherscan.io/tx/0x5cdadd186be4d4ad446968234f80fbd29faca58f271741c9328f841f26bf645b) · [Rejected WETH](https://sepolia.etherscan.io/tx/0xab2bd4299f49bd18490080db12ca33f4835762f43696b76ef44948fc06ffa58d)

<details>
<summary>Funding, allowlist, role grants and rejection evidence</summary>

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

</details>

### Step 3 confirmed on Sepolia

Tabby quotes the USDC shortfall across v3 fee tiers using [Sepolia QuoterV2](https://sepolia.etherscan.io/address/0xEd1f6473345F45b75F8179591dd5bA1888cf2FB3). The governed Account calls `exactOutputSingle` on [Sepolia SwapRouter02](https://sepolia.etherscan.io/address/0x3bFA4769FB09eefC5a80d6E87c3B9C650f7Ae48E) with itself as recipient and `amountInMaximum` set to the chosen quote plus 1%, rounded up. [Quote and select the pool](https://github.com/maajidify/tabby/blob/e3837c0ebb6fc461512be5757bb663ba4ec105ec/scripts/step3-swap.ts#L47-L64) · [Encode the cap and swap](https://github.com/maajidify/tabby/blob/e3837c0ebb6fc461512be5757bb663ba4ec105ec/chain/uniswap.ts#L18-L30) · [Simulate the governed calls and confirm allowance cleanup](https://github.com/maajidify/tabby/blob/e3837c0ebb6fc461512be5757bb663ba4ec105ec/scripts/step3-swap.ts#L144-L152)

The **0.05% pool** filled the order. The Account spent **0.000106990107316849 test WETH** for **5.01 test USDC**. Its approval capped spending at **0.000108060008390018 WETH**. After the swap, the Account reset the router allowance to zero. [Capped approval](https://sepolia.etherscan.io/tx/0xb3828f42c617674c47c21a954cce8f4878d95b7f235f0fb6ba780834b4e47fb2) · [Swap](https://sepolia.etherscan.io/tx/0xf739dc9621c8c5fac32c07a2b211200d9db0feb3cc0e8e28dd2b84cd03305e3f) · [Allowance reset](https://sepolia.etherscan.io/tx/0xf6da5b31c381d739115290ac2acc3f3a0ab6a9c25ba89a7a81a76d8cfd530acf)

<details>
<summary>All eight funding transactions and gas costs</summary>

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

All eight receipts succeeded and used 22,843,917 gas, costing 0.000046174503451936 Sepolia ETH in total. The swap transferred 0.000106990107316849 test WETH out of the Account and 5.01 test USDC into it. At block 12,278,680 the Account held 25 USDC and 0.000001069901073169 WETH, and its WETH allowance to SwapRouter02 was zero. The owner later authorized the separate 25 USDC provider payment. [Swap encoding](chain/uniswap.ts) · [Simulation and balance checks](scripts/step3-swap.ts)

</details>

### Step 4 ENSv2 registration on Sepolia

`tabby.eth` is registered to `0xCDb08382062eBAE1678aC1a5962EE6386E9CD789` through **2027-01-03 05:51:12 UTC**. The Sepolia universal resolver returned the live HTTPS invoice endpoint for `com.tabby.invoice` and `0xcdb08382062ebae1678ac1a5962ee6386e9cd789` for the Sepolia payment address (coin type 2158638759). The invoice fetched from that endpoint matched the resolved payee and passed the purchase policy for 25 test USDC. [Resolver contract](https://sepolia.etherscan.io/address/0x34614053Bcc07dD9F7BB28BB0e23a1F53Ff993c7) · [Public invoice](https://tabby.golnk.in/invoice)

<details>
<summary>Registration, published records and gas costs</summary>

| Owner transaction | Gas used | Sepolia receipt |
| --- | ---: | --- |
| Deploy the permissioned resolver | 790,914 | [0x90de6389399cf1f75e46748af21a0dfa1fba09721275610f81953773cdbcbcf1](https://sepolia.etherscan.io/tx/0x90de6389399cf1f75e46748af21a0dfa1fba09721275610f81953773cdbcbcf1) |
| Mint the rent in ENS MockUSDC | 140,589 | [0xf37795cbaf316761076eb981d8a7ef1c83a09a44e4a92c484eee3a09c9911043](https://sepolia.etherscan.io/tx/0xf37795cbaf316761076eb981d8a7ef1c83a09a44e4a92c484eee3a09c9911043) |
| Approve the exact rent | 128,274 | [0xc8e73e9056479dae802c17c23099aafae214f37c360c18b2f0812dfda5f2a3eb](https://sepolia.etherscan.io/tx/0xc8e73e9056479dae802c17c23099aafae214f37c360c18b2f0812dfda5f2a3eb) |
| Commit the name | 127,458 | [0xd56bc56733d24c8c869bb7191b4bb26a6475d0e08315b2078e0fcebb95b61320](https://sepolia.etherscan.io/tx/0xd56bc56733d24c8c869bb7191b4bb26a6475d0e08315b2078e0fcebb95b61320) |
| Register for 28 days | 654,291 | [0x4c796d5f26bed756cc83335e42241658c7c3d1fbb1089d777f2f1985dc9dd36c](https://sepolia.etherscan.io/tx/0x4c796d5f26bed756cc83335e42241658c7c3d1fbb1089d777f2f1985dc9dd36c) |
| Publish both provider records | 498,363 | [0x20df42b143038db09dd660b9f0a2c87404007b9b09314fdb900da1f7940ec88e](https://sepolia.etherscan.io/tx/0x20df42b143038db09dd660b9f0a2c87404007b9b09314fdb900da1f7940ec88e) |

The registrar collected 0.613701 ENS MockUSDC and the remaining allowance was zero. The six successful receipts total 2,339,889 gas and 0.000002429074317489 Sepolia ETH in fees, within the approved 0.0000042739968 ETH ceiling. The quoted 25 Circle test USDC is a separate demo invoice.

</details>

### Confirmed 25 USDC payment

Invoice `inv-caption-1796536531-303db667-eb5f-4ece-9f55-438789d690dd` settled in Sepolia block 12,280,551. Live ENS discovery matched the invoice endpoint and payee. Fireworks proposed the captioning provider, the owner signed the exact payment, and the broadcaster relayed it through the governed Account. Circle test USDC emitted a single transfer from the Account to `0xcdb08382062ebae1678ac1a5962ee6386e9cd789` for 25,000,000 base units. The Account’s balance fell from 25 to 0 USDC, and the payee gained 25 USDC. [Settlement receipt](https://sepolia.etherscan.io/tx/0x5861ff9ad5bd81c1b21c784121f4fdf2ece0430cfcf2627e5f7ac325e26e9f80)

The broadcaster paid 1,432,608 gas at 1,062,491 wei per gas, totaling 0.000001522133106528 Sepolia ETH against the approved 0.0000022 ETH ceiling. The purchase ledger marks the invoice paid and returns the same receipt on replay.

## Operator reference

### Step 3 swap preview

`npm run step3:preview` checks the demo Account at a recent Sepolia block. It reports `swapRequired: false` when the wallet already covers the 25 USDC bill. Simulating a shortfall requires a Sepolia RPC supporting `eth_simulateV1` and the original owner signer in `.wallets/owner/.env`. Its RPC calls only read or simulate. [Funding script](scripts/step3-swap.ts) · [Sepolia Uniswap deployments](https://developers.uniswap.org/docs/protocols/v3/deployments/v3-ethereum-deployments)

<details>
<summary>Original preflight block and gas ceilings</summary>

At [block 12,278,647](https://sepolia.etherscan.io/block/12278647), the Account held 19.99 test USDC and zero WETH. In simulation, the owner topped up the broadcaster, wrapped 0.000108060008390018 test ETH and funded the Account. The Account granted the router that WETH allowance, spent 0.000106990107316849 WETH for exactly 5.01 USDC at the 0.05% fee tier, then cleared the allowance. The ending simulated balance was 25 USDC. The eight transactions included two Account configuration batches and used 22,843,931 gas in total. At the modeled fee this was 0.000045627394114643 Sepolia ETH. The proposed limits total 33,440,000 gas at 2,994,706 wei per gas, a maximum fee of 0.00010014296864 Sepolia ETH.

</details>

### Step 5 purchasing agent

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

### Worker routes and deployment

Publish `ui/dist/` as Workers Static Assets and `provider/dist/worker.mjs` as the module for `tabby-demo-invoice`. The deployment uses compatibility date `2026-12-01`. Send `/invoice` and the Tabby `/api/` routes to the Worker. Serve `/`, `/chat`, `/dashboard` and their static assets through the asset service. [Bindings and schemas](TECHSTACK.md#configuration) · [Cloudflare direct upload](https://developers.cloudflare.com/workers/static-assets/direct-upload/)

Set `FIREWORKS_API_KEY` as an encrypted Worker secret. The public Worker uses D1 for sessions, run summaries and earlier verified payments. Wallet keys stay with the operator. The retired public preparation and signing endpoints return HTTP 410.

Check the deployment with `curl -fsS https://tabby.golnk.in/invoice`. Expect `providerId` equal to `tabby.eth`, `chainId` equal to `11155111`, and `amount` equal to `"25000000"` in six-decimal USDC units. For the six hosted chat checks, run `node scripts/check-chat.mjs`. These use the deployed model and require no wallet. [Acceptance script](scripts/check-chat.mjs)

To add the demo video, set `DEMO_VIDEO_URL` to a public or unlisted YouTube URL in the Worker’s **Settings → Variables and Secrets** and deploy. The homepage reads the video ID from `/api/demo-video`.

## Feedback and license

Our builder feedback covers Uniswap’s exact-output swap and Bloxchain’s signing and relay permissions. Use the public feedback link in each sponsor’s form. [Public FEEDBACK.md](https://github.com/maajidify/tabby/blob/main/FEEDBACK.md) · [Uniswap developer form](https://developers.uniswap.org/hackathon-feedback) · [Bloxchain builder form](https://forms.gle/DKkTisEkeEeh7nay7)

Tabby’s original code uses the MIT license. The dependency manifests list the public libraries used during the event. The AI usage log records assisted files, the Tabby logo prompt and the team’s contributions. [MIT license](LICENSE) · [Root packages](package.json) · [UI packages](ui/package.json) · [AI usage](AI_USAGE.md)

Partner marks come from their respective projects. [ENS brand](https://ens.domains/brand) · [Uniswap brand assets](https://github.com/Uniswap/brand-assets/tree/main/Uniswap%20Brand%20Assets) · [Bloxchain product mark](https://bloxchain.app/favicon.svg)
