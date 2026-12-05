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
