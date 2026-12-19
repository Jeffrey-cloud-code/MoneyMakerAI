/**
 * Paper-trading coach proxy. No npm dependencies.
 * The model key stays in the host's environment. This file never sends a real order.
 */

export const ALLOWED_SYMBOLS = ['SPY', 'QQQ', 'BND', 'SCHD', 'XLE', 'XLV', 'BIL'];

const PROVIDERS = {
  xai: {
    url: 'https://api.x.ai/v1/chat/completions',
    model: 'grok-4.7',
    style: 'openai',
  },
  openai: {
    url: 'https://api.openai.com/v1/chat/completions',
    model: 'gpt-4o-mini',
    style: 'openai',
  },
  anthropic: {
    url: 'https://api.anthropic.com/v1/messages',
    model: 'claude-3-5-haiku-latest',
    style: 'anthropic',
  },
};

export const SYSTEM_PROMPT = [
  'You are a paper-trading analyst for a personal simulator.',
  'You never place, suggest, or describe a real brokerage order.',
  'Reply with one JSON object and no other text.',
  'Shape: {"action":"buy"|"sell"|"hold","symbol":"SPY"|"QQQ"|"BND"|"SCHD"|"XLE"|"XLV"|"BIL","amount":0,"rationale":"plain English","confidence":0.5}',
  'amount is US dollars of a paper trade. Use 0 when action is hold.',
  'Stay inside maxTradeDollars and minCashDollars from the user message.',
  'This is not financial advice.',
].join(' ');

export function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Content-Type': 'application/json',
  };
}

export function headerValue(headers, name) {
  if (!headers) return '';
  const wanted = name.toLowerCase();
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === wanted) {
      return Array.isArray(value) ? String(value[0] ?? '') : String(value ?? '');
    }
  }
  return '';
}

function tokensMatch(left, right) {
  if (left.length !== right.length) return false;
  let diff = 0;
  for (let index = 0; index < left.length; index += 1) {
    diff |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return diff === 0;
}

export function authorized(headers, env) {
  const expected = String(env.COACH_TOKEN ?? '').trim();
  if (!expected) return true;
  const header = headerValue(headers, 'authorization');
  const presented = header.toLowerCase().startsWith('bearer ') ? header.slice(7).trim() : '';
  return tokensMatch(presented, expected);
}

export function parseModelContent(text) {
  if (typeof text !== 'string') return null;
  let source = text.trim();
  const fenced = source.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) source = fenced[1].trim();
  try {
    return JSON.parse(source);
  } catch {
    return null;
  }
}

export function sanitizeProposal(value) {
  if (!value || typeof value !== 'object') return null;
  if (value.realOrder === true || value.live === true) return null;
  const action = typeof value.action === 'string' ? value.action.trim().toLowerCase() : '';
  if (action !== 'buy' && action !== 'sell' && action !== 'hold') return null;
  const symbol = typeof value.symbol === 'string' ? value.symbol.trim().toUpperCase() : '';
  if (symbol && !ALLOWED_SYMBOLS.includes(symbol)) return null;
  const amount = typeof value.amount === 'number' ? value.amount : Number(value.amount);
  if (!Number.isFinite(amount) || amount < 0 || amount > 1_000_000) return null;
  const confidenceRaw = typeof value.confidence === 'number' ? value.confidence : Number(value.confidence);
  const confidence = Number.isFinite(confidenceRaw) ? Math.min(1, Math.max(0, confidenceRaw)) : 0.5;
  const rationale = typeof value.rationale === 'string' ? value.rationale.trim().slice(0, 600) : '';
  return {
    action,
    symbol: symbol || 'SPY',
    amount: Math.round(amount * 100) / 100,
    rationale: rationale || 'No explanation was returned.',
    confidence,
  };
}

function providerConfig(env) {
  const name = String(env.AI_PROVIDER ?? 'xai').trim().toLowerCase();
  const known = PROVIDERS[name] ?? PROVIDERS.xai;
  const model = String(env.AI_MODEL ?? '').trim() || known.model;
  return { ...known, name: PROVIDERS[name] ? name : 'xai', model };
}

/** xAI reads XAI_API_KEY, then AI_API_KEY. Other providers read AI_API_KEY only. */
export function resolveModelKey(env) {
  const provider = providerConfig(env);
  const shared = String(env.AI_API_KEY ?? '').trim();
  if (provider.name === 'xai') {
    return String(env.XAI_API_KEY ?? '').trim() || shared;
  }
  return shared;
}

function explanationFor(proposal) {
  if (proposal.action === 'hold') {
    return `Paper check only: hold. ${proposal.rationale}`;
  }
  return `Paper ${proposal.action} of $${proposal.amount.toFixed(2)} ${proposal.symbol}. ${proposal.rationale}`;
}

async function callModel(env, payload, fetchImpl) {
  const key = resolveModelKey(env);
  if (!key) {
    const error = new Error('No model key is configured.');
    error.code = 'NO_MODEL_KEY';
    throw error;
  }
  const provider = providerConfig(env);
  const user = JSON.stringify(payload).slice(0, 12000);
  if (provider.style === 'anthropic') {
    const response = await fetchImpl(provider.url, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: provider.model,
        max_tokens: 400,
        system: SYSTEM_PROMPT,
        messages: [{ role: 'user', content: user }],
      }),
    });
    if (!response.ok) throw new Error(`Model HTTP ${response.status}`);
    const body = await response.json();
    const text = Array.isArray(body.content) ? body.content.map((part) => part.text ?? '').join('') : '';
    return text;
  }
  const response = await fetchImpl(provider.url, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${key}`,
    },
    body: JSON.stringify({
      model: provider.model,
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: user },
      ],
    }),
  });
  if (!response.ok) throw new Error(`Model HTTP ${response.status}`);
  const body = await response.json();
  return body.choices?.[0]?.message?.content ?? '';
}

export async function handleCoach({ method, url, headers, body, env, fetchImpl = fetch }) {
  const headersOut = corsHeaders();
  const path = new URL(url, 'http://localhost').pathname;
  if (method === 'OPTIONS') {
    return { status: 204, headers: headersOut, json: {} };
  }
  if (!authorized(headers, env)) {
    return { status: 401, headers: headersOut, json: { ok: false, error: 'Unauthorized.' } };
  }
  if (method === 'GET' && (path.endsWith('/health') || path.endsWith('/api/health'))) {
    const provider = providerConfig(env);
    return {
      status: 200,
      headers: headersOut,
      json: {
        ok: true,
        provider: provider.name,
        model: provider.model,
        paperOnly: true,
        keyConfigured: Boolean(resolveModelKey(env)),
      },
    };
  }
  if (method !== 'POST' || !(path.endsWith('/coach') || path.endsWith('/api/coach'))) {
    return { status: 404, headers: headersOut, json: { ok: false, error: 'Not found.' } };
  }
  if (!body || typeof body !== 'object' || body.paperOnly !== true) {
    return { status: 400, headers: headersOut, json: { ok: false, error: 'A paper-only snapshot is required.' } };
  }
  if (!resolveModelKey(env)) {
    return {
      status: 503,
      headers: headersOut,
      json: {
        ok: false,
        fallback: 'rules',
        paperOnly: true,
        error: 'No model key is configured. Set XAI_API_KEY, or AI_API_KEY. The app should use the built-in rules coach.',
      },
    };
  }
  try {
    const text = await callModel(env, body, fetchImpl);
    const proposal = sanitizeProposal(parseModelContent(text));
    if (!proposal) {
      return { status: 502, headers: headersOut, json: { ok: false, error: 'The model did not return a paper-trade proposal.' } };
    }
    return {
      status: 200,
      headers: headersOut,
      json: { ok: true, proposal, explanation: explanationFor(proposal), paperOnly: true },
    };
  } catch (error) {
    if (error && error.code === 'NO_MODEL_KEY') {
      return {
        status: 503,
        headers: headersOut,
        json: {
          ok: false,
          fallback: 'rules',
          paperOnly: true,
          error: 'No model key is configured. Set XAI_API_KEY, or AI_API_KEY. The app should use the built-in rules coach.',
        },
      };
    }
    return { status: 502, headers: headersOut, json: { ok: false, error: 'The model call failed.' } };
  }
}
