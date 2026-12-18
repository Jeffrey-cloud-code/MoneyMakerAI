/**
 * Paper portfolio engine.
 *
 * Nothing in this file talks to a bank, a brokerage, or the internet.
 * Prices are a seeded random walk: the same seed always makes the same path.
 *
 * The coach is a short list of rules:
 * 1. Each sleeve has a target weight for the risk level you picked.
 * 2. On a check day, if a sleeve is farther from its target than the freedom
 *    band allows, move a small step of the portfolio toward it.
 * 3. Stop when the daily adjustment limit is used up, and write that down.
 */
import { cad, freedomLabel, nextWeekday, previousWeekday, riskLabel, timeframeLabel, toISODate, weekdaySeriesEnding } from '@/lib/format';
import { DRIFT_BAND, SLEEVES, SLEEVE_BY_ID, STEP_SIZE, TARGETS } from '@/lib/sleeves';
import type { AutomationFreedom, Decision, Guardrails, Holding, PlanDraft, Portfolio, RiskLevel, SleeveId, Snapshot, Timeframe } from '@/lib/types';

export const STARTING_BALANCE = 10_000;
export const HISTORY_SESSIONS = 45;
const MIN_TRADE = 25;

export type PriceBook = Record<SleeveId, number>;

export interface SessionResult {
  holdings: Holding[];
  prices: PriceBook;
  decisions: Decision[];
  value: number;
  adjustments: number;
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function normalFromSeed(seed: number): number {
  const random = mulberry32(seed);
  const u1 = Math.max(random(), 1e-7);
  const u2 = random();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

export function startPrices(): PriceBook {
  const prices = {} as PriceBook;
  for (const sleeve of SLEEVES) {
    prices[sleeve.id] = sleeve.startPrice;
  }
  return prices;
}

export function roundMoney(amount: number): number {
  return Math.round(amount * 100) / 100;
}

export function portfolioValue(holdings: Holding[], prices: PriceBook): number {
  return holdings.reduce((sum, holding) => sum + holding.shares * prices[holding.sleeveId], 0);
}

function cloneHoldings(holdings: Holding[]): Holding[] {
  return holdings.map((holding) => ({ ...holding }));
}

function weightOf(holdings: Holding[], prices: PriceBook, total: number): Record<SleeveId, number> {
  const weights = {} as Record<SleeveId, number>;
  for (const holding of holdings) {
    weights[holding.sleeveId] = total > 0 ? (holding.shares * prices[holding.sleeveId]) / total : 0;
  }
  return weights;
}

export function allocate(amount: number, risk: RiskLevel): { holdings: Holding[]; prices: PriceBook } {
  const prices = startPrices();
  let spent = 0;
  const holdings = SLEEVES.map((sleeve, index) => {
    const isLast = index === SLEEVES.length - 1;
    const dollars = isLast ? roundMoney(amount - spent) : roundMoney(amount * TARGETS[risk][sleeve.id]);
    spent = roundMoney(spent + dollars);
    return {
      sleeveId: sleeve.id,
      shares: prices[sleeve.id] === 0 ? 0 : dollars / prices[sleeve.id],
    };
  });
  return { holdings, prices };
}

function nextPrices(prices: PriceBook, dayIndex: number, seed: number): PriceBook {
  const next = { ...prices };
  SLEEVES.forEach((sleeve, index) => {
    const shock = normalFromSeed((seed + dayIndex * 10007 + index * 97) >>> 0);
    const raw = sleeve.dailyDrift + sleeve.dailyVol * shock;
    const limit = Math.abs(sleeve.dailyDrift) + sleeve.dailyVol * 3;
    const change = Math.max(-limit, Math.min(limit, raw));
    next[sleeve.id] = Math.max(0.25, prices[sleeve.id] * (1 + change));
  });
  return next;
}

function isCheckDay(dayIndex: number, timeframe: Timeframe): boolean {
  if (timeframe === 'daily') return true;
  const period = timeframe === 'weekly' ? 5 : 21;
  return dayIndex % period === 0;
}

function applyTrade(holdings: Holding[], prices: PriceBook, sourceId: SleeveId, destId: SleeveId, dollars: number): number {
  const source = holdings.find((holding) => holding.sleeveId === sourceId);
  const dest = holdings.find((holding) => holding.sleeveId === destId);
  if (!source || !dest) return 0;
  const sourceValue = source.shares * prices[sourceId];
  const actual = Math.min(dollars, Math.max(0, sourceValue - 1));
  if (actual < MIN_TRADE) return 0;
  source.shares -= actual / prices[sourceId];
  dest.shares += actual / prices[destId];
  return actual;
}

export function simulateSession(input: {
  holdings: Holding[];
  prices: PriceBook;
  dayIndex: number;
  date: string;
  seed: number;
  guardrails: Guardrails;
  timeframe: Timeframe;
  paused: boolean;
  /** Use the prices passed in. Real closes take this path. The practice walk does not. */
  skipWalk?: boolean;
  marketPrices?: boolean;
  /** Write a note when a check finds nothing to trade. Explicit checks only. */
  noteIfIdle?: boolean;
  /** Jeffrey asked for a check, so ignore the daily/weekly/monthly calendar. */
  forceCheck?: boolean;
  /** Trades already used on this close. The cap includes them. */
  adjustmentsAlready?: number;
}): SessionResult {
  if (input.paused) {
    return {
      holdings: input.holdings,
      prices: input.prices,
      decisions: [],
      value: portfolioValue(input.holdings, input.prices),
      adjustments: 0,
    };
  }

  const prices = input.skipWalk ? input.prices : nextPrices(input.prices, input.dayIndex, input.seed);
  const holdings = cloneHoldings(input.holdings);

  if (!input.forceCheck && !isCheckDay(input.dayIndex, input.timeframe)) {
    return {
      holdings,
      prices,
      decisions: [],
      value: portfolioValue(holdings, prices),
      adjustments: 0,
    };
  }

  const targets = TARGETS[input.guardrails.riskLevel];
  const band = DRIFT_BAND[input.guardrails.automationFreedom];
  const step = STEP_SIZE[input.guardrails.automationFreedom];
  const numericCap = input.guardrails.dailyAdjustmentLimit;
  const cap = Math.min(numericCap ?? SLEEVES.length, SLEEVES.length);
  const decisions: Decision[] = [];
  let adjustments = input.adjustmentsAlready ?? 0;
  const adjustmentsAtStart = adjustments;

  while (adjustments < cap) {
    const total = portfolioValue(holdings, prices);
    const weights = weightOf(holdings, prices, total);
    let under: { id: SleeveId; gap: number } | null = null;
    let over: { id: SleeveId; gap: number } | null = null;

    for (const sleeve of SLEEVES) {
      const shortfall = targets[sleeve.id] - weights[sleeve.id];
      if (shortfall > band && (!under || shortfall > under.gap)) {
        under = { id: sleeve.id, gap: shortfall };
      }
      const excess = weights[sleeve.id] - targets[sleeve.id];
      if (excess > 0.005 && (!over || excess > over.gap)) {
        over = { id: sleeve.id, gap: excess };
      }
    }

    if (!under || !over || under.id === over.id) break;

    const moveWeight = Math.min(under.gap, over.gap, step);
    const dollars = moveWeight * total;
    if (dollars < MIN_TRADE) break;

    const sold = applyTrade(holdings, prices, over.id, under.id, dollars);
    if (sold < MIN_TRADE) break;

    adjustments += 1;
    const dest = SLEEVE_BY_ID[under.id];
    const source = SLEEVE_BY_ID[over.id];
    const destName = input.marketPrices ? `${dest.name} (${dest.ticker})` : dest.name;
    const sourceName = input.marketPrices ? `${source.name} (${source.ticker})` : source.name;
    const capSentence =
      numericCap == null
        ? `This was paper move ${adjustments}. No fixed daily cap is set, so each sleeve can be touched once this session.`
        : `This was paper adjustment ${adjustments} of ${numericCap} allowed today.`;

    decisions.push({
      id: `${input.date}-adjust-${adjustments}-${dest.id}`,
      at: input.date,
      title: `Reallocated funds to ${dest.name}`,
      reason: `The ${destName} sleeve was short of the ${riskLabel(input.guardrails.riskLevel)} target by ${(under.gap * 100).toFixed(1)}% of the portfolio. The coach moved ${cad(sold)} from ${sourceName}, which held more than its target. One trade can move about ${(step * 100).toFixed(0)}% of the portfolio. ${capSentence}${input.marketPrices ? ' Prices are ETF closes. No broker order was sent.' : ''}`,
      impactPct: (sold / total) * 100,
      kind: 'adjust',
    });
  }

  const capLimit = input.guardrails.dailyAdjustmentLimit;
  if (
    input.noteIfIdle &&
    adjustments === adjustmentsAtStart &&
    (capLimit == null || adjustments < capLimit) &&
    !decisions.some((decision) => decision.kind === 'adjust')
  ) {
    decisions.push({
      id: `${input.date}-idle-${Date.now()}`,
      at: input.date,
      title: 'Checked the mix',
      reason: 'Every ETF was inside your freedom band, so the coach made no paper trade. The daily cap was not used.',
      impactPct: null,
      kind: 'settings',
    });
  }

  if (numericCap != null && adjustments >= cap) {
    const total = portfolioValue(holdings, prices);
    const weights = weightOf(holdings, prices, total);
    let remaining: { id: SleeveId; gap: number } | null = null;
    for (const sleeve of SLEEVES) {
      const shortfall = targets[sleeve.id] - weights[sleeve.id];
      if (shortfall > band && (!remaining || shortfall > remaining.gap)) {
        remaining = { id: sleeve.id, gap: shortfall };
      }
    }
    if (remaining) {
      const dest = SLEEVE_BY_ID[remaining.id];
      decisions.push({
        id: `${input.date}-blocked-${dest.id}`,
        at: input.date,
        title: 'Held off — daily adjustment limit reached',
        reason: `The ${dest.name} sleeve is still short of the ${riskLabel(input.guardrails.riskLevel)} target by ${(remaining.gap * 100).toFixed(1)}% of the portfolio. ${numericCap} paper adjustment${numericCap === 1 ? '' : 's'} were already used today, so the coach stopped. Your daily limit held.`,
        impactPct: null,
        kind: 'blocked',
      });
    }
  }

  return {
    holdings,
    prices,
    decisions,
    value: portfolioValue(holdings, prices),
    adjustments,
  };
}

export function createPortfolio(draft: PlanDraft, now = new Date()): Portfolio {
  const timeframe: Timeframe = draft.timeframe ?? 'weekly';
  const guardrails: Guardrails = { ...draft.guardrails };
  const seed = now.getTime() >>> 0;
  const dates = weekdaySeriesEnding(now, HISTORY_SESSIONS + 1);
  const opened = allocate(STARTING_BALANCE, guardrails.riskLevel);
  const decisions: Decision[] = [
    {
      id: `${dates[0]}-open`,
      at: dates[0],
      title: 'Opened the paper portfolio',
      reason: `${cad(STARTING_BALANCE)} was split across seven fictional sleeves using the ${riskLabel(guardrails.riskLevel)} mix. Nothing was sent to a bank or a brokerage.`,
      impactPct: null,
      kind: 'settings',
    },
  ];
  const history: Snapshot[] = [{ at: dates[0], value: STARTING_BALANCE }];
  let holdings = opened.holdings;
  let prices = opened.prices;
  let adjustmentsOnDay = 0;

  for (let dayIndex = 1; dayIndex < dates.length; dayIndex += 1) {
    const step = simulateSession({
      holdings,
      prices,
      dayIndex,
      date: dates[dayIndex],
      seed,
      guardrails,
      timeframe,
      paused: false,
    });
    holdings = step.holdings;
    prices = step.prices;
    decisions.push(...step.decisions);
    history.push({ at: dates[dayIndex], value: roundMoney(step.value) });
    adjustmentsOnDay = step.adjustments;
  }

  return {
    holdings,
    prices,
    decisions,
    history,
    adjustmentsOnDay,
    lastMarketDay: dates[dates.length - 1],
    dayIndex: dates.length - 1,
    paused: false,
    seed,
    startedAt: now.toISOString(),
    guardrails,
    timeframe,
  };
}

export function advanceSession(portfolio: Portfolio): Portfolio {
  if (portfolio.paused) return portfolio;
  const date = nextWeekday(portfolio.lastMarketDay);
  const dayIndex = portfolio.dayIndex + 1;
  const step = simulateSession({
    holdings: portfolio.holdings,
    prices: portfolio.prices,
    dayIndex,
    date,
    seed: portfolio.seed,
    guardrails: portfolio.guardrails,
    timeframe: portfolio.timeframe,
    paused: false,
  });
  return {
    ...portfolio,
    holdings: step.holdings,
    prices: step.prices,
    decisions: [...portfolio.decisions, ...step.decisions],
    history: [...portfolio.history, { at: date, value: roundMoney(step.value) }],
    adjustmentsOnDay: step.adjustments,
    lastMarketDay: date,
    dayIndex,
  };
}

/** Catch the book up by at most a few sessions when the phone was closed. */
export function catchUpSessions(portfolio: Portfolio, today = new Date(), maxSteps = 5): Portfolio {
  if (portfolio.paused || portfolio.quoteSource) return portfolio;
  const effectiveToday = toISODate(previousWeekday(today));
  let next = portfolio;
  let steps = 0;
  while (next.lastMarketDay < effectiveToday && steps < maxSteps) {
    const advanced = advanceSession(next);
    if (advanced === next) break;
    next = advanced;
    steps += 1;
  }
  return next;
}

export function projectedMonthlyIncome(risk: RiskLevel, balance = STARTING_BALANCE): number {
  return SLEEVES.reduce((sum, sleeve) => sum + (balance * TARGETS[risk][sleeve.id] * sleeve.annualYield) / 12, 0);
}

export function incomeRange(balance = STARTING_BALANCE): { low: number; high: number } {
  const values = (['conservative', 'balanced', 'aggressive'] as RiskLevel[]).map((risk) =>
    projectedMonthlyIncome(risk, balance),
  );
  return { low: Math.min(...values), high: Math.max(...values) };
}

export function goalAnnualPace(monthlyGoal: number, balance = STARTING_BALANCE): number {
  if (balance <= 0) return 0;
  return (monthlyGoal * 12) / balance;
}

export interface SleeveSnapshot {
  id: SleeveId;
  ticker: string;
  name: string;
  color: string;
  blurb: string;
  price: number;
  shares: number;
  value: number;
  weight: number;
  target: number;
}

export function sleeveSnapshots(portfolio: Portfolio): SleeveSnapshot[] {
  const total = portfolioValue(portfolio.holdings, portfolio.prices);
  const targets = TARGETS[portfolio.guardrails.riskLevel];
  return SLEEVES.map((sleeve) => {
    const holding = portfolio.holdings.find((item) => item.sleeveId === sleeve.id);
    const value = holding ? holding.shares * portfolio.prices[sleeve.id] : 0;
    return {
      id: sleeve.id,
      ticker: sleeve.ticker,
      name: sleeve.name,
      color: sleeve.color,
      blurb: sleeve.blurb,
      price: portfolio.prices[sleeve.id] ?? sleeve.startPrice,
      shares: holding?.shares ?? 0,
      value,
      weight: total > 0 ? value / total : 0,
      target: targets[sleeve.id],
    };
  });
}

export interface PortfolioStats {
  value: number;
  returnPct: number;
  monthlyIncome: number;
  adjustmentsToday: number;
  totalAdjustments: number;
  blocked: number;
  averageTradeSizePct: number;
}

export function portfolioStats(portfolio: Portfolio): PortfolioStats {
  const value = portfolioValue(portfolio.holdings, portfolio.prices);
  const adjustments = portfolio.decisions.filter((decision) => decision.kind === 'adjust');
  const averageTradeSizePct =
    adjustments.length === 0
      ? 0
      : adjustments.reduce((sum, decision) => sum + (decision.impactPct ?? 0), 0) / adjustments.length;
  const monthlyIncome = portfolio.holdings.reduce((sum, holding) => {
    const sleeve = SLEEVE_BY_ID[holding.sleeveId];
    const valueOfSleeve = holding.shares * portfolio.prices[holding.sleeveId];
    return sum + (valueOfSleeve * sleeve.annualYield) / 12;
  }, 0);

  return {
    value,
    returnPct: ((value - STARTING_BALANCE) / STARTING_BALANCE) * 100,
    monthlyIncome,
    adjustmentsToday: portfolio.adjustmentsOnDay,
    totalAdjustments: adjustments.length,
    blocked: portfolio.decisions.filter((decision) => decision.kind === 'blocked').length,
    averageTradeSizePct,
  };
}

export function sessionsUntilNextCheck(dayIndex: number, timeframe: Timeframe): number {
  if (timeframe === 'daily') return 1;
  const period = timeframe === 'weekly' ? 5 : 21;
  const remainder = dayIndex % period;
  return remainder === 0 ? period : period - remainder;
}

export function lastSessionWasCheck(dayIndex: number, timeframe: Timeframe): boolean {
  if (timeframe === 'daily') return true;
  const period = timeframe === 'weekly' ? 5 : 21;
  return dayIndex % period === 0;
}

export function rulesSummary(guardrails: Guardrails, timeframe: Timeframe): string {
  const band = (DRIFT_BAND[guardrails.automationFreedom] * 100).toFixed(1);
  const step = (STEP_SIZE[guardrails.automationFreedom] * 100).toFixed(0);
  const cap =
    guardrails.dailyAdjustmentLimit == null
      ? 'each sleeve once per session'
      : `${guardrails.dailyAdjustmentLimit} per session`;
  return `${riskLabel(guardrails.riskLevel)} mix. ${freedomLabel(guardrails.automationFreedom)} freedom trades when a sleeve is more than ${band} points off target, and moves about ${step}% of the portfolio at a time. Daily cap: ${cap}. Checks: ${timeframeLabel(timeframe).toLowerCase()}.`;
}

export function describeSettingsChange(
  previous: { guardrails: Guardrails; timeframe: Timeframe },
  next: { guardrails: Guardrails; timeframe: Timeframe },
  date: string,
): Decision | null {
  const same =
    previous.timeframe === next.timeframe &&
    previous.guardrails.riskLevel === next.guardrails.riskLevel &&
    previous.guardrails.automationFreedom === next.guardrails.automationFreedom &&
    previous.guardrails.dailyAdjustmentLimit === next.guardrails.dailyAdjustmentLimit;
  if (same) return null;
  const cap =
    next.guardrails.dailyAdjustmentLimit == null
      ? 'no fixed daily cap'
      : `${next.guardrails.dailyAdjustmentLimit} adjustment${next.guardrails.dailyAdjustmentLimit === 1 ? '' : 's'} per session`;
  return {
    id: `${date}-settings-${Date.now()}`,
    at: date,
    title: 'Guardrails updated',
    reason: `Risk is now ${riskLabel(next.guardrails.riskLevel)}. Automation freedom is ${freedomLabel(next.guardrails.automationFreedom)}. Daily limit is ${cap}. Mix checks are ${timeframeLabel(next.timeframe).toLowerCase()}. The next paper session walks toward this mix one allowed step at a time. No real account was changed.`,
    impactPct: null,
    kind: 'settings',
  };
}

export function outsideBand(weight: number, target: number, freedom: AutomationFreedom): boolean {
  return Math.abs(weight - target) > DRIFT_BAND[freedom] + 0.001;
}

export interface CloseBar {
  date: string;
  prices: PriceBook;
}

export function alignCloses(series: Record<SleeveId, [string, number][]>): CloseBar[] {
  const dates = new Set(series.MMKT.map(([date]) => date));
  for (const sleeve of SLEEVES) {
    const have = new Set(series[sleeve.id].map(([date]) => date));
    for (const date of [...dates]) {
      if (!have.has(date)) dates.delete(date);
    }
  }
  return [...dates].sort().map((date) => {
    const prices = {} as PriceBook;
    for (const sleeve of SLEEVES) {
      const row = series[sleeve.id].find(([day]) => day === date);
      prices[sleeve.id] = row ? row[1] : sleeve.startPrice;
    }
    return { date, prices };
  });
}

function allocateAt(amount: number, risk: RiskLevel, prices: PriceBook): Holding[] {
  let spent = 0;
  return SLEEVES.map((sleeve, index) => {
    const isLast = index === SLEEVES.length - 1;
    const dollars = isLast ? roundMoney(amount - spent) : roundMoney(amount * TARGETS[risk][sleeve.id]);
    spent = roundMoney(spent + dollars);
    const price = prices[sleeve.id] || sleeve.startPrice;
    return { sleeveId: sleeve.id, shares: price === 0 ? 0 : dollars / price };
  });
}

/** Replay the coach over real daily closes. Does not invent prices. */
export function createPortfolioFromCloses(
  draft: PlanDraft,
  bars: CloseBar[],
  meta: { source: 'yahoo' | 'sample'; asOf: string },
  now = new Date(),
): Portfolio {
  const timeframe: Timeframe = draft.timeframe ?? 'weekly';
  const guardrails: Guardrails = { ...draft.guardrails };
  const window = bars.slice(-1 * (HISTORY_SESSIONS + 1));
  const firstBar = window[0];
  if (!firstBar) {
    return createPortfolio(draft, now);
  }
  const names = SLEEVES.map((sleeve) => `${sleeve.ticker}`).join(', ');
  const decisions: Decision[] = [
    {
      id: `${firstBar.date}-open`,
      at: firstBar.date,
      title: 'Opened the paper portfolio',
      reason: `${cad(STARTING_BALANCE)} in paper US dollars was split across ${names} using the ${riskLabel(guardrails.riskLevel)} mix. Prices are daily ETF closes. Nothing was sent to a brokerage.`,
      impactPct: null,
      kind: 'settings',
    },
  ];
  let holdings = allocateAt(STARTING_BALANCE, guardrails.riskLevel, firstBar.prices);
  let prices = firstBar.prices;
  const history: Snapshot[] = [{ at: firstBar.date, value: roundMoney(portfolioValue(holdings, prices)) }];
  let adjustmentsOnDay = 0;
  for (let index = 1; index < window.length; index += 1) {
    const bar = window[index];
    const step = simulateSession({
      holdings,
      prices: bar.prices,
      dayIndex: index,
      date: bar.date,
      seed: 1,
      guardrails,
      timeframe,
      paused: false,
      skipWalk: true,
      marketPrices: true,
    });
    holdings = step.holdings;
    prices = step.prices;
    decisions.push(...step.decisions);
    history.push({ at: bar.date, value: roundMoney(step.value) });
    adjustmentsOnDay = step.adjustments;
  }
  const last = window[window.length - 1];
  return {
    holdings,
    prices,
    decisions,
    history,
    adjustmentsOnDay,
    lastMarketDay: last.date,
    dayIndex: window.length - 1,
    paused: false,
    seed: 1,
    startedAt: now.toISOString(),
    guardrails,
    timeframe,
    quoteSource: meta.source,
    quoteAsOf: meta.asOf || last.date,
  };
}

export function applyNewCloses(portfolio: Portfolio, bars: CloseBar[], source: 'yahoo' | 'sample'): Portfolio {
  if (source === 'sample' && portfolio.quoteSource === 'yahoo') return portfolio;
  const fresh = bars.filter((bar) => bar.date > portfolio.lastMarketDay);
  if (fresh.length === 0) {
    const latest = bars[bars.length - 1];
    if (!latest) return portfolio;
    return { ...portfolio, prices: latest.prices, quoteSource: source, quoteAsOf: latest.date };
  }
  let next = portfolio;
  for (const bar of fresh.slice(0, 5)) {
    const dayIndex = next.dayIndex + 1;
    const step = simulateSession({
      holdings: next.holdings,
      prices: bar.prices,
      dayIndex,
      date: bar.date,
      seed: next.seed,
      guardrails: next.guardrails,
      timeframe: next.timeframe,
      paused: next.paused,
      skipWalk: true,
      marketPrices: true,
    });
    next = {
      ...next,
      holdings: step.holdings,
      prices: step.prices,
      decisions: [...next.decisions, ...step.decisions],
      history: [...next.history, { at: bar.date, value: roundMoney(step.value) }],
      adjustmentsOnDay: step.adjustments,
      lastMarketDay: bar.date,
      dayIndex,
      quoteSource: source,
      quoteAsOf: bar.date,
    };
  }
  return next;
}

export function runExplicitCheck(portfolio: Portfolio): Portfolio {
  if (portfolio.paused) return portfolio;
  const step = simulateSession({
    holdings: portfolio.holdings,
    prices: portfolio.prices,
    dayIndex: portfolio.dayIndex,
    date: portfolio.lastMarketDay,
    seed: portfolio.seed,
    guardrails: portfolio.guardrails,
    timeframe: portfolio.timeframe,
    paused: false,
    skipWalk: true,
    marketPrices: Boolean(portfolio.quoteSource),
    noteIfIdle: true,
    forceCheck: true,
    adjustmentsAlready: portfolio.adjustmentsOnDay,
  });
  return {
    ...portfolio,
    holdings: step.holdings,
    prices: step.prices,
    decisions: [...portfolio.decisions, ...step.decisions],
    adjustmentsOnDay: step.adjustments,
    history:
      portfolio.history.length > 0
        ? portfolio.history.map((point, index) =>
            index === portfolio.history.length - 1 ? { ...point, value: roundMoney(step.value) } : point,
          )
        : portfolio.history,
  };
}

export type PaperTradeResult =
  | { ok: true; portfolio: Portfolio }
  | { ok: false; message: string; portfolio: Portfolio };

/** Jeffrey's own paper buy or sell. It shares the daily adjustment cap with the coach. */
export function placePaperTrade(
  portfolio: Portfolio,
  sleeveId: SleeveId,
  side: 'buy' | 'sell',
  dollars: number,
): PaperTradeResult {
  const sleeve = SLEEVE_BY_ID[sleeveId];
  const amount = roundMoney(dollars);
  if (!sleeve || sleeveId === 'MCSH') {
    return { ok: false, message: 'Pick an ETF other than the cash reserve (BIL).', portfolio };
  }
  if (portfolio.paused) {
    return { ok: false, message: 'Automation is paused. Resume it before a paper trade.', portfolio };
  }
  if (!Number.isFinite(amount) || amount < MIN_TRADE) {
    return { ok: false, message: `The smallest paper trade is ${cad(MIN_TRADE)}.`, portfolio };
  }
  const cap = portfolio.guardrails.dailyAdjustmentLimit;
  if (cap != null && portfolio.adjustmentsOnDay >= cap) {
    const decision: Decision = {
      id: `${portfolio.lastMarketDay}-blocked-user-${Date.now()}`,
      at: portfolio.lastMarketDay,
      title: 'Held off — daily adjustment limit reached',
      reason: `You asked to ${side} ${cad(amount)} of ${sleeve.ticker}. ${cap} paper adjustment${cap === 1 ? '' : 's'} were already used on this close, so the trade was not filled. No broker order was sent.`,
      impactPct: null,
      kind: 'blocked',
    };
    return {
      ok: false,
      message: `Daily cap of ${cap} is used up on this close. The attempt is in the log.`,
      portfolio: { ...portfolio, decisions: [...portfolio.decisions, decision] },
    };
  }
  const holdings = cloneHoldings(portfolio.holdings);
  const prices = portfolio.prices;
  const cash = holdings.find((holding) => holding.sleeveId === 'MCSH');
  const target = holdings.find((holding) => holding.sleeveId === sleeveId);
  if (!cash || !target) {
    return { ok: false, message: 'This paper book is missing a sleeve.', portfolio };
  }
  const sold =
    side === 'buy'
      ? applyTrade(holdings, prices, 'MCSH', sleeveId, amount)
      : applyTrade(holdings, prices, sleeveId, 'MCSH', amount);
  if (sold < MIN_TRADE) {
    const message =
      side === 'buy'
        ? `Not enough paper cash in ${SLEEVE_BY_ID.MCSH.ticker} for that buy.`
        : `Not enough ${sleeve.ticker} to sell that amount.`;
    return { ok: false, message, portfolio };
  }
  const price = prices[sleeveId];
  const total = portfolioValue(holdings, prices);
  const used = portfolio.adjustmentsOnDay + 1;
  const capSentence = cap == null ? 'No fixed daily cap is set.' : `This was paper adjustment ${used} of ${cap} on this close.`;
  const decision: Decision = {
    id: `${portfolio.lastMarketDay}-user-${side}-${sleeveId}-${Date.now()}`,
    at: portfolio.lastMarketDay,
    title: side === 'buy' ? `You bought ${sleeve.ticker}` : `You sold ${sleeve.ticker}`,
    reason: `Paper ${side} of ${cad(sold)} of ${sleeve.name} (${sleeve.ticker}) at ${cad(price, 2)}, the latest close in this book. Cash moved through ${SLEEVE_BY_ID.MCSH.ticker}. ${capSentence} No broker order was sent.`,
    impactPct: total > 0 ? (sold / total) * 100 : null,
    kind: 'adjust',
  };
  const value = roundMoney(total);
  return {
    ok: true,
    portfolio: {
      ...portfolio,
      holdings,
      decisions: [...portfolio.decisions, decision],
      adjustmentsOnDay: used,
      history:
        portfolio.history.length > 0
          ? portfolio.history.map((point, index) =>
              index === portfolio.history.length - 1 ? { ...point, value } : point,
            )
          : portfolio.history,
    },
  };
}

export function decisionsToText(portfolio: Portfolio, name: string): string {
  const lines = [
    'MoneyMaker AI — paper decision log',
    `Plan for ${name}`,
    'Simulation only. Not financial advice. Not a brokerage record.',
    '',
  ];
  const newestFirst = [...portfolio.decisions].reverse();
  for (const decision of newestFirst) {
    lines.push(`${decision.at} · ${decision.title}`);
    lines.push(decision.reason);
    lines.push('');
  }
  return lines.join('\n');
}
