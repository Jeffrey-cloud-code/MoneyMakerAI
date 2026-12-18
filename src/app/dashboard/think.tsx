import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { router } from 'expo-router';

import { DashboardNav } from '@/components/dashboard-nav';
import { GoldButton } from '@/components/gold-button';
import { RequirePlan } from '@/components/require-plan';
import { Screen } from '@/components/screen';
import { Wordmark } from '@/components/wordmark';
import { fonts, theme } from '@/constants/theme';
import { rulesSummary } from '@/lib/simulation';
import { SLEEVES } from '@/lib/sleeves';

export default function ThinkScreen() {
  return (
    <RequirePlan>
      {(portfolio) => (
        <Screen
          dock={<DashboardNav />}
          footer={<GoldButton label="View Decision History" onPress={() => router.push('/dashboard/decisions')} />}
        >
          <Wordmark />
          <Text style={styles.title}>How Your AI Thinks</Text>
          <Text style={styles.subtitle}>The rules are short on purpose. This version does not call a cloud model, and it does not learn new tricks.</Text>
          <RulesGraphic />
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Data sources</Text>
            <Text style={styles.body}>
              Daily closes for {SLEEVES.map((sleeve) => `${sleeve.ticker} (${sleeve.name})`).join(', ')}. Yahoo’s chart endpoint when it loads, otherwise a saved sample of those closes. No brokerage, and no order is ever sent.
            </Text>
          </View>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Decision logic</Text>
            <Text style={styles.body}>{rulesSummary(portfolio.guardrails, portfolio.timeframe)}</Text>
          </View>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>What it will not do</Text>
            <Text style={styles.body}>
              It will not raise risk to chase your income goal, place a real order, or hide a trade that the daily limit blocked. A live coach, if you add one under Limits, is checked by these same rules before any paper trade. Blocked trades are written as “held off”.
            </Text>
          </View>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Continuous learning</Text>
            <Text style={styles.body}>There is no training step. The rules stay the rules. The decision log is the whole record.</Text>
          </View>
          <Text style={styles.status}>Transparency mode: on. Every paper decision is logged in plain language.</Text>
        </Screen>
      )}
    </RequirePlan>
  );
}

function RulesGraphic() {
  return (
    <View style={styles.graphic}>
      <Svg width={220} height={140} viewBox="0 0 220 140">
        <Line x1="110" y1="70" x2="40" y2="28" stroke={theme.gold} strokeWidth="1" />
        <Line x1="110" y1="70" x2="180" y2="32" stroke={theme.gold} strokeWidth="1" />
        <Line x1="110" y1="70" x2="36" y2="112" stroke={theme.gold} strokeWidth="1" />
        <Line x1="110" y1="70" x2="186" y2="108" stroke={theme.gold} strokeWidth="1" />
        <Circle cx="110" cy="70" r="16" stroke={theme.goldBright} fill="rgba(226,172,85,0.2)" />
        <Circle cx="40" cy="28" r="8" stroke={theme.gold} fill="none" />
        <Circle cx="180" cy="32" r="8" stroke={theme.gold} fill="none" />
        <Circle cx="36" cy="112" r="8" stroke={theme.gold} fill="none" />
        <Circle cx="186" cy="108" r="8" stroke={theme.gold} fill="none" />
      </Svg>
      <Text style={styles.graphicCaption}>A picture of the rules, not a live model.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  title: {
    color: theme.cream,
    fontFamily: fonts.display,
    fontSize: 34,
    lineHeight: 38,
  },
  subtitle: {
    color: theme.muted,
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 8,
  },
  graphic: {
    alignItems: 'center',
    marginVertical: 8,
  },
  graphicCaption: {
    color: theme.dim,
    fontFamily: fonts.body,
    fontSize: 12,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: theme.card,
    padding: 14,
    gap: 4,
    marginTop: 10,
  },
  cardTitle: {
    color: theme.goldBright,
    fontFamily: fonts.semi,
    fontSize: 16,
  },
  body: {
    color: theme.cream,
    fontFamily: fonts.body,
    fontSize: 14.5,
    lineHeight: 21,
  },
  status: {
    color: theme.muted,
    fontFamily: fonts.medium,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 14,
  },
});
