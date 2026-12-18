# MoneyMaker coach backend

A small proxy. The phone sends a paper portfolio. This server calls xAI, OpenAI, or Claude and returns one paper-trade idea. The model key stays here. The app still checks the idea against its own guardrails, and it never sends a real order.

## Deploy on Cloudflare (about two minutes)

1. Install the Wrangler CLI if you do not have it: `npm install -g wrangler`
2. From this `backend` folder, log in: `npx wrangler login`
3. Deploy: `npx wrangler deploy`
4. Set the key: `npx wrangler secret put AI_API_KEY` and paste your xAI, OpenAI, or Anthropic key when asked.
5. Optional provider, if you are not using xAI: `npx wrangler secret put AI_PROVIDER` and enter `openai` or `anthropic`.
6. Copy the `https://moneymaker-coach.<your-subdomain>.workers.dev` URL Wrangler prints.

## Deploy on Vercel (about two minutes)

1. From this `backend` folder, run `npx vercel` and accept the prompts.
2. In the Vercel project, open Settings → Environment Variables.
3. Add `AI_API_KEY` with your model key. Add `AI_PROVIDER` only if you are not using xAI (`openai` or `anthropic`).
4. Redeploy so the variables are picked up.
5. Copy the `https://<project>.vercel.app` URL.

## Point the phone app at it

1. Open MoneyMaker AI, go to **Limits**, and paste the URL into **Coach URL**. Do not paste the model key. The key stays on Cloudflare or Vercel.
2. Tap **Test connection**. You should see `Connected` and the provider name.
3. Tap **Save coach URL**.
4. On the dashboard, **Run a paper check**. The label says **Live AI** when the server answers, and **Built-in Rules Coach** when it does not.

Leave the URL blank and the app keeps using the built-in rules. No account and no key are required for that.

Optional: set `COACH_TOKEN` on the server and the same value as `EXPO_PUBLIC_AI_BACKEND_TOKEN` when you start Expo, if you do not want the URL to be open to the world. That token is only for your proxy. It is not the model key.
