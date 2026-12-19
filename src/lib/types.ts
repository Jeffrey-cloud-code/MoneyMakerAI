export type PathId = 'build' | 'track' | 'learn' | 'goals' | 'connect' | 'explore';

export type Timeframe = 'daily' | 'weekly' | 'monthly';

export type RiskLevel = 'conservative' | 'balanced' | 'aggressive';

export type AutomationFreedom = 'minimal' | 'moderate' | 'full';

export type SleeveId = 'MMKT' | 'MTEC' | 'MBND' | 'MDIV' | 'MENR' | 'MHLT' | 'MCSH';

export type DecisionKind = 'adjust' | 'blocked' | 'settings' | 'pause';

export interface Guardrails {
  riskLevel: RiskLevel;
  automationFreedom: AutomationFreedom;
  /** How many reallocations one paper session may make. null means one pass per sleeve. */
  dailyAdjustmentLimit: number | null;
}

export interface PlanDraft {
  displayName: string;
  path: PathId | null;
  monthlyIncomeGoal: number;
  timeframe: Timeframe | null;
  guardrails: Guardrails;
}

export interface Holding {
  sleeveId: SleeveId;
  shares: number;
}

export interface Decision {
  id: string;
  /** Paper-session date, YYYY-MM-DD. Not a live market timestamp. */
  at: string;
  title: string;
  reason: string;
  /** Size of a trade as a percent of the paper portfolio. Not a profit figure. */
  impactPct: number | null;
  kind: DecisionKind;
}

export interface Snapshot {
  at: string;
  value: number;
}

export interface Portfolio {
  holdings: Holding[];
  prices: Record<SleeveId, number>;
  decisions: Decision[];
  history: Snapshot[];
  adjustmentsOnDay: number;
  lastMarketDay: string;
  dayIndex: number;
  paused: boolean;
  seed: number;
  startedAt: string;
  guardrails: Guardrails;
  timeframe: Timeframe;
  /** yahoo = last successful phone fetch. sample = saved closes shipped with the app. */
  quoteSource?: 'yahoo' | 'sample';
  quoteAsOf?: string;
}

export type CoachMode = 'live' | 'rules';

export interface AppState {
  version: 1;
  draft: PlanDraft;
  activated: boolean;
  portfolio: Portfolio | null;
  /** Optional override of EXPO_PUBLIC_AI_BACKEND_URL. Never an LLM API key. */
  aiBackendUrl?: string;
  /** Which coach ran the last paper check. */
  coachMode?: CoachMode;
}

export const RECOMMENDED_GUARDRAILS: Guardrails = {
  riskLevel: 'balanced',
  automationFreedom: 'moderate',
  dailyAdjustmentLimit: 3,
};
