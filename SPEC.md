# Tabby purchase specification

One buyer requests captions for one job. The Step 3 funding demo uses a 25 test USDC invoice. Funding the Account leaves provider settlement and its owner-authorized budget for Step 5. Tabby can acquire the shortfall with test WETH and pay through its governed Account. All execution is on Ethereum Sepolia. The provider’s caption output can be a clearly labeled mock.

| Step | Deliverable | Acceptance evidence |
| --- | --- | --- |
| 1 | Owner creates the governed Account with distinct broadcaster and recovery roles. | Verify factory provenance, chain, owner and roles. Record mint receipt and Account address. |
| 2 | Configure bounded execution and exercise the permissions. | Confirm an allowed transaction and an onchain rejection caused by the configured policy. Record both receipts. Establish whether owner setup can authorize the purchase without an owner signature during the run. |
| 3 | Fund the invoice-token shortfall through Uniswap. | Simulate an exact-output quote, cap the funding-token input, and confirm the amount actually received by the Account. |
| 4 | Resolve the named provider. | Read its endpoint and payment identity at runtime. A changed payee or missing record stops settlement. |
| 5 | Apply the budget and settle once. | With a separate 5 USDC test budget, a 3 USDC quote passes and an 8 USDC quote is refused, and replaying a paid job returns the original receipt. Store amounts in token base units. |
| 6 | Present the job, decision, transactions and captions. | A judge can run the purchase and distinguish an agent refusal from an onchain rejection. |

Build step 5 before step 4 if needed. Keep one buyer, one provider and one settlement path for the demo. With fixed provider configuration, label discovery as fixed and omit the ENS prize entry.
