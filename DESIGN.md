# Tabby purchase design

Tabby reviews captioning invoices for one demo seller on Ethereum Sepolia. Visitors can check a bill in the public chat. The operator flow can fund the spending wallet and settle an approved bill.

## A bill review

```mermaid
flowchart TD
  Request["User supplies a task and a spending limit"] --> Intent["Fireworks reads the request"]
  Intent --> ENS["Resolve tabby.eth on Sepolia"]
  ENS --> Bill["Read the bill from the resolved HTTPS endpoint"]
  Bill --> Proposal["Fireworks proposes the caption provider"]
  Proposal --> Checks["TypeScript checks the bill and wallet balance"]
  Checks --> Decision["Chat reports approval, refusal, or a shortfall"]
```

A lookup ends after ENS discovery. A purchase needs a spending limit. The checks compare the job, invoice, seller, network, token, payee, amount and expiry. The model writes its explanation from the recorded outcome. The chat shows which model answered. [Chat flow](provider/conversation.ts) · [Invoice policy](agent/policy.ts)

## Who can spend

| Actor | Authority |
| --- | --- |
| User | Sets the spending limit for a job. |
| Fireworks | Interprets the request, proposes a provider and explains the decision. |
| Owner | Configures Account permissions and signs the exact payment authorization. |
| Broadcaster | Relays the signed authorization and pays Sepolia gas. |
| Bloxchain Account | Holds the funds and enforces the allowed contract targets for each action. |
| Recovery address | Holds the separate recovery role. |

The application checks the budget and matches the invoice recipient to ENS. The Account enforces approved contract targets onchain. The recorded WETH transfer reverted even though USDC transfers were allowed. [Blocked transfer](https://sepolia.etherscan.io/tx/0xab2bd4299f49bd18490080db12ca33f4835762f43696b76ef44948fc06ffa58d)

## Funding and settlement

1. If USDC is short, the funding script quotes the missing amount on Uniswap v3. The owner approves a maximum WETH input. The Account receives the USDC and clears the router allowance.
2. The purchase CLI reserves the invoice in SQLite. The owner signs the exact Bloxchain payment. The broadcaster submits it after another check of the ENS records and invoice terms.
3. Receipt verification checks the canonical block, token, spending Account, recipient and amount. The purchase ledger reuses the saved transaction when an operator retries. [Settlement client](chain/settle.ts) · [Receipt checks](chain/payment.ts)

The public chat stops after the bill review. **Check the earlier payment** independently verifies the recorded 25 USDC settlement. The demo seller issues test invoices for English captions. [Live chat](https://tabby.golnk.in/chat) · [Recorded purchase](README.md#confirmed-25-usdc-payment)
