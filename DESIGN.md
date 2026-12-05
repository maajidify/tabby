# DESIGN.md

## Actors
- Owner: sets the budget and allowed token, approves nothing mid-run.
- Tabby (agent): decides, swaps, pays. Holds only a limited key.
- Governed account (Bloxchain): holds funds, enforces which token and target are allowed.
- Provider agent: sells captioning, found by ENS name.

## Flow
Owner job (owner sets the payment budget) -> Tabby resolves provider ENS -> quote -> budget check -> Uniswap exact-output swap -> payment via governed account -> provider returns result + receipt.

## Two safety layers
1. Agent layer: Tabby refuses any quote above the owner's budget (8 USDC vs 5 USDC).
2. Chain layer: configure and verify a rejection for a disallowed contract target; a token-contract allowlist alone does not restrict an ERC-20 recipient. This is the on-chain rejected tx judges can verify.

## Key handling
- Owner key, broadcaster key and recovery address are separate.
- Tabby never sees the owner key.
- All keys in .env only.

## Screens (UI)
1. Job form: task, budget.
2. Run view: ENS lookup, quote, budget check, swap tx, payment tx, each with a status and, for submitted transactions, an Etherscan link.
3. Result: captions and receipt (job ID, amount, tx links).
4. Rejection view: over-budget job shown refused, plus the on-chain revert link.

## Receipt fields
Job ID, provider ENS name, quoted amount, swap tx, payment tx, timestamp.

## Principle
A judge should understand what Tabby achieved and where its authority ended in 15 seconds.
