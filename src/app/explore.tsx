import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { GoldButton } from '@/components/gold-button';
import { Screen } from '@/components/screen';
import { fonts, theme } from '@/constants/theme';
import { useApp } from '@/lib/app-state';

const TOOLS = [
  {
    title: 'Risk level',
    body: 'Conservative, balanced, or aggressive. This picks the target mix of the seven ETFs. It does not turn the goal into a promise.',
  },
  {
    title: 'Automation freedom',
    body: 'How far a sleeve must drift before a trade, and how big that trade may be. Minimal takes small steps. Full automation steps more, still inside the daily cap.',
  },
  {
    title: 'Daily adjustment limit',
    body: 'The number of paper reallocations allowed on one check day. When the cap is hit, the coach writes “held off” and waits.',
  },
];

export default function ExploreScreen() {
  const { state } = useApp();
  return (
    <Screen
      title="Explore Automation Tools"
      subtitle="Three controls. That is the whole toolkit in this version."
      showBack
      footer={
        state.activated ? (
          <GoldButton label="Open my guardrails" onPress={() => router.replace('/dashboard/guardrails')} />
        ) : (
          <GoldButton label="Continue setup" onPress={() => router.push('/onboarding/goal')} />
        )
      }
    >
      {TOOLS.map((tool) => (
        <View key={tool.title} style={styles.card}>
          <Text style={styles.cardTitle}>{tool.title}</Text>
          <Text style={styles.body}>{tool.body}</Text>
        </View>
      ))}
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
});