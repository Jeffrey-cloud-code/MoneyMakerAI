import { RECOMMENDED_GUARDRAILS, type PlanDraft } from '../src/lib/types';
import { SLEEVES, TARGETS } from '../src/lib/sleeves';
import {
  HISTORY_SESSIONS,
  STARTING_BALANCE,
  advanceSession,
  allocate,
  createPortfolio,
  createPortfolioFromCloses,
  placePaperTrade,
  portfolioStats,
  portfolioValue,
  simulateSession,
  startPrices,
} from '../src/lib/simulation';

function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(message);
  }
}

function draft(overrides: Partial<PlanDraft> = {}): PlanDraft {
  return {
    displayName: 'Jeffrey',
    path: 'build',
    monthlyIncomeGoal: 500,
    timeframe: 'weekly',
    guardrails: { ...RECOMMENDED_GUARDRAILS },
    ...overrides,
  };
}

for (const risk of ['conservative', 'balanced', 'aggressive'] as const) {
  const sum = SLEEVES.reduce((total, sleeve) => total + TARGETS[risk][sleeve.id], 0);
  assert(Math.abs(sum - 1) < 1e-9, `${risk} targets sum to ${sum}`);
}

const fixed = new Date(2026, 10, 27);
const first = createPortfolio(draft(), fixed);
const second = createPortfolio(draft(), fixed);
assert(
  first.history[first.history.length - 1].value === second.history[second.history.length - 1].value,
  'same seed should repeat the same paper path',
);

assert(first.history[0].value === STARTING_BALANCE, 'paper book should open at the starting balance');
assert(first.history.length === HISTORY_SESSIONS + 1, `expected ${HISTORY_SESSIONS + 1} snapshots, got ${first.history.length}`);

for (const snapshot of first.history) {
  assert(Number.isFinite(snapshot.value) && snapshot.value > 4000 && snapshot.value < 20000, `wild value ${snapshot.value}`);
}

const counts = new Map<string, number>();
for (const decision of first.decisions) {
  if (decision.kind !== 'adjust') continue;
  counts.set(decision.at, (counts.get(decision.at) ?? 0) + 1);
}
for (const [date, count] of counts) {
  assert(count <= 3, `${date} made ${count} adjustments, over the cap of 3`);
}

const sharesOk = first.holdings.every((holding) => holding.shares >= -1e-9);
assert(sharesOk, 'shares went negative');

const opened = allocate(STARTING_BALANCE, 'balanced');
assert(Math.abs(portfolioValue(opened.holdings, opened.prices) - STARTING_BALANCE) < 0.02, 'allocation should use the full balance');

const distorted = simulateSession({
  holdings: SLEEVES.map((sleeve) => ({
    sleeveId: sleeve.id,
    shares: sleeve.id === 'MTEC' ? STARTING_BALANCE / sleeve.startPrice : 0,
  })),
  prices: startPrices(),
  dayIndex: 1,
  date: '2026-01-05',
  seed: 42,
  guardrails: { riskLevel: 'balanced', automationFreedom: 'full', dailyAdjustmentLimit: 1 },
  timeframe: 'daily',
  paused: false,
});
const distortedAdjusts = distorted.decisions.filter((decision) => decision.kind === 'adjust');
assert(distortedAdjusts.length === 1, `expected 1 adjustment, got ${distortedAdjusts.length}`);
assert(
  distorted.decisions.some((decision) => decision.kind === 'blocked'),
  'daily cap should write a held-off note when more trades remain',
);
assert(
  distorted.decisions.some((decision) => decision.title.startsWith('Reallocated funds to ')),
  'trade titles should say where the paper money went',
);

const quiet = simulateSession({
  holdings: opened.holdings,
  prices: opened.prices,
  dayIndex: 1,
  date: '2026-01-06',
  seed: 7,
  guardrails: RECOMMENDED_GUARDRAILS,
  timeframe: 'weekly',
  paused: false,
});
assert(quiet.decisions.length === 0, 'weekly cadence should not trade on an off day');
assert(quiet.prices.MTEC !== opened.prices.MTEC, 'prices should still move on off days');

const paused = simulateSession({
  holdings: opened.holdings,
  prices: opened.prices,
  dayIndex: 5,
  date: '2026-01-09',
  seed: 7,
  guardrails: RECOMMENDED_GUARDRAILS,
  timeframe: 'daily',
  paused: true,
});
assert(paused.decisions.length === 0 && paused.prices.MTEC === opened.prices.MTEC, 'pause should freeze the paper book');

const moved = advanceSession(first);
assert(moved.lastMarketDay !== first.lastMarketDay, 'next session should advance the paper date');
assert(moved.history.length === first.history.length + 1, 'next session should append a point');

let weeklyTrades = 0;
let cappedBlocks = 0;
for (let offset = 0; offset < 12; offset += 1) {
  const when = new Date(2026, 0, 5 + offset);
  const weekly = createPortfolio(draft({ timeframe: 'weekly' }), when);
  if (weekly.decisions.some((decision) => decision.kind === 'adjust')) weeklyTrades += 1;
  const perDay = new Map<string, number>();
  for (const decision of weekly.decisions) {
    if (decision.kind !== 'adjust') continue;
    perDay.set(decision.at, (perDay.get(decision.at) ?? 0) + 1);
  }
  for (const [date, count] of perDay) {
    assert(count <= 3, `weekly book broke the cap on ${date} with ${count}`);
  }

  const tight = createPortfolio(
    draft({
      timeframe: 'daily',
      guardrails: { riskLevel: 'aggressive', automationFreedom: 'full', dailyAdjustmentLimit: 1 },
    }),
    when,
  );
  const tightDays = new Map<string, number>();
  for (const decision of tight.decisions) {
    if (decision.kind !== 'adjust') continue;
    tightDays.set(decision.at, (tightDays.get(decision.at) ?? 0) + 1);
  }
  for (const [date, count] of tightDays) {
    assert(count <= 1, `cap of 1 was broken on ${date} with ${count}`);
  }
  if (tight.decisions.some((decision) => decision.kind === 'blocked')) cappedBlocks += 1;
}
assert(weeklyTrades >= 8, `expected most weekly plans to trade at least once, got ${weeklyTrades} of 12`);
assert(cappedBlocks >= 3, `expected the daily cap to hold some trades back, got ${cappedBlocks} of 12`);

const closes = [0, 1, 2, 3, 4, 5].map((offset) => ({
  date: `2026-03-${String(10 + offset).padStart(2, '0')}`,
  prices: {
    MMKT: 100 + offset,
    MTEC: 80,
    MBND: 50,
    MDIV: 40,
    MENR: 60,
    MHLT: 70,
    MCSH: 1,
  },
}));
const marketBook = createPortfolioFromCloses(
  draft({
    timeframe: 'monthly',
    guardrails: { riskLevel: 'balanced', automationFreedom: 'moderate', dailyAdjustmentLimit: 1 },
  }),
  closes,
  { source: 'sample', asOf: '2026-03-15' },
);
assert(marketBook.prices.MMKT === 105, `expected the last provided close, got ${marketBook.prices.MMKT}`);
assert(marketBook.quoteSource === 'sample', 'market book should remember its quote source');
const bought = placePaperTrade(marketBook, 'MTEC', 'buy', 200);
assert(bought.ok, bought.ok ? 'buy should fill' : bought.message);
assert(bought.portfolio.adjustmentsOnDay === 1, 'a paper buy counts against the daily cap');
const blockedBuy = placePaperTrade(bought.portfolio, 'MTEC', 'buy', 200);
assert(!blockedBuy.ok, 'the second buy should stop at the daily cap');
assert(
  blockedBuy.portfolio.decisions.some((decision) => decision.kind === 'blocked'),
  'a capped paper trade is written as held off',
);
assert(
  blockedBuy.portfolio.holdings.every((holding) => holding.shares >= -1e-9),
  'a paper trade drove shares negative',
);

const stats = portfolioStats(first);
assert(Number.isFinite(stats.returnPct), 'return should be a real number');
assert(stats.monthlyIncome > 0 && stats.monthlyIncome < 80, `paper income looks wrong: ${stats.monthlyIncome}`);

console.log('simulation checks passed');
console.log(
  JSON.stringify(
    {
      endingValue: first.history[first.history.length - 1].value,
      returnPct: Number(stats.returnPct.toFixed(2)),
      monthlyIncome: Number(stats.monthlyIncome.toFixed(2)),
      adjustments: stats.totalAdjustments,
      heldOff: stats.blocked,
      sample: first.decisions.filter((decision) => decision.kind !== 'settings').slice(0, 2),
    },
    null,
    2,
  ),
);
