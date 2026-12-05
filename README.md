# Tabby

Tabby is an ETHGlobal Agentic Markets project for Ethereum Sepolia. The planned demo gives a purchasing agent a budget of 5 test USDC to buy captions. ENS identifies the provider, Uniswap supplies the invoice-token shortfall, and a ParticleCS Bloxchain governed Account controls execution.

## Sepolia governed Account

Step 1 is complete. The owner called the official Bloxchain BasicFactory once to create Tabby’s Account. The purchase flow and spending permissions are upcoming steps. [Purchase specification](SPEC.md)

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
