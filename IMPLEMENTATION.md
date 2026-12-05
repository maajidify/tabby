# Tabby implementation plan

All times are IST on December 6, 2026. Team submission target and code freeze are 7:30 p.m. The event deadline is 10:30 p.m.

| Phase | Time | Work and checkpoint |
| --- | --- | --- |
| 0 · Setup | Until 4 a.m. | Prepare the owner, broadcaster and recovery wallets. Configure a Sepolia RPC, fund the first two wallets, verify ENSv2 support and test invoice-size swap liquidity. Record evidence below. Stop after setup and resume in the morning. |
| 1 · Core | 9 a.m.–1 p.m. | Mint the governed Account, record one permitted action and one policy rejection, and execute a capped exact-output swap. Save the mint and both policy receipts plus the swap receipt. At 1 p.m., simplify to the demonstrable flow if these steps are incomplete. |
| 2 · Agent and ENS | 1–4 p.m. | Implement the budget check, then integrate real ENS discovery. If discovery is unavailable at 4 p.m., label the configured provider as fixed and omit ENS from the submission. |
| 3 · UI and polish | 4–6 p.m. | Deploy the UI. Finish the architecture and explorer links in README, sponsor feedback in FEEDBACK.md, and the AI contribution log. |
| 4 · Submit | 6–7:30 p.m. | Record a 2–4 minute narrated demo at 720p or higher. Select finalist judging and demonstrated partners. Submit relevant feedback forms with the FEEDBACK.md link and record completion. Submit to ETHGlobal before the team cutoff. |

## Setup checklist

- Planning files include AGENTS.md, SPEC.md, TECHSTACK.md, DESIGN.md and this plan. Keep AI_USAGE.md, .env.example and .gitignore with them.
- Group related files in a small number of commits. Keep keys local.
- Confirm funding against the mint estimate and current gas prices. Keep a separate broadcaster balance.
- Enforce invoice limits in the agent. Demonstrate the exact restriction enforced by the deployed Account before describing it as an onchain protection.

## Phase 0 evidence

Read-only checks used Ethereum Sepolia block **12,278,251** on December 6 at 2:50 a.m. IST. The public RPC returned chain ID 11155111. [Block on Etherscan](https://sepolia.etherscan.io/block/12278251)

| Check | Result |
| --- | --- |
| Wallets | Owner `0xcdb08382062ebae1678ac1a5962ee6386e9cd789`, broadcaster `0x04eb2f9a9cddb66ca0c2767609b6f7d84757301f`, recovery `0xa542bd950f96de9d580b9ce0c931b8f0f8a4ebc2`. Owner and broadcaster balances were zero at the reference block. Faucet funding requires the participant’s login. |
| ENSv2 | The documented UniversalResolverV2 and its proxy both returned deployed bytecode. Provider name registration and a successful lookup of the provider records remain step 4. |
| Uniswap v3 | SwapRouter02 reported WETH9 at `0xfff9976782d46cc05630d1f6ebab18b2324d6b14`. Circle’s test USDC at `0x1c7d4b196cb0c7b01d743fbc6116a902379c7238` reported six decimals. QuoterV2 returned exact-output quotes for 3,000,000 USDC base units at fees 100, 500, 3000 and 10000. The lowest input was **64,062,595,088,769 wei of test WETH** at fee 500 (0.05%). The factory returned pool `0x3289680dd4d6c10bb19b899729cda5eef58aeff1` for that tier and its active liquidity was positive. Requote before execution. |
| Bloxchain | The Sepolia factory in TECHSTACK.md matches the official catalog and returned deployed bytecode. The latest package metadata returned SDK 2.0.2 and contracts 2.0.0. On installation, recheck and pin compatible exact versions. Sepolia’s published mint gas-limit override is 100,000,000 gas. Estimate at execution time and check the owner balance against the gas limit and max fee per gas. |

To reproduce the liquidity check, read WETH9 from the official Sepolia SwapRouter02, call the v3 factory’s getPool for each fee tier, and simulate QuoterV2.quoteExactOutputSingle with WETH input, USDC output, 3,000,000 output units and a zero price limit at the reference block. For current conditions repeat at the latest block. The quote is a simulation. No transaction was submitted.

[ETHGlobal faucet](https://ethglobal.com/faucet/sepolia-11155111-eth) · [ENS deployments](https://docs.ens.domains/learn/deployments/) · [Uniswap deployments](https://developers.uniswap.org/docs/protocols/v3/deployments/v3-ethereum-deployments) · [Circle USDC addresses](https://developers.circle.com/stablecoins/usdc-contract-addresses) · [Bloxchain catalog](https://github.com/PracticalParticle/Bloxchain-Protocol/blob/main/official-deployed-addresses.json)
