# TECHSTACK.md

## Chain
- Ethereum Sepolia (chainId 11155111). Explorer: sepolia.etherscan.io.

## Language and runtime
- TypeScript, Node 18.20.5+ for the Bloxchain packages (check UI tooling separately).
- viem for all chain calls (works with the Bloxchain SDK and ENS).

## Sponsor tools
- Bloxchain: @bloxchain/sdk and @bloxchain/contracts, latest major 2, pin the exact versions after install. Addresses only from official-deployed-addresses.json. BasicFactory on Sepolia: 0xd0b7fb73518a6f02a06213c909ecb9f410c48da8. Use the SDK helper for the Sepolia gas limit on the mint.
- Uniswap: Sepolia deployments from docs.uniswap.org, exact-output swap with a max input limit. The 3 test USDC exact-output simulation succeeded. See the block, pair and tier in IMPLEMENTATION.md; requote before signing.
- ENS: Sepolia name with text records for endpoint and payment address, resolved at runtime with viem. Sepolia ENSv2 deployment is confirmed. Provider registration and live record resolution are pending.

## App
- Agent logic: plain TypeScript functions, no heavy framework.
- Provider agent: small Express or Hono server returning quote and result.
- UI: Vite + React, deployed to a free host (Vercel or Cloudflare Pages).
- Test tokens: tiny mock ERC-20 for payments if no suitable Sepolia token exists.

## Config
- .env (gitignored): RPC_URL, OWNER_PRIVATE_KEY, BROADCASTER_PRIVATE_KEY, RECOVERY_ADDRESS, TOKEN_ADDRESS, OTHER_TOKEN_ADDRESS.
- .env.example lists variable names only. In the local checkout, the broadcaster uses .env, owner-only commands use .wallets/owner/.env, and .wallets/recovery/.env stores the recovery key. Load only the role needed for a command.

## Rule
Anything marked unverified gets checked against official docs before it's used.
