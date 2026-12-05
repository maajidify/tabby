# TECHSTACK.md

## Chain
- Ethereum Sepolia (chainId 11155111). Explorer: sepolia.etherscan.io.

## Language and runtime
- TypeScript, Node 18.20+.
- viem for all chain calls (works with the Bloxchain SDK and ENS).

## Sponsor tools
- Bloxchain: @bloxchain/sdk and @bloxchain/contracts, latest major 2, pin the exact versions after install. Addresses only from official-deployed-addresses.json. BasicFactory on Sepolia: 0xd0b7fb73518a6f02a06213c909ecb9f410c48da8. Use the SDK helper for the Sepolia gas limit on the mint.
- Uniswap: Sepolia deployments from docs.uniswap.org, exact-output swap with a max input limit. Pool liquidity on Sepolia is unverified, check first.
- ENS: Sepolia name with text records for endpoint and payment address, resolved at runtime with viem. Sepolia ENSv2 support is unverified, check first.

## App
- Agent logic: plain TypeScript functions, no heavy framework.
- Provider agent: small Express or Hono server returning quote and result.
- UI: Vite + React, deployed to a free host (Vercel or Cloudflare Pages).
- Test tokens: tiny mock ERC-20 for payments if no suitable Sepolia token exists.

## Config
- .env (gitignored): RPC_URL, OWNER_PRIVATE_KEY, BROADCASTER_PRIVATE_KEY, RECOVERY_ADDRESS, TOKEN_ADDRESS, OTHER_TOKEN_ADDRESS.
- .env.example with names only.

## Rule
Anything marked unverified gets checked against official docs before it's used.
