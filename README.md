# Ironwell Works

Ironwell Works is a personal money coach you can open on an Android phone with Expo Go. It is a **simulator**. The starting balance is $10,000 of pretend money. There is no bank, no brokerage, and no real trade.

The screen label says it plainly: **Simulation mode, not financial advice.**

In Canada, managing investments for other people needs securities registration. This app does not do that. It keeps a paper portfolio on your phone and writes down why the coach moved pretend money.

## What the coach actually does

The coach is a short list of rules, not a cloud model, and it never sends an order to a broker.

1. You pick a risk mix. That mix is a target for seven US-listed ETFs: SPY, QQQ, BND, SCHD, XLE, XLV, and BIL (the paper cash).
2. Prices are daily closes from Yahoo Finance when your phone can reach them. If it cannot, the app uses a saved sample of those same closes and says so on the dashboard. There is no API key.
3. You can buy and sell those ETFs yourself with paper cash. The coach can also nudge the mix back toward your target.
4. Both kinds of trade share the daily adjustment limit. When the cap is used up, the app writes “held off” and does not fill another trade that day.
5. It will not raise risk just to chase your income goal. Indicative yields are stored in the app. They are not a live dividend quote.

You can pause it, refresh quotes, change the guardrails, and read every decision in plain language. Amounts are US dollars because the ETFs trade in US dollars.

The coach you get with no setup is the built-in rules. To use a real model, deploy the small server in `backend/` (see `backend/README.md`), then paste that URL under **Limits**. The model key stays on the server. This phone never asks for it. If the server is down, the rules run instead. The dashboard says **Live AI** or **Built-in Rules Coach**.

## What you need

- A computer with Node.js 20 or newer. Check with `node -v`. If you need Node, install the LTS installer from [https://nodejs.org](https://nodejs.org).
- An Android phone.
- The free **Expo Go** app from the Play Store. Update it if you already have it. This project uses Expo SDK 58, and an old Expo Go will refuse to open it.
- The phone and the computer on the same Wi‑Fi.

## Run it on your Android phone

Open a terminal in this project folder. On Windows that can be PowerShell. On a Mac it is Terminal.

Install the packages (you only need to do this again if the packages change):

```bash
npm install
```

Start the dev server:

```bash
npx expo start
```

A QR code appears in the terminal. Leave that window open.

On the phone:

1. Open **Expo Go**.
2. Tap **Scan QR code**. Use the scanner inside Expo Go. The normal camera app often does not open the project.
3. Point it at the QR code.

The first load can take a minute. When the gold splash screen appears, you are in.

### If the phone cannot see the computer

Both devices must be on the same Wi‑Fi. Guest networks and some public Wi‑Fi block phones from talking to computers. If the QR code fails, stop the server with Ctrl+C and start it this way instead:

```bash
npx expo start --tunnel
```

A tunnel is slower, but it works when the phone and the computer cannot see each other directly. The first time, Expo may install a helper. Say yes.

## Click through it once

1. On the splash screen, the name field starts blank. Type a name if you want. Tap **Get Started**.
2. Tap **Build Automated Income**.
3. Set a monthly goal. Read the note under the slider. A goal like $500 a month is far above what the made-up yields produce. The coach will not break its limits to chase that number.
4. Pick **Weekly**, then **Confirm & Continue**.
5. Read the guardrail page, set a risk level, a freedom level, and a daily adjustment limit, then activate. The app reads Yahoo’s daily closes while it says “Reading prices…”.
6. Open the dashboard. The chart is paper value at those closes, not a forecast. If the line says “Sample Yahoo closes”, the phone could not reach Yahoo and is using the saved copy. Tap **Refresh quotes** when you are online.
7. Open **Trade**, pick an ETF, and buy or sell with paper cash. Then open **Log**. Each line says what moved and why.
8. Try the guardrails. Set the daily limit to **1**, save, and place another trade or tap **Run a paper check**. When the cap is used up, the log says **held off**.
9. **Pause automation** freezes new paper trades until you resume.

**Start over** on the welcome-back screen erases the paper plan stored on the phone and begins again at $10,000. It does not close a real account, because none was opened.

## Where your data lives

The plan is saved on the phone with AsyncStorage. There is no account and no server. Clearing Expo Go’s storage, or uninstalling Expo Go, can erase the paper plan.

## Project map

If you have written HTML, think of `src/app` as the pages.

| Path | What it is |
| --- | --- |
| `src/app` | Screens and navigation (Expo Router) |
| `src/lib/simulation.ts` | The paper portfolio rules |
| `src/lib/sleeves.ts` | The seven fictional sleeves and the target mixes |
| `src/lib/app-state.tsx` | The plan kept in memory, and saved on the phone |
| `src/components` | Shared buttons, chart, and screen chrome |

## Check that it still works

```bash
npm run typecheck
npm run check
```

`typecheck` asks TypeScript to look for mistakes. `check` runs the paper-trading rules and fails if a session ever ignores the daily cap.

## Look at it in a browser

You can preview the screens on your computer:

```bash
npx expo start --web
```

The phone build is the one that matters. The browser preview is the same screens, centered like a phone.

## Open the built site with the coach

```bash
npm run build:web
npm run serve
```

This builds the Expo web app and serves it with the paper coach on the same origin. Open the address the server prints. On a phone, use that computer's address when both are on the same Wi-Fi.

In **Limits**, leave **Coach URL** blank to use this site. Paste a URL there only when you want a different coach server. The server reads `XAI_API_KEY` (or `AI_API_KEY`) and defaults to xAI. The key stays in the server environment. If it is missing, paper checks use the built-in rules. The banner still says simulation mode, not financial advice, and nothing here places a real order.

## Deploy the site and the coach on Vercel

Import this repository into Vercel. Root `vercel.json` is the project config, so the first deployment builds the Expo web app and the paper coach on one domain.

| Setting | Value |
| --- | --- |
| Root directory | Repository root (`.`, not `backend/`) |
| Framework preset | Other |
| Build command | `npm run build:web` |
| Output directory | `dist` |
| Install command | `npm install` |

`/` serves the site. Client routes such as `/dashboard` and `/onboarding/goal` rewrite to `/index.html`. `/api/health` and `/api/coach` are the root serverless functions in `api/health.js` and `api/coach.js`. Paths under `/api`, `/assets`, and `/_expo`, and any path with a file extension, are left alone so the functions and static files are not replaced by the app shell.

Set these in the Vercel project under Settings → Environment Variables. Do not commit them.

| Name | Required | What it does |
| --- | --- | --- |
| `XAI_API_KEY` | For live Grok | xAI key. The coach reads this first. |
| `AI_API_KEY` | Fallback | Used when `XAI_API_KEY` is empty. Also the key for OpenAI or Anthropic. |
| `AI_PROVIDER` | No | Defaults to `xai`. |
| `AI_MODEL` | No | Defaults to `grok-4.7` when the provider is xAI. |
| `COACH_TOKEN` | No | If set, requests must send `Authorization: Bearer` with the same value. |

Leave **Coach URL** blank after deploy. The site calls its own `/api/coach`. If `XAI_API_KEY` and `AI_API_KEY` are both empty, `/api/coach` returns `fallback: "rules"` and paper checks use the Built-in Rules Coach. The key names are also listed in `backend/.env.example`. Deploying only the `backend/` folder still publishes the API by itself. See `backend/README.md`.

© 2026 Ironwell Works. All rights reserved.
