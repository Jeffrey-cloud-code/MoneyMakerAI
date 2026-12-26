import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { CopyrightNotice } from '@/components/copyright-notice';
import { GoldButton } from '@/components/gold-button';
import { Screen } from '@/components/screen';
import { fonts, theme } from '@/constants/theme';

const POINTS = [
  {
    title: 'Smart guardrails',
    body: 'Your income goal is a planning number. The coach checks it, then refuses to raise risk just to chase it.',
  },
  {
    title: 'Automated adjustments',
    body: 'On a check, the coach may nudge the paper ETFs back toward your mix. Your own paper trades count too. It never goes past the daily limit you set.',
  },
  {
    title: 'Full control',
    body: 'You can pause, change the guardrails, or start over. Every move is written in plain language.',
  },
];

export default function SafetyScreen() {
  return (
    <Screen
      title="Before We Activate Your Plan"
      subtitle="To keep this simulator honest, the coach follows limits you can read."
      showBack
      footer={<GoldButton label="I understand — Continue" onPress={() => router.push('/onboarding/guardrails')} />}
    >
      <View style={styles.list}>
        {POINTS.map((point) => (
          <View key={point.title} style={styles.point}>
            <Text style={styles.pointTitle}>{point.title}</Text>
            <Text style={styles.pointBody}>{point.body}</Text>
          </View>
        ))}
      </View>
      <Text style={styles.legal}>
        In Canada, managing investments for other people needs securities registration. Ironwell Works does not do that. It does not connect to a brokerage, it does not place real trades, and it is not financial advice.
      </Text>
      <CopyrightNotice />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 12,
    marginTop: 4,
  },
  point: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: theme.card,
    padding: 14,
    gap: 4,
  },
  pointTitle: {
    color: theme.goldBright,
    fontFamily: fonts.semi,
    fontSize: 16,
  },
  pointBody: {
    color: theme.cream,
    fontFamily: fonts.body,
    fontSize: 14.5,
    lineHeight: 21,
  },
  legal: {
    color: theme.dim,
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 16,
  },
});
