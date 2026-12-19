import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { GoldButton } from '@/components/gold-button';
import { GoldSlider } from '@/components/slider';
import { Screen } from '@/components/screen';
import { fonts, theme } from '@/constants/theme';
import { useApp } from '@/lib/app-state';
import { cad } from '@/lib/format';
import { STARTING_BALANCE, goalAnnualPace, incomeRange } from '@/lib/simulation';

export default function GoalScreen() {
  const { state, setGoal } = useApp();
  const goal = state.draft.monthlyIncomeGoal;
  const pace = goalAnnualPace(goal);
  const range = incomeRange();

  return (
    <Screen
      title="Set Your Income Goal"
      subtitle="How much monthly income do you want the paper plan to aim for?"
      showBack
      footer={<GoldButton label="Continue" onPress={() => router.push('/onboarding/timeframe')} />}
    >
      <View style={styles.figureWrap}>
        <Text style={styles.figure}>{cad(goal)}</Text>
        <Text style={styles.per}>per month</Text>
      </View>
      <GoldSlider
        min={50}
        max={4000}
        step={50}
        value={goal}
        onChange={setGoal}
        accessibilityLabel="monthly income goal"
        leftLabel="$50"
        rightLabel="$4,000"
      />
      <Text style={styles.copy}>
        {cad(goal)} a month is {cad(goal * 12)} a year. On a {cad(STARTING_BALANCE)} paper balance, that is a {(pace * 100).toFixed(0)}% yearly pace.
      </Text>
      <Text style={styles.copy}>
        At the indicative yields stored in the app, this ETF mix produces about {cad(range.low)} to {cad(range.high)} a month. Those yields are not a live dividend quote. The coach will not raise risk to close a gap. You can still keep a bigger number as a planning target.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  figureWrap: {
    alignItems: 'center',
    marginTop: 12,
    marginBottom: 8,
  },
  figure: {
    color: theme.goldBright,
    fontFamily: fonts.display,
    fontSize: 56,
    lineHeight: 60,
  },
  per: {
    color: theme.muted,
    fontFamily: fonts.medium,
    fontSize: 14,
  },
  copy: {
    color: theme.muted,
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 22,
    marginTop: 14,
  },
});
