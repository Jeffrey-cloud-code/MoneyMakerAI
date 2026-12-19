import { usd } from '@/lib/format';
import { SLEEVE_BY_ID, SLEEVES, STEP_SIZE, TARGETS } from '@/lib/sleeves';
import { placePaperTrade, portfolioValue, runExplicitCheck, roundMoney } from '@/lib/simulation';
import type { CoachMode, Decision, Portfolio, SleeveId } from '@/lib/types';

export type CoachAction = 'buy' | 'sell' | 'hold';

export interface CoachProposal {
  action: CoachAction;
  symbol: string;
  amount: number;
  rationale: string;
  confidence: number;
}

export interface CoachLimits {
  maxTradeDollars: number;
  minCashDollars: number;
  maxWeightBySymbol: Record<string, number>;
}

export type CoachRun = {
  mode: CoachMode;
  portfolio: Portfolio;
  note: string;
};

const MIN_TRADE = 25;

export function backendUrlFromEnv(): string {
  return normalizeBackendUrl(process.env.EXPO_PUBLIC_AI_BACKEND_URL ?? '');
}

export function backendTokenFromEnv(): string {
  return (process.env.EXPO_PUBLIC_AI_BACKEND_TOKEN ?? '').trim();
}

/** Turn a pasted host or /api/coach URL into the origin the app calls. */
export function normalizeBackendUrl(input: string): string {
  let url = input.trim();
  if (!url) return '';
  url = url.replace(/\/+$/, '');
  url = url.replace(/\/api\/coach$/i, '');
  url = url.replace(/\/api\/health$/i, '');
  return url;
}

function browserOrigin(): string {
  const scope = globalThis as typeof globalThis & {
    window?: { location?: { origin?: string } };
    document?: unknown;
  };
  if (scope.window == null || scope.document == null) return '';
  const origin = scope.window.location?.origin ?? '';
  if (!/^https?:\/\//i.test(origin)) return '';
  return origin;
}

/**
 * A typed Coach URL wins. Then a build-time URL. On the website, a blank URL
 * uses this same address so the page and /api/coach stay together.
 */
export function resolveBackendUrl(savedUrl: string | undefined): string {
  const saved = normalizeBackendUrl(savedUrl ?? '');
  if (saved) return saved;
  const fromEnv = backendUrlFromEnv();
  if (fromEnv) return fromEnv;
  return browserOrigin();
}

export function coachStatusLabel(mode: CoachMode | undefined, url: string, keyConfigured?: boolean | null): string {
  if (!url || mode === 'rules' || keyConfigured === false) return 'Built-in Rules Coach';
  return 'Live AI';
}

export function coachLimits(portfolio: Portfolio): CoachLimits {
  const total = portfolioValue(portfolio.holdings, portfolio.prices);
  const step = STEP_SIZE[portfolio.guardrails.automationFreedom];
  const targets = TARGETS[portfolio.guardrails.riskLevel];
  const maxWeightBySymbol: Record<string, number> = {};
  for (const sleeve of SLEEVES) {
    const target = targets[sleeve.id];
    maxWeightBySymbol[sleeve.ticker] = target === 0 ? 0 : Math.min(0.45, target + 0.1);
  }
  return {
    maxTradeDollars: roundMoney(total * step),
    minCashDollars: roundMoney(total * targets.MCSH * 0.5),
    maxWeightBySymbol,
  };
}

export function buildCoachPayload(portfolio: Portfolio, monthlyGoal: number) {
  const limits = coachLimits(portfolio);
  const total = portfolioValue(portfolio.holdings, portfolio.prices);
  const positions = SLEEVES.map((sleeve) => {
    const holding = portfolio.holdings.find((item) => item.sleeveId === sleeve.id);
    const price = portfolio.prices[sleeve.id] ?? sleeve.startPrice;
    const shares = holding?.shares ?? 0;
    const value = shares * price;
    return {
      symbol: sleeve.ticker,
      name: sleeve.name,
      shares: roundMoney(shares * 10000) / 10000,
      price: roundMoney(price * 100) / 100,
      value: roundMoney(value),
      weight: total > 0 ? value / total : 0,
    };
  });
  const closes: Record<string, number> = {};
  for (const sleeve of SLEEVES) {
    closes[sleeve.ticker] = portfolio.prices[sleeve.id] ?? sleeve.startPrice;
  }
  return {
    paperOnly: true,
    portfolio: {
      value: roundMoney(total),
      positions,
    },
    closes,
    goal: {
      monthlyIncome: monthlyGoal,
      timeframe: portfolio.timeframe,
    },
    guardrails: {
      riskLevel: portfolio.guardrails.riskLevel,
      automationFreedom: portfolio.guardrails.automationFreedom,
      dailyAdjustmentLimit: portfolio.guardrails.dailyAdjustmentLimit,
      adjustmentsUsed: portfolio.adjustmentsOnDay,
      maxTradeDollars: limits.maxTradeDollars,
      minCashDollars: limits.minCashDollars,
      paused: portfolio.paused,
    },
  };
}

export function parseCoachResponse(body: unknown): CoachProposal | null {
  if (!body || typeof body !== 'object') return null;
  const record = body as { proposal?: unknown };
  const source = record.proposal ?? body;
  if (!source || typeof source !== 'object') return null;
  const raw = source as Record<string, unknown>;
  if (raw.realOrder === true || raw.live === true || raw.broker === true) return null;
  const actionText = typeof raw.action === 'string' ? raw.action.trim().toLowerCase() : '';
  if (actionText !== 'buy' && actionText !== 'sell' && actionText !== 'hold') return null;
  const symbol = typeof raw.symbol === 'string' ? raw.symbol.trim().toUpperCase() : '';
  const amount = typeof raw.amount === 'number' ? raw.amount : Number(raw.amount);
  const confidenceRaw = typeof raw.confidence === 'number' ? raw.confidence : Number(raw.confidence);
  const rationale = typeof raw.rationale === 'string' ? raw.rationale.trim().slice(0, 600) : '';
  if (!Number.isFinite(amount) || amount < 0) return null;
  const confidence = Number.isFinite(confidenceRaw) ? Math.min(1, Math.max(0, confidenceRaw)) : 0.5;
  return {
    action: actionText,
    symbol,
    amount: roundMoney(amount),
    rationale: rationale || 'No explanation was returned.',
    confidence,
  };
}

export type ProposalCheck =
  | { ok: true; proposal: CoachProposal; sleeveId: SleeveId | null }
  | { ok: false; reason: string };

export function validateAiProposal(portfolio: Portfolio, proposal: CoachProposal): ProposalCheck {
  if (proposal.action === 'hold' || proposal.amount === 0) {
    return {
      ok: true,
      sleeveId: null,
      proposal: { ...proposal, action: 'hold', amount: 0 },
    };
  }
  const sleeve = SLEEVES.find((item) => item.ticker === proposal.symbol);
  if (!sleeve || sleeve.id === 'MCSH') {
    return { ok: false, reason: `${proposal.symbol || 'That symbol'} is not one of the paper ETFs.` };
  }
  if (portfolio.paused) {
    return { ok: false, reason: 'Automation is paused, so the live idea was not applied.' };
  }
  const cap = portfolio.guardrails.dailyAdjustmentLimit;
  if (cap != null && portfolio.adjustmentsOnDay >= cap) {
    return { ok: false, reason: `The daily cap of ${cap} is already used on this close.` };
  }
  if (proposal.amount < MIN_TRADE) {
    return { ok: false, reason: `The paper trade is below the $${MIN_TRADE} minimum.` };
  }
  const limits = coachLimits(portfolio);
  if (proposal.amount > limits.maxTradeDollars + 0.5) {
    return {
      ok: false,
      reason: `The idea asks for ${usd(proposal.amount)}, above the ${usd(limits.maxTradeDollars)} step your freedom setting allows.`,
    };
  }
  const total = portfolioValue(portfolio.holdings, portfolio.prices);
  const holding = portfolio.holdings.find((item) => item.sleeveId === sleeve.id);
  const price = portfolio.prices[sleeve.id] ?? sleeve.startPrice;
  const sleeveValue = (holding?.shares ?? 0) * price;
  const cashHolding = portfolio.holdings.find((item) => item.sleeveId === 'MCSH');
  const cash = (cashHolding?.shares ?? 0) * (portfolio.prices.MCSH ?? SLEEVE_BY_ID.MCSH.startPrice);
  if (proposal.action === 'sell' && sleeveValue + 0.5 < proposal.amount) {
    return { ok: false, reason: `The book does not hold ${usd(proposal.amount)} of ${sleeve.ticker}.` };
  }
  if (proposal.action === 'buy') {
    if (cash + 0.5 < proposal.amount) {
      return { ok: false, reason: 'The paper cash reserve cannot cover that buy.' };
    }
    if (cash - proposal.amount + 0.5 < limits.minCashDollars) {
      return {
        ok: false,
        reason: `That buy would leave less than the ${usd(limits.minCashDollars)} cash reserve.`,
      };
    }
    const nextWeight = total > 0 ? (sleeveValue + proposal.amount) / total : 1;
    const maxWeight = limits.maxWeightBySymbol[sleeve.ticker] ?? 0;
    if (nextWeight > maxWeight + 0.001) {
      return {
        ok: false,
        reason: `That buy would put ${sleeve.ticker} past the position limit for this risk mix.`,
      };
    }
  }
  return { ok: true, proposal, sleeveId: sleeve.id };
}

type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

export async function requestCoachProposal(
  baseUrl: string,
  token: string,
  payload: unknown,
  fetchImpl: FetchLike = fetch,
): Promise<CoachProposal> {
  const response = await fetchImpl(`${normalizeBackendUrl(baseUrl)}/api/coach`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    let fallback = false;
    try {
      const errorBody = (await response.json()) as { fallback?: unknown };
      fallback = errorBody?.fallback === 'rules';
    } catch {
      fallback = false;
    }
    if (fallback) {
      const error = new Error('The coach server has no model key yet.');
      error.name = 'CoachRulesFallback';
      throw error;
    }
    throw new Error(`Coach backend answered ${response.status}.`);
  }
  const body: unknown = await response.json();
  const proposal = parseCoachResponse(body);
  if (!proposal) {
    throw new Error('Coach backend did not return a paper-trade proposal.');
  }
  return proposal;
}

export async function testBackendConnection(
  baseUrl: string,
  token: string,
  fetchImpl: FetchLike = fetch,
): Promise<{ ok: boolean; message: string; keyConfigured?: boolean }> {
  const url = normalizeBackendUrl(baseUrl);
  if (!url) {
    return { ok: false, message: 'Add a coach URL first. This app is using the built-in rules.' };
  }
  try {
    const response = await fetchImpl(`${url}/api/health`, {
      method: 'GET',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!response.ok) {
      return { ok: false, message: `The coach URL answered ${response.status}.` };
    }
    const body = (await response.json()) as { ok?: boolean; provider?: string; keyConfigured?: boolean };
    if (body.ok !== true) {
      return { ok: false, message: 'The coach URL answered, but it is not ready.' };
    }
    if (body.keyConfigured === false) {
      return {
        ok: true,
        keyConfigured: false,
        message:
          'The coach server is up, but no model key is configured yet. Paper checks will use the Built-in Rules Coach until a key is added. No real orders are sent.',
      };
    }
    const provider = body.provider ? ` Provider: ${body.provider}.` : '';
    return {
      ok: true,
      keyConfigured: body.keyConfigured,
      message: `Connected.${provider} The model key stays on that server.`,
    };
  } catch {
    return { ok: false, message: 'Could not reach that coach URL.' };
  }
}

function noteDecision(portfolio: Portfolio, title: string, reason: string, kind: Decision['kind']): Portfolio {
  return {
    ...portfolio,
    decisions: [
      ...portfolio.decisions,
      {
        id: `${portfolio.lastMarketDay}-coach-${Date.now()}`,
        at: portfolio.lastMarketDay,
        title,
        reason,
        impactPct: null,
        kind,
      },
    ],
  };
}

function fallbackToRules(portfolio: Portfolio, reason: string): CoachRun {
  const checked = runExplicitCheck(portfolio);
  return {
    mode: 'rules',
    portfolio: noteDecision(checked, 'Built-in rules coach', reason, 'settings'),
    note: 'Built-in Rules Coach',
  };
}

/** Ask the live coach when a URL is set. Otherwise, or if that call fails, run the rules. */
export async function decideCoach(input: {
  url: string;
  token: string;
  portfolio: Portfolio;
  monthlyGoal: number;
  fetchImpl?: FetchLike;
}): Promise<CoachRun> {
  const url = normalizeBackendUrl(input.url);
  if (!url) {
    return fallbackToRules(
      input.portfolio,
      'No coach URL is set, so the built-in rules ran this check. No broker order was sent.',
    );
  }
  let proposal: CoachProposal;
  try {
    proposal = await requestCoachProposal(
      url,
      input.token,
      buildCoachPayload(input.portfolio, input.monthlyGoal),
      input.fetchImpl,
    );
  } catch (error) {
    const missingKey = error instanceof Error && error.name === 'CoachRulesFallback';
    return fallbackToRules(
      input.portfolio,
      missingKey
        ? 'No model key is configured on the coach server yet, so the built-in rules ran this check. No broker order was sent.'
        : 'The live coach did not answer, so the built-in rules ran this check. No broker order was sent.',
    );
  }
  const checked = validateAiProposal(input.portfolio, proposal);
  if (!checked.ok) {
    return fallbackToRules(
      input.portfolio,
      `The live idea was blocked: ${checked.reason} The built-in rules ran instead. No broker order was sent.`,
    );
  }
  if (checked.proposal.action === 'hold' || !checked.sleeveId) {
    return {
      mode: 'live',
      portfolio: noteDecision(
        input.portfolio,
        'Live AI held',
        `${checked.proposal.rationale} Confidence ${checked.proposal.confidence.toFixed(2)}. No paper trade was filled, and no broker order was sent.`,
        'settings',
      ),
      note: 'Live AI held. No paper trade.',
    };
  }
  const applied = placePaperTrade(
    input.portfolio,
    checked.sleeveId,
    checked.proposal.action,
    checked.proposal.amount,
  );
  if (!applied.ok) {
    return fallbackToRules(
      input.portfolio,
      `The live idea was not filled: ${applied.message} The built-in rules ran instead. No broker order was sent.`,
    );
  }
  const decisions = applied.portfolio.decisions.slice();
  const last = decisions[decisions.length - 1];
  if (last) {
    const verb = checked.proposal.action === 'buy' ? 'bought' : 'sold';
    decisions[decisions.length - 1] = {
      ...last,
      title: `Live AI ${verb} ${checked.proposal.symbol}`,
      reason: `${checked.proposal.rationale} Paper ${checked.proposal.action} of ${usd(checked.proposal.amount)} of ${checked.proposal.symbol}. Guardrails allowed it. Confidence ${checked.proposal.confidence.toFixed(2)}. No broker order was sent.`,
    };
  }
  return {
    mode: 'live',
    portfolio: { ...applied.portfolio, decisions },
    note: `Live AI ${checked.proposal.action} of ${usd(checked.proposal.amount)} ${checked.proposal.symbol}. Paper only.`,
  };
}
