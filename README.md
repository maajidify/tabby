# Tabby

Tabby is an ETHGlobal Agentic Markets project for Ethereum Sepolia. The planned demo gives a purchasing agent a budget of 5 test USDC to buy captions. ENS identifies the provider, Uniswap supplies the invoice-token shortfall, and a ParticleCS Bloxchain governed Account controls execution.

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
