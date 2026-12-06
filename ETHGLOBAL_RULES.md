# ETHGlobal Agentic Markets submission guide

**Submission closes Sunday, December 6, 2026 at 10:30 p.m. IST (noon EST).** Submit the title, description, repository link and a 2–4 minute demo video through the Hacker Dashboard. Select up to three **partners**. Multiple eligible tracks from one partner use one slot. Finalist judging is a separate opt-in. Tabby plans to enter Classic with ENS, Uniswap Foundation and ParticleCS. [Official submission guide](https://ethglobal.com/events/agenticmarkets/info/details)

## Tabby’s three partner entries

Payouts below are listed in placement order. The three targeted pools total **$9,750** across all placements. Their individual first prizes are $2,000, $1,500 and $1,000. [Official prize brief](https://ethglobal.com/events/agenticmarkets/prizes)

| Partner and prize | Pool and payouts | Qualification evidence |
| --- | --- | --- |
| ENS · Best Integration of AI Agents with ENSv2 | $5,000 · $2,000 / $1,500 / $1,000 / $500 | Register the agent name on Sepolia or mainnet and show it resolving live. Identity or discovery must materially affect the app. Provide a working public demo URL. Mainnet earns bonus consideration. |
| Uniswap Foundation · Build with Uniswap | $3,000 · $1,500 / $1,000 / $500 | Integrate a supported part of the Uniswap stack. Publish open-source code on GitHub. Point the README to the relevant contracts and source lines. Submit the developer feedback form with the link to the repository’s `FEEDBACK.md`. |
| ParticleCS · Best Governed Agentic App with Bloxchain Protocol | $1,750 · $1,000 / $500 / $250 | Use the latest public `@bloxchain/contracts` and `@bloxchain/sdk` with official addresses. Deploy a governed Account on a supported network. Demo an allowed action and an onchain rejection. Include setup, architecture and explorer links in the public repo. Submit the builder form with repo and root `FEEDBACK.md` links, then record completion in the submission. |

**Demo evidence.** Start with the provider’s ENS name and resolve its endpoint and payee. Give Tabby an invoice whose amount exceeds its invoice-token balance, then show the Uniswap swap that funds the shortfall. Show the governed Account settling the invoice. Finally, submit a disallowed target through the Account and open the rejected transaction. An invoice declined by Tabby’s offchain budget check is a different test. [ENS agent records](https://docs.ens.domains/ensip/26) · [Bloxchain deployment catalog](https://github.com/PracticalParticle/Bloxchain-Protocol/blob/main/official-deployed-addresses.json)

**Feedback.** One root `FEEDBACK.md` can contain separate Uniswap and Bloxchain sections. Each partner has its own form. [Uniswap developer feedback](https://developers.uniswap.org/hackathon-feedback) · [Bloxchain builder feedback](https://forms.gle/DKkTisEkeEeh7nay7)

## Other partner tracks

| Track | Pool and payouts | What qualifies |
| --- | --- | --- |
| Hedera · Most Profitable Agent | $7,000 · $4,000 / $2,000 / $1,000 | The agent’s Hedera account must earn from an outside customer and pay for an input. Show both flows, a HashScan-linked revenue and cost ledger, setup, architecture and the economic model. Builder-funded revenue is ineligible. |
| Hedera · Smartest DeFi Agent | $7,000 · $4,000 / $2,000 / $1,000 | An AI agent must choose and execute a DeFi action on Hedera testnet or mainnet. Show the decision and transaction in the demo. Document setup, architecture and decision logic. Both $7,000 tracks require a public GitHub repo and a video of at most five minutes. The event-wide 2–4 minute video fits both. |
| Hedera · Built on Hedera | $1,000 shared among qualifying projects | Continuity only. Demonstrate a substantial event-built addition to a pre-existing Hedera project. Document old and new work in the public repo and show the addition in a video of at most five minutes. |
| Tachi · Best Agentic App on Bitcoin with Tachi | $1,750 · $1,000 / $500 / $250 | Deploy a contract on Tachi Bitcoin Signet and demonstrate a complete agent workflow. Supply contract addresses, successful explorer transactions, a public repo with setup, and a short video. Explain autonomy, mocks, offchain components, key custody, spending controls, trusted services and limitations. |
| Uniswap Foundation · Build with Uniswap, Continuity | $2,000 · $1,000 / $1,000 | Continuity only. The open-source repo, code references, feedback file and form requirements also apply. |

Hedera lists live data, spending controls and an HCS decision trail as extra credit for its DeFi prize. Its profitability prize also values mainnet revenue and purchases by other teams’ agents. [Partner prize details](https://ethglobal.com/events/agenticmarkets/prizes)

## Event rules and judging

- **Classic** requires project-specific code, designs and assets to originate during the event. Disclose public libraries and starters. **Continuity** allows an existing project and requires evidence of the new work. Preserve incremental Git history.
- **AI assistance** must be attributed to specific files or assets. Describe the team’s own decisions and contributions. Include specs, prompts and planning artifacts when using a spec-driven workflow.
- Partners judge asynchronously. Finalist judging includes a four-minute presentation and three minutes of questions for teams invited to present. Judges consider technical depth, originality, practicality, usability and overall impact. [Event rules and judging](https://ethglobal.com/events/agenticmarkets/info/details)

## Finalist awards

The top ten teams receive finalist awards. Amounts below are per team member. Travel reimbursement can be applied to one in-person ETHGlobal hackathon within 365 days. The finalist pack also lists an ETHGlobal Plus discount, a hoodie and AWS credits. [Finalist benefits](https://ethglobal.com/events/agenticmarkets/prizes)

| Team size | Award per person | Travel per person |
| --- | --- | --- |
| Solo | 250 USDC | None |
| 2 | 250 USDC | 250 USDC |
| 3–5 | 1,000 USDC | 500 USDC |

## Team decisions and current evidence

Tabby’s **7:30 p.m. IST code freeze**, Sepolia-only deployment policy, commit format and `AI_USAGE.md` convention come from the team. The public demo, resolving ENS records, swap, settled invoice and rejected transfer have evidence in the README. The repository also contains the partner feedback and MIT license. Track form submissions separately in the event dashboard. [Project evidence](README.md) · [Partner feedback](FEEDBACK.md) · [License](LICENSE)
