import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ShieldMark } from '@/components/shield-mark';

import { AllocationBar, PerformanceChart } from '@/components/chart';
import { DashboardNav } from '@/components/dashboard-nav';
import { GoldButton } from '@/components/gold-button';
import { RequirePlan } from '@/components/require-plan';
import { Card, Screen } from '@/components/screen';
import { Wordmark } from '@/components/wordmark';
import { fonts, theme } from '@/constants/theme';
import { useApp } from '@/lib/app-state';
import { coachStatusLabel, resolveBackendUrl } from '@/services/aiCoach';
import { cad, displayName, formatSessionDate, sessionCount, signedPct, weightPct } from '@/lib/format';
import {
  lastSessionWasCheck,
  outsideBand,
  portfolioStats,
  sessionsUntilNextCheck,
  sleeveSnapshots,
  STARTING_BALANCE,
} from '@/lib/simulation';
import { router } from 'expo-router';

export default function DashboardScreen() {
  const { simulateNext, togglePause, refreshQuotes, coachKeyConfigured } = useApp();
  const [quoteNote, setQuoteNote] = useState('');
  return (
    <RequirePlan>
      {(portfolio, state) => {
        const stats = portfolioStats(portfolio);
        const sleeves = sleeveSnapshots(portfolio);
        const down = stats.returnPct < 0;
        const cap = portfolio.guardrails.dailyAdjustmentLimit;
        const capLabel = cap == null ? 'No fixed cap' : `${stats.adjustmentsToday} of ${cap} used`;
        const checked = lastSessionWasCheck(portfolio.dayIndex, portfolio.timeframe);
        const away = sessionsUntilNextCheck(portfolio.dayIndex, portfolio.timeframe);
        const goal = state.draft.monthlyIncomeGoal;
        const cover = goal > 0 ? Math.min(stats.monthlyIncome / goal, 1) : 0;
        const chartPoints = portfolio.history.length > 80 ? portfolio.history.slice(-80) : portfolio.history;

        return (
          <Screen
            field="header"
            dock={<DashboardNav />}
            footer={
              <>
                <GoldButton
                  label={portfolio.quoteSource ? 'Run a paper check' : 'Run next paper session'}
                  disabled={portfolio.paused}
                  onPress={() => {
                    setQuoteNote('Asking the coach…');
                    void simulateNext().then((result) => setQuoteNote(result.note));
                  }}
                />
                <GoldButton
                  label={portfolio.paused ? 'Resume automation' : 'Pause automation'}
                  variant="ghost"
                  onPress={togglePause}
                />
              </>
            }
          >
            <Wordmark />
            <Pressable accessibilityRole="button" onPress={() => router.push('/dashboard/welcome-back')} hitSlop={8}>
              <Text style={styles.homeLink}>Welcome back, {displayName(state.draft.displayName)}</Text>
            </Pressable>
            <Text style={styles.kicker}>AI Performance Overview</Text>
            <Text style={styles.coachLabel}>
              {coachStatusLabel(state.coachMode, resolveBackendUrl(state.aiBackendUrl), coachKeyConfigured)}
            </Text>
            <Text style={styles.quoteLine}>
              {portfolio.quoteSource === 'yahoo'
                ? `Live-delayed Yahoo closes through ${portfolio.quoteAsOf}. US dollars. Paper only.`
                : portfolio.quoteSource === 'sample'
                  ? `Sample Yahoo closes through ${portfolio.quoteAsOf}. Live quotes did not load. Paper only.`
                  : 'Practice prices, not a live quote. Start over to use real ETF closes.'}
            </Text>
            {portfolio.quoteSource ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setQuoteNote('Checking Yahoo…');
                  void refreshQuotes().then((source) => {
                    setQuoteNote(
                      source === 'yahoo'
                        ? 'Quotes updated from Yahoo. Still paper only.'
                        : 'Yahoo did not respond. Kept the prices already on this phone.',
                    );
                  });
                }}
              >
                <Text style={styles.refresh}>Refresh quotes</Text>
              </Pressable>
            ) : null}
            {quoteNote ? <Text style={styles.quoteLine}>{quoteNote}</Text> : null}
            <Text style={[styles.value, down && styles.down]}>{cad(stats.value)}</Text>
            <Text style={[styles.change, down && styles.down]}>
              {signedPct(stats.returnPct)} from the {cad(STARTING_BALANCE)} paper start
            </Text>
            <PerformanceChart points={chartPoints} />
            <Text style={styles.caption}>
              {portfolio.quoteSource
                ? 'Paper value of US ETFs at the latest daily close. Not a broker account.'
                : 'Paper value of the practice path. Not a market quote.'}
            </Text>

            <View style={styles.stats}>
              <Stat label="Paper result" value={signedPct(stats.returnPct)} down={down} accent={!down} />
              <Stat label="Adjustments today" value={String(stats.adjustmentsToday)} />
              <Stat label="Guardrails" value={portfolio.paused ? 'Paused' : 'On'} accent={!portfolio.paused} mark={!portfolio.paused} />
            </View>
            <Text style={styles.meta}>
              {capLabel}. {checked ? 'The latest session included a mix check.' : `Next mix check in ${sessionCount(away)}.`} Last session {formatSessionDate(portfolio.lastMarketDay)}.
            </Text>
            {portfolio.paused ? (
              <Text style={styles.pauseNote}>Automation is paused. Resume the coach before running another session.</Text>
            ) : null}

            <Card>
              <Text style={styles.cardTitle}>Paper income vs your goal</Text>
              <Text style={styles.income}>
                {cad(stats.monthlyIncome)} <Text style={styles.incomeUnit}>/ month from indicative yields</Text>
              </Text>
              <Text style={styles.meta}>Goal {cad(goal)} / month</Text>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${cover * 100}%` }]} />
              </View>
            </Card>

            <Text style={styles.section}>Sleeves</Text>
            <AllocationBar segments={sleeves.map((sleeve) => ({ color: sleeve.color, weight: sleeve.weight, name: sleeve.name }))} />
            {sleeves.map((sleeve) => {
              const off = outsideBand(sleeve.weight, sleeve.target, portfolio.guardrails.automationFreedom);
              return (
                <View key={sleeve.id} style={styles.sleeve}>
                  <View style={[styles.swatch, { backgroundColor: sleeve.color }]} />
                  <View style={styles.sleeveText}>
                    <Text style={styles.sleeveName}>
                      {sleeve.ticker} · {sleeve.name}
                    </Text>
                    <Text style={styles.sleeveMeta}>
                      {sleeve.shares.toFixed(2)} sh @ {cad(sleeve.price, 2)} · {weightPct(sleeve.weight)} now · target {weightPct(sleeve.target)}
                      {off ? ' · outside the band' : ''}
                    </Text>
                  </View>
                  <Text style={styles.sleeveValue}>{cad(sleeve.value)}</Text>
                </View>
              );
            })}
            <GoldButton label="Place a paper trade" onPress={() => router.push('/dashboard/trade')} />
            <GoldButton label="Adjust guardrails" variant="ghost" onPress={() => router.push('/dashboard/guardrails')} />
          </Screen>
        );
      }}
    </RequirePlan>
  );
}

function Stat({
  label,
  value,
  down = false,
  accent = false,
  mark = false,
}: {
  label: string;
  value: string;
  down?: boolean;
  accent?: boolean;
  mark?: boolean;
}) {
  return (
    <View style={styles.stat}>
      <View style={styles.statRow}>
        {mark ? <ShieldMark /> : null}
        <Text style={[styles.statValue, accent && styles.up, down && styles.down]}>{value}</Text>
      </View>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  homeLink: {
    color: theme.gold,
    fontFamily: fonts.medium,
    fontSize: 14,
    marginBottom: 4,
  },
  kicker: {
    color: theme.cream,
    fontFamily: fonts.semi,
    fontSize: 16,
    marginTop: 4,
  },
  coachLabel: {
    color: theme.teal,
    fontFamily: fonts.medium,
    fontSize: 12,
    marginTop: 2,
  },
  value: {
    color: theme.teal,
    fontFamily: fonts.display,
    fontSize: 42,
    lineHeight: 46,
    marginTop: 4,
  },
  change: {
    color: theme.teal,
    fontFamily: fonts.medium,
    fontSize: 14,
  },
  down: {
    color: theme.down,
  },
  up: {
    color: theme.teal,
  },
  statRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  quoteLine: {
    color: theme.muted,
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 4,
  },
  refresh: {
    color: theme.teal,
    fontFamily: fonts.medium,
    fontSize: 14,
    marginTop: 4,
  },
  caption: {
    color: theme.dim,
    fontFamily: fonts.body,
    fontSize: 12,
    marginTop: 4,
  },
  stats: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 16,
  },
  stat: {
    flex: 1,
    backgroundColor: theme.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.lineSoft,
    padding: 10,
    gap: 2,
  },
  statValue: {
    color: theme.goldBright,
    fontFamily: fonts.semi,
    fontSize: 14,
  },
  statLabel: {
    color: theme.muted,
    fontFamily: fonts.body,
    fontSize: 11,
    lineHeight: 14,
  },
  meta: {
    color: theme.muted,
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 8,
  },
  pauseNote: {
    color: theme.down,
    fontFamily: fonts.medium,
    fontSize: 13,
    marginTop: 8,
  },
  cardTitle: {
    color: theme.cream,
    fontFamily: fonts.semi,
    fontSize: 15,
  },
  income: {
    color: theme.goldBright,
    fontFamily: fonts.semi,
    fontSize: 22,
  },
  incomeUnit: {
    color: theme.muted,
    fontFamily: fonts.body,
    fontSize: 13,
  },
  track: {
    height: 8,
    borderRadius: 4,
    backgroundColor: '#2A241C',
    overflow: 'hidden',
    marginTop: 6,
  },
  fill: {
    height: '100%',
    backgroundColor: theme.gold,
  },
  section: {
    color: theme.cream,
    fontFamily: fonts.semi,
    fontSize: 16,
    marginTop: 18,
  },
  sleeve: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: theme.lineSoft,
  },
  swatch: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  sleeveText: {
    flex: 1,
  },
  sleeveName: {
    color: theme.cream,
    fontFamily: fonts.medium,
    fontSize: 14,
  },
  sleeveMeta: {
    color: theme.dim,
    fontFamily: fonts.body,
    fontSize: 12,
  },
  sleeveValue: {
    color: theme.goldBright,
    fontFamily: fonts.medium,
    fontSize: 14,
  },
});
