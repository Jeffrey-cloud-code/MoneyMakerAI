import { createPortfolioFromCloses, portfolioValue } from '../src/lib/simulation';
import { RECOMMENDED_GUARDRAILS, type PlanDraft, type Portfolio } from '../src/lib/types';
import {
  coachStatusLabel,
  decideCoach,
  normalizeBackendUrl,
  parseCoachResponse,
  resolveBackendUrl,
  testBackendConnection,
  validateAiProposal,
} from '../src/services/aiCoach';
import { handleCoach, parseModelContent, resolveModelKey, sanitizeProposal } from '../backend/coach-core.js';

function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(message);
  }
}

function draft(): PlanDraft {
  return {
    displayName: 'Alex',
    path: 'build',
    monthlyIncomeGoal: 500,
    timeframe: 'monthly',
    guardrails: { ...RECOMMENDED_GUARDRAILS, dailyAdjustmentLimit: 3 },
  };
}

function book(): Portfolio {
  const closes = [0, 1, 2, 3, 4, 5].map((offset) => ({
    date: `2026-03-${String(10 + offset).padStart(2, '0')}`,
    prices: {
      MMKT: 100,
      MTEC: 80,
      MBND: 50,
      MDIV: 40,
      MENR: 60,
      MHLT: 70,
      MCSH: 1,
    },
  }));
  return createPortfolioFromCloses(draft(), closes, { source: 'sample', asOf: '2026-03-15' });
}

assert(normalizeBackendUrl('https://coach.example/') === 'https://coach.example', 'trailing slash should be removed');
assert(
  normalizeBackendUrl('https://coach.example/api/coach') === 'https://coach.example',
  'a pasted /api/coach URL should become the host',
);
assert(coachStatusLabel(undefined, '') === 'Built-in Rules Coach', 'no URL means the rules coach');
assert(coachStatusLabel(undefined, 'https://coach.example') === 'Live AI', 'a URL means live AI until a check fails');
assert(coachStatusLabel('rules', 'https://coach.example') === 'Built-in Rules Coach', 'a failed check falls back to rules');
assert(
  coachStatusLabel(undefined, 'https://coach.example', false) === 'Built-in Rules Coach',
  'a server without a model key keeps the rules label',
);
assert(coachStatusLabel(undefined, 'https://coach.example', true) === 'Live AI', 'a configured server is labeled live');
assert(resolveBackendUrl('') === '', 'without a browser, a blank URL does not invent a host');
assert(
  resolveBackendUrl('https://override.example/api/coach') === 'https://override.example',
  'a typed Coach URL still wins',
);
const globalRecord = globalThis as unknown as {
  window?: { location?: { origin?: string } };
  document?: object;
};
const previousWindow = globalRecord.window;
const previousDocument = globalRecord.document;
globalRecord.window = { location: { origin: 'https://app.example' } };
globalRecord.document = {};
try {
  assert(resolveBackendUrl('') === 'https://app.example', 'the website uses this same address when no URL is typed');
  assert(
    resolveBackendUrl('https://other.example') === 'https://other.example',
    'a typed URL overrides the same-origin coach',
  );
} finally {
  globalRecord.window = previousWindow;
  globalRecord.document = previousDocument;
}

const parsed = parseCoachResponse({
  proposal: { action: 'buy', symbol: 'qqq', amount: 100, rationale: 'A small paper buy.', confidence: 0.7 },
});
assert(parsed?.action === 'buy' && parsed.symbol === 'QQQ' && parsed.amount === 100, 'a coach payload should parse');
assert(parseCoachResponse({ proposal: { action: 'short', symbol: 'QQQ', amount: 100 } }) === null, 'unknown actions are rejected');
assert(parseCoachResponse({ proposal: { action: 'buy', symbol: 'QQQ', amount: 100, live: true } }) === null, 'a real-order flag is rejected');

const portfolio = book();
const total = portfolioValue(portfolio.holdings, portfolio.prices);
assert(total > 9000 && total < 11000, `unexpected paper value ${total}`);

const allowed = validateAiProposal(portfolio, {
  action: 'buy',
  symbol: 'QQQ',
  amount: 100,
  rationale: 'Within the step.',
  confidence: 0.6,
});
assert(allowed.ok, allowed.ok ? 'buy should pass' : allowed.reason);

const tooBig = validateAiProposal(portfolio, {
  action: 'buy',
  symbol: 'QQQ',
  amount: total,
  rationale: 'Too large.',
  confidence: 0.2,
});
assert(!tooBig.ok, 'a trade larger than the freedom step must be blocked');

const lowCash = {
  ...portfolio,
  holdings: portfolio.holdings.map((holding) =>
    holding.sleeveId === 'MCSH' ? { ...holding, shares: 400 } : holding,
  ),
};
const drained = validateAiProposal(lowCash, {
  action: 'buy',
  symbol: 'QQQ',
  amount: 100,
  rationale: 'Spend the cash.',
  confidence: 0.2,
});
assert(!drained.ok && drained.reason.includes('cash reserve'), `cash reserve should block the buy, got ${drained.ok ? 'ok' : drained.reason}`);

const cappedBook = {
  ...portfolio,
  adjustmentsOnDay: 3,
  guardrails: { ...portfolio.guardrails, dailyAdjustmentLimit: 3 },
};
const capped = validateAiProposal(cappedBook, {
  action: 'sell',
  symbol: 'SPY',
  amount: 100,
  rationale: 'Over the cap.',
  confidence: 0.4,
});
assert(!capped.ok, 'the daily cap must block an AI trade');

const hold = validateAiProposal(portfolio, {
  action: 'hold',
  symbol: 'SPY',
  amount: 0,
  rationale: 'Stay put.',
  confidence: 0.5,
});
assert(hold.ok && hold.proposal.action === 'hold', 'hold is allowed');

async function runLiveCases(): Promise<void> {
let fetches = 0;
const noUrl = await decideCoach({
  url: '',
  token: '',
  portfolio,
  monthlyGoal: 500,
  fetchImpl: async () => {
    fetches += 1;
    throw new Error('should not be called');
  },
});
assert(fetches === 0, 'the rules coach must not call the network');
assert(noUrl.mode === 'rules', 'missing URL uses rules');
assert(
  noUrl.portfolio.decisions.some((decision) => decision.title === 'Built-in rules coach'),
  'fallback is written in the log',
);

const failed = await decideCoach({
  url: 'https://coach.example',
  token: '',
  portfolio,
  monthlyGoal: 500,
  fetchImpl: async () => {
    throw new Error('offline');
  },
});
assert(failed.mode === 'rules', 'a network failure falls back to rules');
assert(
  failed.portfolio.decisions.some((decision) => decision.reason.includes('did not answer')),
  'the log should say the live coach did not answer',
);

const missingKey = await decideCoach({
  url: 'https://coach.example',
  token: '',
  portfolio,
  monthlyGoal: 500,
  fetchImpl: async () =>
    new Response(JSON.stringify({ ok: false, fallback: 'rules', paperOnly: true }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' },
    }),
});
assert(missingKey.mode === 'rules', 'a missing model key falls back to the rules coach');
assert(
  missingKey.portfolio.decisions.some((decision) => decision.reason.includes('No model key is configured')),
  'the log should say the model key is not configured',
);

const unready = await testBackendConnection('https://coach.example', '', async () => {
  return new Response(JSON.stringify({ ok: true, provider: 'xai', keyConfigured: false, paperOnly: true }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
});
assert(unready.ok && unready.keyConfigured === false && unready.message.includes('Built-in Rules Coach'), unready.message);

const live = await decideCoach({
  url: 'https://coach.example',
  token: 'proxy-token',
  portfolio,
  monthlyGoal: 500,
  fetchImpl: async (_url, init) => {
    assert(String(init?.headers && (init.headers as Record<string, string>).Authorization) === 'Bearer proxy-token', 'the proxy token should be sent');
    return new Response(
      JSON.stringify({
        proposal: { action: 'buy', symbol: 'QQQ', amount: 100, rationale: 'A paper add.', confidence: 0.8 },
        explanation: 'A paper add.',
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  },
});
assert(live.mode === 'live', `expected a live fill, got ${live.note}`);
assert(
  live.portfolio.decisions.some((decision) => decision.title === 'Live AI bought QQQ'),
  'the log should name the live paper buy',
);
const before = portfolio.holdings.find((holding) => holding.sleeveId === 'MTEC')?.shares ?? 0;
const after = live.portfolio.holdings.find((holding) => holding.sleeveId === 'MTEC')?.shares ?? 0;
assert(after > before, 'the paper QQQ position should grow');

const fenced = sanitizeProposal(parseModelContent('```json\n{"action":"hold","symbol":"SPY","amount":0,"rationale":"Wait.","confidence":0.3}\n```'));
assert(fenced?.action === 'hold', 'fenced model JSON should parse');
assert(sanitizeProposal({ action: 'buy', symbol: 'TSLA', amount: 10, rationale: 'no' }) === null, 'unknown tickers are rejected by the server');

const health = await handleCoach({
  method: 'GET',
  url: 'https://coach.example/api/health',
  headers: {},
  body: null,
  env: { AI_PROVIDER: 'openai' },
  fetchImpl: async () => {
    throw new Error('health must not call a model');
  },
});
assert(health.status === 200 && health.json.provider === 'openai' && health.json.keyConfigured === false, 'health should name the provider without a model call');
assert(health.json.paperOnly === true, 'health stays paper-only');

const xaiHealth = await handleCoach({
  method: 'GET',
  url: 'https://coach.example/api/health',
  headers: {},
  body: null,
  env: { XAI_API_KEY: 'xai-key', AI_API_KEY: 'other-key' },
});
assert(xaiHealth.json.provider === 'xai' && xaiHealth.json.keyConfigured === true, 'xAI is the default provider when a key is present');
assert(resolveModelKey({ XAI_API_KEY: 'xai-key', AI_API_KEY: 'other-key' }) === 'xai-key', 'XAI_API_KEY wins for xAI');
assert(resolveModelKey({ AI_API_KEY: 'fallback-key' }) === 'fallback-key', 'AI_API_KEY is the xAI fallback');
assert(resolveModelKey({ AI_PROVIDER: 'openai', XAI_API_KEY: 'xai-key', AI_API_KEY: 'openai-key' }) === 'openai-key', 'other providers keep AI_API_KEY');

const noKey = await handleCoach({
  method: 'POST',
  url: 'https://coach.example/api/coach',
  headers: {},
  body: { paperOnly: true },
  env: {},
  fetchImpl: async () => {
    throw new Error('a missing key must not call a model');
  },
});
assert(noKey.status === 503 && noKey.json.fallback === 'rules' && noKey.json.paperOnly === true, 'a missing key asks the app to use the rules coach');

const notPaper = await handleCoach({
  method: 'POST',
  url: 'https://coach.example/api/coach',
  headers: {},
  body: { paperOnly: false },
  env: { XAI_API_KEY: 'xai-key' },
  fetchImpl: async () => {
    throw new Error('a non-paper body must not call a model');
  },
});
assert(notPaper.status === 400, 'coach rejects a body that is not paper-only');

const denied = await handleCoach({
  method: 'GET',
  url: 'https://coach.example/api/health',
  headers: {},
  body: null,
  env: { COACH_TOKEN: 'secret' },
});
assert(denied.status === 401, 'a coach token should lock the proxy');

const answered = await handleCoach({
  method: 'POST',
  url: 'https://coach.example/api/coach',
  headers: { authorization: 'Bearer secret' },
  body: { paperOnly: true },
  env: { AI_API_KEY: 'server-key', AI_PROVIDER: 'xai', COACH_TOKEN: 'secret' },
  fetchImpl: async (url: RequestInfo | URL, init?: RequestInit) => {
    assert(String(url).includes('api.x.ai'), 'xAI is the default host');
    const sent = JSON.parse(String(init?.body));
    assert(sent.model === 'grok-4.7', 'the default xAI model is grok-4.7');
    const headers = new Headers(init?.headers);
    assert(headers.get('authorization') === 'Bearer server-key', 'the model key stays on the request to the model');
    assert(!String(init?.body).includes('server-key'), 'the model key must not be copied into the prompt');
    return new Response(
      JSON.stringify({
        choices: [
          {
            message: {
              content: '{"action":"hold","symbol":"SPY","amount":0,"rationale":"Wait.","confidence":0.2}',
            },
          },
        ],
      }),
      { status: 200 },
    );
  },
});
assert(answered.status === 200 && answered.json.proposal?.action === 'hold', 'the proxy should return the paper proposal');
}

runLiveCases()
  .then(() => {
    console.log('ai coach checks passed');
  })
  .catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
