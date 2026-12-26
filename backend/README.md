# Ironwell Works coach backend

A small proxy. The phone sends a paper portfolio. This server calls xAI, OpenAI, or Claude and returns one paper-trade idea. The model key stays here. The app still checks the idea against its own guardrails, and it never sends a real order.

The provider defaults to xAI. Set `XAI_API_KEY` in the server environment. `AI_API_KEY` is the fallback, and it is the key used for OpenAI or Anthropic. If neither key is set, `/api/coach` tells the app to use the built-in rules coach.

## Run with the website

From the project root, `npm run build:web` then `npm run serve` serves the Expo web app on `/` and this coach on `/api/health` and `/api/coach`. Leave Coach URL blank in the app and the website calls this same address. The Cloudflare worker and the Vercel handlers in this folder are unchanged.

## Deploy on Cloudflare (about two minutes)

1. Install the Wrangler CLI if you do not have it: `npm install -g wrangler`
2. From this `backend` folder, log in: `npx wrangler login`
3. Deploy: `npx wrangler deploy`
4. Set the key: `npx wrangler secret put XAI_API_KEY` and paste your xAI key when asked. `AI_API_KEY` still works as a fallback.
5. Optional provider, if you are not using xAI: `npx wrangler secret put AI_PROVIDER` and enter `openai` or `anthropic`, then set `AI_API_KEY` the same way.
6. Copy the `https://ironwell-coach.<your-subdomain>.workers.dev` URL Wrangler prints.

## Deploy the website and the coach together

Import the repository root into Vercel. Root `vercel.json` runs `npm run build:web`, publishes `dist`, and serves `/api/health` and `/api/coach` from the root `api/` handlers (they call `coach-core.js`). Set `XAI_API_KEY` on that project. `AI_API_KEY` is the fallback. The provider defaults to xAI and the model defaults to `grok-4.7`. The root README lists every setting. The handlers in this folder stay as they are for an API-only deploy.

## Deploy on Vercel (API only, about two minutes)

1. From this `backend` folder, run `npx vercel` and accept the prompts.
2. In the Vercel project, open Settings → Environment Variables.
3. Add `XAI_API_KEY` with your xAI key. `AI_API_KEY` still works as a fallback. Add `AI_PROVIDER` only if you are not using xAI (`openai` or `anthropic`).
4. Redeploy so the variables are picked up.
5. Copy the `https://<project>.vercel.app` URL.

## Point the phone app at it

1. Open Ironwell Works, go to **Limits**, and paste the URL into **Coach URL**. Do not paste the model key. The key stays on Cloudflare or Vercel.
2. Tap **Test connection**. You should see `Connected` and the provider name.
3. Tap **Save coach URL**.
4. On the dashboard, **Run a paper check**. The label says **Live AI** when the server answers, and **Built-in Rules Coach** when it does not.

Leave the URL blank and the app keeps using the built-in rules. No account and no key are required for that.

Optional: set `COACH_TOKEN` on the server and the same value as `EXPO_PUBLIC_AI_BACKEND_TOKEN` when you start Expo, if you do not want the URL to be open to the world. That token is only for your proxy. It is not the model key.
