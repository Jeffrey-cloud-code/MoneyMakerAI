import AsyncStorage from '@react-native-async-storage/async-storage';

import { RECOMMENDED_GUARDRAILS, type AppState } from '@/lib/types';

const STORAGE_KEY = 'ironwell.v1';
const LEGACY_STORAGE_KEY = 'moneymaker.v1';

export function defaultState(): AppState {
  return {
    version: 1,
    draft: {
      displayName: '',
      path: null,
      monthlyIncomeGoal: 500,
      timeframe: null,
      guardrails: { ...RECOMMENDED_GUARDRAILS },
    },
    activated: false,
    portfolio: null,
  };
}

function isAppState(value: unknown): value is AppState {
  if (!value || typeof value !== 'object') return false;
  const record = value as Partial<AppState>;
  if (record.version !== 1 || !record.draft || typeof record.activated !== 'boolean') return false;
  if (typeof record.draft.monthlyIncomeGoal !== 'number' || !record.draft.guardrails) return false;
  if (!record.activated) return true;
  const portfolio = record.portfolio;
  if (!portfolio) return false;
  return (
    Array.isArray(portfolio.holdings) &&
    Array.isArray(portfolio.history) &&
    Array.isArray(portfolio.decisions) &&
    typeof portfolio.lastMarketDay === 'string' &&
    !!portfolio.guardrails &&
    !!portfolio.prices &&
    (portfolio.timeframe === 'daily' || portfolio.timeframe === 'weekly' || portfolio.timeframe === 'monthly')
  );
}

export async function loadState(): Promise<AppState> {
  try {
    const current = await AsyncStorage.getItem(STORAGE_KEY);
    const raw = current ?? (await AsyncStorage.getItem(LEGACY_STORAGE_KEY));
    if (!raw) return defaultState();
    const parsed: unknown = JSON.parse(raw);
    if (!isAppState(parsed)) return defaultState();
    if (!current) {
      await AsyncStorage.setItem(STORAGE_KEY, raw);
    }
    return parsed;
  } catch {
    return defaultState();
  }
}

export async function saveState(state: AppState): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // The plan still works for this session if the phone refuses the write.
  }
}
