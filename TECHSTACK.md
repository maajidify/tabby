# Technology stack

## Runtime and libraries

| Component | Implementation |
| --- | --- |
| Runtime | TypeScript on Node.js 22.18 or later for local scripts and tests. Cloudflare Workers serves the deployed application. |
| Chain | Ethereum Sepolia, chain ID `11155111`. viem reads contracts, encodes calls and verifies receipts. |
| Agent | Plain TypeScript, Fireworks Nexus and Zod. The server requests the `auto` route with high reasoning effort and records the model that serves each response. |
| Interface | React and Vite. The landing page, chat and dashboard share one origin with the invoice provider. |
| Storage | Cloudflare D1 stores session history and public run summaries. The operator CLI keeps its purchase ledger in SQLite. |
| Tests | Node’s built-in test runner covers intent, policy, discovery, duplicate invoices, settlement and the UI job model. |

The root and UI manifests pin the project’s direct npm dependencies. The UI includes the ENS name-normalization library. [Root packages](package.json) · [UI packages](ui/package.json) · [Fireworks integration](agent/dialogue.ts)

## Partner integrations

- **Uniswap v3.** QuoterV2 quotes the exact USDC shortfall across four fee tiers. SwapRouter02 executes `exactOutputSingle` with a WETH input cap. The recorded swap and allowance cleanup are documented in the README. [Sepolia deployments](https://developers.uniswap.org/docs/protocols/v3/deployments/v3-ethereum-deployments) · [Swap evidence](README.md#step-3-confirmed-on-sepolia)
- **ParticleCS Bloxchain.** `@bloxchain/sdk@2.0.2` and `@bloxchain/contracts@2.0.0` supply the typed-data helpers, ABI and deployment catalog. The owner minted the Account with the official Sepolia BasicFactory and SDK gas helper. [Address catalog](https://github.com/PracticalParticle/Bloxchain-Protocol/blob/main/official-deployed-addresses.json) · [Account evidence](README.md#sepolia-governed-account)
- **ENSv2.** The Sepolia universal resolver reads the `com.tabby.invoice` text record and chain-specific payment address at the same block. The client verifies that the invoice names the resolved payee. [Discovery client](chain/discovery.ts) · [Registration](README.md#step-4-ensv2-registration-on-sepolia)

## Configuration

| Where | Name | Purpose |
| --- | --- | --- |
| Local CLI | `RPC_URL` | Sepolia RPC for ENS, balance and receipt reads. The historical funding simulation also needs `eth_simulateV1`. |
| Server or local CLI | `FIREWORKS_API_KEY` | Authenticates model calls. Store the production value as an encrypted Worker secret. |
| Worker | `TABBY_RUNS` | D1 database for the dashboard and private sessions. Apply `provider/dashboard.sql` and `provider/sessions.sql`. |
| Worker | `PAYMENTS` | D1 database for existing payment records. Its schema is `provider/payments.sql`. |
| Worker | `PROPOSAL_LIMIT` | Cloudflare rate-limit binding for public model requests. |
| Worker, optional | `DEMO_VIDEO_URL` | Public or unlisted YouTube URL for the homepage video. |

Copy only the variables a command needs into a gitignored `.env`. The swap simulation reads the operator’s owner key from `.wallets/owner/.env`. Keep wallet keys and signed payloads with the operator. Visitors can use the hosted chat and inspect receipts without credentials. [Environment template](.env.example) · [Worker deployment](README.md#worker-routes-and-deployment)
