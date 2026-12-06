# Tabby implementation plan

All times are IST on December 6, 2026. Team submission target and code freeze are 7:30 p.m. The event deadline is 10:30 p.m.

| Phase | Time | Work and checkpoint |
| --- | --- | --- |
| 0 · Setup | Until 4 a.m. | Prepare the owner, broadcaster and recovery wallets. Configure a Sepolia RPC, fund the first two wallets, verify ENSv2 support and test invoice-size swap liquidity. Record evidence below. Stop after setup and resume in the morning. |
| 1 · Core | 9 a.m.–1 p.m. | Mint the governed Account, record one permitted action and one policy rejection, and execute a capped exact-output swap. Save the mint and both policy receipts plus the swap receipt. At 1 p.m., simplify to the demonstrable flow if these steps are incomplete. |
| 2 · Agent and ENS | 1–4 p.m. | Implement the budget check, then integrate real ENS discovery. Check live Sepolia discovery at 4 p.m. If the name still fails to resolve by 6 p.m., switch to the fixed public provider and omit ENS from the submission. |
| 3 · UI and polish | 4–6 p.m. | Deploy the UI. Finish the architecture and explorer links in README and the AI contribution log. Test the fixed-provider fallback. |
| 4 · Submit | 6–7:30 p.m. | Record the 2–4 minute narrated demo at 720p or higher, write root FEEDBACK.md and complete the Uniswap and Bloxchain feedback forms. Select finalist judging and demonstrated partners. Submit to ETHGlobal before the team cutoff. |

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

## Step 4 ENSv2 preflight

The selected provider name is **`tabby.eth`**. At [Sepolia block 12,278,903](https://sepolia.etherscan.io/block/12278903), both it and the fallback `tabby-captions.eth` were available. Each cost 0.613701 ENS MockUSDC for 28 days or 8.000021 for one year, with zero premium. The plan uses 28 days.

At [Sepolia block 12,278,760](https://sepolia.etherscan.io/block/12278760), a scan of the v2 ETHRegistry’s ERC-1155 transfers from its deployment through that block found no second-level .eth token received by the project’s owner, broadcaster, recovery or governed Account. The owner had 0.019704033982377606 test ETH. The owner’s balance and registrar allowance for the ENS token were both zero. [ENS deployments](https://docs.ens.domains/learn/deployments/) · [Registrar](https://sepolia.etherscan.io/address/0xf633e7fc17e2bbe0d0965d18ec1821dcb754a3d3) · [ENS MockUSDC](https://sepolia.etherscan.io/address/0x240b0316df57887dbbe58b586508b19e633a14aa)

The proposed signer, registrant, record editor and demo payee is the project owner. A two-block simulation for `tabby.eth` against block 12,278,903 gave the following results. It used a reserved example URL to measure the record write.

| Owner transaction | Simulated gas | Proposed gas limit |
| --- | ---: | ---: |
| Deploy a dedicated PermissionedResolver proxy through the official factory, granting the owner text and address edits | 790,914 | 1,250,000 |
| Mint the registration fee in ENS MockUSDC | 140,589 | 230,000 |
| Approve the registrar for exactly that fee | 128,274 | 210,000 |
| Commit the name | 127,458 | 210,000 |
| Register for 28 days after the 60-second minimum commitment age | 654,303 | 1,100,000 |
| Publish the HTTPS invoice endpoint and Sepolia payment address together | 719,198 | 1,150,000 |

All six simulated transactions succeeded. A subsequent lookup through the Universal Resolver proxy returned the example endpoint under the app-specific text key `com.tabby.invoice` and the owner’s address under the Sepolia coin type (ENSIP-11). The gas total was 2,560,736, or 0.000002993838401152 test ETH at the modeled fee. The proposed ceiling was 4,150,000 gas at 1,338,264 wei per gas, totaling 0.0000055537956 test ETH. Before signing, confirm the actual public endpoint serves an invoice with the expected payee, repeat the simulation with that URL, recheck availability, price and fees, and use a fresh private commitment secret. Registration and live resolution are pending. [ENSIP-11](https://docs.ens.domains/ensip/11/)

The 28-day registration target is `tabby.eth`. Its intended `com.tabby.invoice` text record is `https://tabby.golnk.in/invoice`. After the builder confirms the endpoint is live, fetch it publicly, validate the returned invoice against the Sepolia payment policy, and rerun the two-block simulation with that exact URL. Present refreshed rent, signer, transaction details and gas ceilings for approval before any ENS transaction. Use the same HTTPS endpoint directly for the fixed-provider fallback.
