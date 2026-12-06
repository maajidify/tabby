# Tabby builder feedback

Tabby paid a 25 test USDC captioning invoice through a governed Account on Ethereum Sepolia. The owner approved a capped WETH swap to fund the shortfall and signed the exact USDC transfer to settle the invoice. [Recorded purchase](README.md#confirmed-25-usdc-payment)

## Uniswap Foundation

Exact-output swaps fit invoices well. The Account held 19.99 USDC, so Tabby requested exactly 5.01 more. QuoterV2 let us compare four fee tiers for the same output amount. The 0.05% pool filled the order for 0.000106990107316849 test WETH. Tabby then cleared the unused router allowance. [Integration code and receipts](README.md#step-3-confirmed-on-sepolia)

A worked example alongside the deployment table could quote a WETH/USDC pair at a named block, compare the available tiers, and show the units of both `amountOut` and `amountInMaximum`. Our invoice uses six-decimal USDC and the cap uses eighteen-decimal WETH. Checking both token transfers in the receipt let us verify the actual input and output. [Sepolia deployments](https://developers.uniswap.org/docs/protocols/v3/deployments/v3-ethereum-deployments)

## ParticleCS Bloxchain

Separate owner and broadcaster roles let the owner authorize an exact transfer while the broadcaster paid gas. We exercised the same transfer selector against two token contracts. The USDC payment succeeded and the WETH payment reverted. For the captioning invoice, the application also checked the recipient against ENS and compared the amount with the job budget. [Allowed and rejected transactions](README.md#step-2-funding-and-payment-permissions)

A worked example showing the target allowlist, signer and relay permissions, typed-data nonce and deadline, and the resulting ERC-20 event together would make this path easier to reproduce. In particular, showing which transfer arguments the application must validate would help builders describe their onchain guarantees precisely.
