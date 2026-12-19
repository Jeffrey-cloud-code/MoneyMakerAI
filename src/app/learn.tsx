import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { GoldButton } from '@/components/gold-button';
import { Screen } from '@/components/screen';
import { fonts, theme } from '@/constants/theme';
import { useApp } from '@/lib/app-state';

const POINTS = [
  {
    title: 'It is a simulator',
    body: 'The $10,000 is pretend. Prices are Yahoo daily closes for SPY, QQQ, BND, SCHD, XLE, XLV, and BIL, or a saved copy of those closes. Nothing is bought or sold in the real world.',
  },
  {
    title: 'You set the limits first',
    body: 'A monthly goal, how often to check, a risk mix, how bold the steps are, and how many trades a day are allowed.',
  },
  {
    title: 'The coach follows those rules',
    body: 'You can place a paper buy or sell. On a check, the coach may nudge the ETFs back toward the mix. If the daily cap is used up, it stops and writes “held off”.',
  },
  {
    title: 'You can read every move',
    body: 'The decision log is plain language. There is no cloud model and no hidden score.',
  },
];

export default function LearnScreen() {
  const { state } = useApp();
  return (
    <Screen
      title="How It Works"
      subtitle="A short tour before any paper plan is turned on."
      showBack
      footer={
        state.activated ? (
          <GoldButton label="Back to the dashboard" onPress={() => router.replace('/dashboard')} />
        ) : (
          <GoldButton label="Continue to my goal" onPress={() => router.push('/onboarding/goal')} />
        )
      }
    >
      {POINTS.map((point) => (
        <View key={point.title} style={styles.card}>
          <Text style={styles.cardTitle}>{point.title}</Text>
          <Text style={styles.body}>{point.body}</Text>
        </View>
      ))}
      <Text style={styles.legal}>
        In Canada, managing investments for other people needs securities registration. This app does not manage real money, and it is not financial advice.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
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
  legal: {
    color: theme.dim,
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 16,
  },
});
