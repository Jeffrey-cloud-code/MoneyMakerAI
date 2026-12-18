import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';

import { PerformanceChart } from '@/components/chart';
import { ShieldMark } from '@/components/shield-mark';
import { ConfirmDialog } from '@/components/confirm';
import { GoldButton } from '@/components/gold-button';
import { RequirePlan } from '@/components/require-plan';
import { Screen } from '@/components/screen';
import { fonts, theme } from '@/constants/theme';
import { useApp } from '@/lib/app-state';
import { cad, displayName, formatSessionDate, signedPct } from '@/lib/format';
import { portfolioStats } from '@/lib/simulation';

export default function WelcomeBackScreen() {
  const { setName, togglePause, reset } = useApp();
  const [confirming, setConfirming] = useState(false);

  return (
    <RequirePlan>
      {(portfolio, state) => {
        const stats = portfolioStats(portfolio);
        const down = stats.returnPct < 0;
        const name = displayName(state.draft.displayName);
        const points = portfolio.history.length > 40 ? portfolio.history.slice(-40) : portfolio.history;
        return (
            <Screen
            field="header"
            showBack
            onBack={() => router.replace('/')}
            footer={<GoldButton label="Open the dashboard" onPress={() => router.replace('/dashboard')} />}
          >
            <Text style={styles.kicker}>Welcome back</Text>
            <Text style={styles.title}>{name}</Text>
            <Text style={styles.subtitle}>Your paper coach is where you left it. These figures are simulated.</Text>
            <TextInput
              value={state.draft.displayName}
              onChangeText={setName}
              style={styles.input}
              maxLength={24}
              accessibilityLabel="Your name"
            />
            <View style={styles.stats}>
              <Tile label="Paper result" value={signedPct(stats.returnPct)} down={down} accent={!down} />
              <Tile label="AI status" value={portfolio.paused ? 'Paused' : 'Healthy'} accent={!portfolio.paused} mark={!portfolio.paused} />
              <Tile label="Adjustments today" value={String(stats.adjustmentsToday)} />
            </View>
            <Text style={styles.section}>Performance trend</Text>
            <PerformanceChart points={points} height={140} />
            <Text style={styles.meta}>Paper value {cad(stats.value)} · last session {formatSessionDate(portfolio.lastMarketDay)}</Text>
            <View style={styles.actions}>
              <GoldButton label={portfolio.paused ? 'Resume automation' : 'Pause automation'} variant="ghost" onPress={togglePause} />
              <GoldButton label="Adjust guardrails" variant="ghost" onPress={() => router.push('/dashboard/guardrails')} />
              <GoldButton label="View decision history" variant="ghost" onPress={() => router.push('/dashboard/decisions')} />
            </View>
            <Text style={styles.status}>
              System status: {portfolio.paused ? 'Paused' : 'Active, on paper only'}. Last paper session {formatSessionDate(portfolio.lastMarketDay)}.
            </Text>
            <PressStartOver onPress={() => setConfirming(true)} />
            <ConfirmDialog
              visible={confirming}
              title="Start a fresh paper plan?"
              body="This erases the saved sleeves, the chart, and the decision log on this phone. The $10,000 pretend balance starts over. Nothing real is closed, because nothing real was opened."
              confirmLabel="Erase and start over"
              onConfirm={() => {
                setConfirming(false);
                reset();
                router.replace('/');
              }}
              onCancel={() => setConfirming(false)}
            />
          </Screen>
        );
      }}
    </RequirePlan>
  );
}

function Tile({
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
    <View style={styles.tile}>
      <View style={styles.tileRow}>
        {mark ? <ShieldMark /> : null}
        <Text style={[styles.tileValue, accent && styles.up, down && styles.down]}>{value}</Text>
      </View>
      <Text style={styles.tileLabel}>{label}</Text>
    </View>
  );
}

function PressStartOver({ onPress }: { onPress: () => void }) {
  return (
    <Text onPress={onPress} style={styles.reset}>
      Start over with a fresh $10,000
    </Text>
  );
}

const styles = StyleSheet.create({
  kicker: {
    color: theme.gold,
    fontFamily: fonts.medium,
    fontSize: 14,
    marginTop: 8,
  },
  title: {
    color: theme.cream,
    fontFamily: fonts.display,
    fontSize: 40,
    lineHeight: 44,
  },
  subtitle: {
    color: theme.muted,
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 22,
  },
  input: {
    color: theme.cream,
    fontFamily: fonts.medium,
    fontSize: 16,
    borderBottomWidth: 1,
    borderBottomColor: theme.lineSoft,
    paddingVertical: 6,
    marginTop: 8,
  },
  stats: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 16,
  },
  tile: {
    flex: 1,
    backgroundColor: theme.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.lineSoft,
    padding: 10,
  },
  tileValue: {
    color: theme.goldBright,
    fontFamily: fonts.semi,
    fontSize: 14,
  },
  down: {
    color: theme.down,
  },
  up: {
    color: theme.teal,
  },
  tileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  tileLabel: {
    color: theme.muted,
    fontFamily: fonts.body,
    fontSize: 11,
    marginTop: 2,
  },
  section: {
    color: theme.cream,
    fontFamily: fonts.semi,
    fontSize: 16,
    marginTop: 16,
  },
  meta: {
    color: theme.dim,
    fontFamily: fonts.body,
    fontSize: 12,
    marginTop: 4,
  },
  actions: {
    gap: 10,
    marginTop: 16,
  },
  status: {
    color: theme.muted,
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 14,
  },
  reset: {
    color: theme.dim,
    fontFamily: fonts.medium,
    fontSize: 13,
    textAlign: 'center',
    marginTop: 18,
    textDecorationLine: 'underline',
  },
});
