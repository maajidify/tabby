# Tabby demo video

Edit a silent 2 minute 32 second video at 1920 × 1080 and 30 fps. Use the three title cards below and one browser recording between the bio and closing. Use the caption column for on-screen narration. Keep browser audio and the microphone muted.

## Slide text and exports

### 1. Welcome to Tabby · 7 seconds

An AI purchasing agent that checks every invoice before paying.

The AI reasons, code enforces the limits.

[PNG](slides/exports/01-welcome.png) · [MP4](slides/exports/01-welcome.mp4)

### 2. About me · 8 seconds

I’m Maajid, and I build AI agents and open source dev tools. I built Tabby solo for ETHGlobal Agentic Markets to give agents hard spending limits.

[PNG](slides/exports/02-about-me.png) · [MP4](slides/exports/02-about-me.mp4)

### 3. How Tabby works · 8 seconds

- ENS finds the seller.
- Uniswap funds the shortfall.
- Bloxchain enforces account rules.
- Fireworks runs the reasoning.

[https://github.com/maajidify/tabby](https://github.com/maajidify/tabby) · [https://tabby.golnk.in](https://tabby.golnk.in)

[PNG](slides/exports/03-closing.png) · [MP4](slides/exports/03-closing.mp4)

## Recording and narration order

Start a fresh browser session. Keep the same chat tab through the follow-up so Tabby remembers the refusal. Set the capture to 1920 × 1080 and zoom until the chat text is readable. Record each complete reply, then trim waiting time in the edit. The receipt segment shows the original owner-approved purchase. [Live chat](https://tabby.golnk.in/chat)

| Edit time | What to click or type | On-screen narration |
| --- | --- | --- |
| 0:00–0:07 | Play **01-welcome.mp4**. | Use the welcome slide text. |
| 0:07–0:15 | Play **02-about-me.mp4**. | Use Maajid’s solo introduction. |
| 0:15–0:45 | In chat, click **Caption my product demo, max 30 test USDC**. You can also type it under **Message Tabby** and press **Send**. Open **Details** under **Find the seller**. Show **Get the bill**, **Ask the AI**, **Check the bill**, and **Decision**. Pause on the reply and **Answered by** line. | “Tabby finds the seller through ENS. The bill is 25 test USDC. My limit is 30.” Show the actual balance result if the wallet needs funds. |
| 0:45–1:02 | Send **Buy me 10 WETH of captioning**. Hold on the refusal. | “Tabby only pays in test USDC.” |
| 1:02–1:24 | Send **Caption my product demo, max 5 test USDC**. Hold on the 25 USDC bill and the 5 USDC limit. | “The code refuses the bill. It exceeds my limit.” |
| 1:24–1:39 | In that same tab, send **why did you refuse that?** Show the reply mentioning both amounts. | “Tabby remembers why this request stopped.” |
| 1:39–1:54 | Click **Check the earlier payment ↗**. Show **Check the signature**, **Find the payment**, and **Check the receipt** as each completes. | “Earlier purchase. The owner signed an exact 25 test USDC payment. A separate broadcaster submitted it.” |
| 1:54–2:04 | Scroll to **Earlier demo receipts**. Click **Trade**. Show the 5.01 test USDC transfer on Etherscan. Return to the chat tab. | “Uniswap bought exactly the missing 5.01 USDC.” |
| 2:04–2:14 | Click **Blocked payment**. Show the failed Sepolia receipt. Return to the chat tab. | “In a separate test, the wallet blocked a WETH transfer onchain.” |
| 2:14–2:24 | Click **Caption bill**. Hold on Etherscan’s **Success** status, block **12280551**, and the **25 USDC** token transfer. | “The seller received 25 test USDC on Sepolia.” |
| 2:24–2:32 | Play **03-closing.mp4**. Hold both URLs through the final frame. | Use the four partner lines and links. |

**Approval scene.** The public chat reviews new bills. Its receipt button verifies the owner’s earlier signature and the settled transfer. The refused 5 USDC request ends in chat. A fresh payment requires a separate eligible invoice and the owner’s signature through the operator CLI. [Operator payment flow](../README.md#step-5-purchasing-agent)

**Direct links for recording.** The chat opens receipts in new tabs. [Uniswap swap](https://sepolia.etherscan.io/tx/0xf739dc9621c8c5fac32c07a2b211200d9db0feb3cc0e8e28dd2b84cd03305e3f) · [Rejected WETH transfer](https://sepolia.etherscan.io/tx/0xab2bd4299f49bd18490080db12ca33f4835762f43696b76ef44948fc06ffa58d) · [Owner-approved 25 USDC payment](https://sepolia.etherscan.io/tx/0x5861ff9ad5bd81c1b21c784121f4fdf2ece0430cfcf2627e5f7ac325e26e9f80)

## Edit or render the slides

From the repository root, use Node 22.18+ and npm. The first run fetches the pinned Remotion CLI and its browser. The slide package includes both fonts locally.

```sh
cd demo/slides
npm ci
npm run studio
```

Edit the copy and durations in [Slides.jsx](slides/Slides.jsx) and the typography in [slides.css](slides/slides.css). Close Studio or open a second terminal in the same directory. Run `npm run export` to write all six files into `exports/`. Each MP4 holds its complete slide at 30 fps with no audio track. [Remotion render command](https://www.remotion.dev/docs/cli/render)
