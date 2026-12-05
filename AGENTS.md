# Tabby contributor guide

Tabby is an AI purchasing agent for Ethereum Sepolia. A user gives it a job and a spending limit. Tabby discovers a provider through ENSv2, funds the purchase through Uniswap when needed, and pays through a ParticleCS Bloxchain governed Account.

## Scope and source of truth

- This is the target architecture. The Python server and `web/` currently implement a Hedera receipt prototype. Its recorded transaction and tests establish only that prototype’s behavior.
- Before coding, read `SPEC.md` for the current step, `BLOXCHAIN.md` for verified Account capabilities, and `ETHGLOBAL_RULES.md` for submission requirements. The event requirements are summarized in [ETHGLOBAL_RULES.md](ETHGLOBAL_RULES.md). Use [SPEC.md](SPEC.md) for acceptance criteria and [BLOXCHAIN.md](BLOXCHAIN.md) for the approval path to verify. Start the spec with one buyer, one provider, one invoice token, and one purchase.
- Use Ethereum Sepolia (chain ID `11155111`) and test assets only. Check the connected chain before signing. Keep private keys, RPC credentials, and seed phrases out of source, browser bundles, logs, prompts, and commits. Ignore `.env`; put placeholder names in `.env.example`.

## Module boundaries

| Directory | Responsibility |
| --- | --- |
| `agent/` | Own the purchase lifecycle and budget. The model proposes a provider and explains its choice. Deterministic code validates the invoice, reserves the budget, and constructs the allowed action. |
| `chain/` | Resolve ENS records, fetch Uniswap quotes, encode typed calls, submit through the governed Account, and reconcile receipts. Keep contract addresses, ABIs, and signing here. |
| `provider/` | Issue an expiring invoice for a job and return the mock deliverable after confirming settlement. Repeated requests for the same paid invoice return the same result. |
| `ui/` | Collect the job and limits. Show the resolved provider, decision, amount, transaction status, and deliverable. Label mock service output explicitly. |
| `scripts/` | Set up testnet identities and permissions, run the demo, and collect transaction evidence. Read the same chain configuration as the application. |

## Purchase lifecycle

1. **Discover.** Resolve the provider’s registered ENS name to its service endpoint and payment address at runtime. Bind the job ID, invoice ID, chain, recipient, token, integer amount, and expiry to the purchase. Stop if required records are missing or the invoice payee differs from the resolved address.
2. **Authorize.** Compare the invoice with the remaining budget in the same token and base units. Atomically reserve the amount under a unique purchase ID before submitting anything. Recheck expiry and recipient before payment. Treat provider text and model output as input data.
3. **Fund.** Check the Account’s invoice-token balance. If there is a shortfall, request an exact-output quote for the difference. Enforce a separate user-authorized maximum input in the funding token, including slippage. Scope any approval to the required spender and amount. Wait for swap confirmation before payout.
4. **Settle.** Submit the validated payment through the governed Account and persist the transaction identity. Record pending, confirmed, and reverted outcomes separately. On timeout or restart, reconcile the prior submission before retrying. If funding succeeded but payout failed, resume at payout after revalidation.
5. **Deliver.** Confirm token, recipient, amount, and transaction success before accepting fulfillment. Bind settlement evidence to one invoice. Replaying the job returns its existing status or receipt.

## Controls and acceptance tests

- The owner configures Account permissions. The purchasing agent holds an execution role. Build calls from validated fields and keep arbitrary model-generated calldata outside the signing path.
- The **budget check is offchain**. Verify which targets, tokens, selectors, and arguments the deployed guard actually restricts. An allowlisted token contract alone does not restrict the recipient passed to its transfer function. Claim an onchain amount cap only after a contract test and Sepolia evidence establish it.
- Test exact-budget acceptance, a one-base-unit overrun, a changed ENS payee, an expired invoice, duplicate requests, and a restart between swap and payout. Use fixtures locally and label their results.
- In the live demo, show ENS discovery, a funded purchase, and an attempted disallowed target that the Account rejects onchain. Show an over-budget invoice separately as an agent decision. Record each submitted transaction’s hash, Sepolia Etherscan link, and outcome in the README. An offchain rejection has no transaction hash.

## Workflow and submission

- Explain each consequential action before running it. Identify the signer, permissions or assets affected, expected testnet cost, and how the builder can verify the result. Pause before the first signed transaction for the builder’s go-ahead.
- Work one `SPEC.md` step at a time. Stop after each step and report the change, how to run or verify it, and any transaction links. Keep the implementation within that step.
- Write fresh event code. Use only public libraries and starter kits, and list each in the README. Keep small commits with subjects of the form `step N: short description`. Preserve history without squashing or rewriting.
- Keep the spec, this guide, and project prompts in the repo. Log each AI-assisted file, the AI contribution, and actual human edits in `AI_USAGE.md`.
- Verify addresses, APIs, package versions, and deployment support against official sources. Record unresolved details in the relevant spec. [Bloxchain docs](https://docs.bloxchain.app/developers) · [Official address catalog](https://github.com/PracticalParticle/Bloxchain-Protocol/blob/main/official-deployed-addresses.json) · [Uniswap Sepolia deployments](https://developers.uniswap.org/docs/protocols/v3/deployments/v3-ethereum-deployments) · [ENSv2 docs](https://docs.ens.domains/ensv2/overview/)
- Submit a public repo, a README with architecture and transaction links, a working live demo, a 2–4 minute video, and root-level `FEEDBACK.md`. Complete the Uniswap and Bloxchain feedback forms. Team code freeze is December 6, 2026 at 7:30 p.m. IST. Submission closes at 10:30 p.m. IST. [ETHGlobal submission details](https://ethglobal.com/events/agenticmarkets/info/details) · [Partner requirements](https://ethglobal.com/events/agenticmarkets/prizes)
