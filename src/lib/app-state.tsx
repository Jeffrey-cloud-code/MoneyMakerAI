import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { fonts, theme } from '@/constants/theme';

import { displayName } from '@/lib/format';
import { fetchMarketBook } from '@/lib/market';
import {
  backendTokenFromEnv,
  decideCoach,
  normalizeBackendUrl,
  resolveBackendUrl,
  testBackendConnection,
} from '@/services/aiCoach';
import {
  advanceSession,
  alignCloses,
  applyNewCloses,
  catchUpSessions,
  createPortfolioFromCloses,
  describeSettingsChange,
  placePaperTrade,
} from '@/lib/simulation';
import { defaultState, loadState, saveState } from '@/lib/storage';
import type { AppState, Guardrails, PathId, SleeveId, Timeframe } from '@/lib/types';

interface AppApi {
  state: AppState;
  setName: (name: string) => void;
  setPath: (path: PathId) => void;
  setGoal: (amount: number) => void;
  setTimeframe: (timeframe: Timeframe) => void;
  setGuardrails: (guardrails: Guardrails) => void;
  activate: () => void;
  saveSettings: (guardrails: Guardrails, timeframe: Timeframe) => void;
  togglePause: () => void;
  simulateNext: () => Promise<{ mode: 'live' | 'rules'; note: string }>;
  refreshQuotes: () => Promise<'yahoo' | 'sample'>;
  placeTrade: (sleeveId: SleeveId, side: 'buy' | 'sell', dollars: number) => { ok: boolean; message: string };
  setAiBackendUrl: (url: string) => void;
  testCoachConnection: (url?: string) => Promise<{ ok: boolean; message: string; keyConfigured?: boolean }>;
  /** null until /api/health answers. false means the rules coach is the one that will run. */
  coachKeyConfigured: boolean | null;
  reset: () => void;
}

const AppContext = createContext<AppApi | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState | null>(null);
  const [coachProbe, setCoachProbe] = useState<{ url: string; configured: boolean | null } | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadState().then((loaded) => {
      if (cancelled) return;
      if (loaded.activated && loaded.portfolio) {
        const portfolio = catchUpSessions(loaded.portfolio, new Date());
        setState(portfolio === loaded.portfolio ? loaded : { ...loaded, portfolio });
        return;
      }
      setState(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!state) return;
    void saveState(state);
  }, [state]);

  const coachUrl = state ? resolveBackendUrl(state.aiBackendUrl) : '';
  const coachUrlReady = state != null;
  const coachKeyConfigured = coachUrl && coachProbe?.url === coachUrl ? coachProbe.configured : null;
  useEffect(() => {
    if (!coachUrlReady || !coachUrl) return;
    let cancelled = false;
    void testBackendConnection(coachUrl, backendTokenFromEnv()).then((result) => {
      if (!cancelled) setCoachProbe({ url: coachUrl, configured: result.keyConfigured ?? null });
    });
    return () => {
      cancelled = true;
    };
  }, [coachUrl, coachUrlReady]);

  const update = useCallback((change: (current: AppState) => AppState) => {
    setState((current) => (current ? change(current) : current));
  }, []);

  const api = useMemo<AppApi | null>(() => {
    if (!state) return null;
    return {
      state,
      setName: (name) =>
        update((current) => ({
          ...current,
          draft: { ...current.draft, displayName: name.slice(0, 24) },
        })),
      setPath: (path) =>
        update((current) => ({
          ...current,
          draft: { ...current.draft, path },
        })),
      setGoal: (amount) =>
        update((current) => ({
          ...current,
          draft: { ...current.draft, monthlyIncomeGoal: amount },
        })),
      setTimeframe: (timeframe) =>
        update((current) => ({
          ...current,
          draft: { ...current.draft, timeframe },
        })),
      setGuardrails: (guardrails) =>
        update((current) => ({
          ...current,
          draft: { ...current.draft, guardrails },
        })),
      activate: () => {
        void (async () => {
          const book = await fetchMarketBook();
          const bars = alignCloses(book.series);
          update((current) => ({
            ...current,
            activated: true,
            portfolio: createPortfolioFromCloses(current.draft, bars, { source: book.source, asOf: book.asOf }),
          }));
        })();
      },
      saveSettings: (guardrails, timeframe) =>
        update((current) => {
          if (!current.portfolio) {
            return { ...current, draft: { ...current.draft, guardrails, timeframe } };
          }
          const decision = describeSettingsChange(
            { guardrails: current.portfolio.guardrails, timeframe: current.portfolio.timeframe },
            { guardrails, timeframe },
            current.portfolio.lastMarketDay,
          );
          return {
            ...current,
            draft: { ...current.draft, guardrails, timeframe },
            portfolio: {
              ...current.portfolio,
              guardrails,
              timeframe,
              decisions: decision ? [...current.portfolio.decisions, decision] : current.portfolio.decisions,
            },
          };
        }),
      togglePause: () =>
        update((current) => {
          if (!current.portfolio) return current;
          const paused = !current.portfolio.paused;
          return {
            ...current,
            portfolio: {
              ...current.portfolio,
              paused,
              decisions: [
                ...current.portfolio.decisions,
                {
                  id: `pause-${Date.now()}`,
                  at: current.portfolio.lastMarketDay,
                  title: paused ? 'Automation paused' : 'Automation resumed',
                  reason: paused
                    ? 'You paused the coach. Paper prices and sleeves stay where the last session left them. No new reallocations happen until you resume.'
                    : 'You resumed the coach. The next paper session can reallocate again, still inside the guardrails you set.',
                  impactPct: null,
                  kind: 'pause' as const,
                },
              ],
            },
          };
        }),
      simulateNext: () => {
        const snapshot = state;
        if (!snapshot.portfolio || snapshot.portfolio.paused) {
          return Promise.resolve({ mode: 'rules', note: 'Automation is paused.' });
        }
        if (!snapshot.portfolio.quoteSource) {
          update((current) => {
            if (!current.portfolio) return current;
            return { ...current, coachMode: 'rules', portfolio: advanceSession(current.portfolio) };
          });
          return Promise.resolve({ mode: 'rules', note: 'Built-in Rules Coach' });
        }
        return decideCoach({
          url: resolveBackendUrl(snapshot.aiBackendUrl),
          token: backendTokenFromEnv(),
          portfolio: snapshot.portfolio,
          monthlyGoal: snapshot.draft.monthlyIncomeGoal,
        }).then((result) => {
          update((latest) => {
            if (!latest.portfolio || latest.portfolio.startedAt !== snapshot.portfolio?.startedAt) return latest;
            if (latest.portfolio.decisions.length !== snapshot.portfolio.decisions.length) return latest;
            return { ...latest, coachMode: result.mode, portfolio: result.portfolio };
          });
          return { mode: result.mode, note: result.note };
        });
      },
      refreshQuotes: async () => {
        const book = await fetchMarketBook();
        if (book.source === 'yahoo') {
          const bars = alignCloses(book.series);
          update((current) => {
            if (!current.portfolio) return current;
            return { ...current, portfolio: applyNewCloses(current.portfolio, bars, 'yahoo') };
          });
        }
        return book.source;
      },
      placeTrade: (sleeveId, side, dollars) => {
        let ok = false;
        let message = 'Open a paper plan before trading.';
        update((current) => {
          if (!current.portfolio) return current;
          const result = placePaperTrade(current.portfolio, sleeveId, side, dollars);
          ok = result.ok;
          message = result.ok ? 'Paper trade saved. Nothing was sent to a broker.' : result.message;
          return { ...current, portfolio: result.portfolio };
        });
        return { ok, message };
      },
      setAiBackendUrl: (url) =>
        update((current) => ({
          ...current,
          aiBackendUrl: normalizeBackendUrl(url),
          coachMode: undefined,
        })),
      coachKeyConfigured,
      testCoachConnection: (url) =>
        testBackendConnection(resolveBackendUrl(url ?? state.aiBackendUrl), backendTokenFromEnv()).then((result) => {
          if (result.keyConfigured !== undefined) {
            setCoachProbe({ url: resolveBackendUrl(url ?? state.aiBackendUrl), configured: result.keyConfigured });
          }
          return result;
        }),
      reset: () =>
        update((current) => {
          const fresh = defaultState();
          fresh.draft.displayName = displayName(current.draft.displayName);
          fresh.aiBackendUrl = current.aiBackendUrl;
          return fresh;
        }),
    };
  }, [coachKeyConfigured, state, update]);

  if (!api) {
    return (
      <View style={styles.loading}>
        <Text style={styles.loadingText}>Opening your paper plan…</Text>
      </View>
    );
  }

  return <AppContext.Provider value={api}>{children}</AppContext.Provider>;
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    backgroundColor: theme.bg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  loadingText: {
    color: theme.goldBright,
    fontFamily: fonts.display,
    fontSize: 28,
    textAlign: 'center',
  },
});

export function useApp(): AppApi {
  const value = useContext(AppContext);
  if (!value) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return value;
}
