import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { GoldButton } from '@/components/gold-button';
import { Screen } from '@/components/screen';
import { fonts, theme } from '@/constants/theme';
import { useApp } from '@/lib/app-state';
import type { Timeframe } from '@/lib/types';

const OPTIONS: { id: Timeframe; label: string; detail: string }[] = [
  { id: 'daily', label: 'Daily', detail: 'The coach may rebalance every paper session.' },
  { id: 'weekly', label: 'Weekly', detail: 'A mix check about once every five sessions.' },
  { id: 'monthly', label: 'Monthly', detail: 'A mix check about once every twenty-one sessions.' },
];

export default function TimeframeScreen() {
  const { state, setTimeframe } = useApp();
  const selected = state.draft.timeframe;

  return (
    <Screen
      title="Choose Your Time-frame"
      subtitle="How often should the coach check the paper mix?"
      showBack
      footer={
        <GoldButton
          label="Continue"
          disabled={!selected}
          onPress={() => router.push('/onboarding/review')}
        />
      }
    >
      <View style={styles.list}>
        {OPTIONS.map((option) => {
          const on = option.id === selected;
          return (
            <View key={option.id} style={styles.item}>
              <GoldButton label={on ? `✓  ${option.label}` : option.label} variant={on ? 'solid' : 'ghost'} onPress={() => setTimeframe(option.id)} />
              {on ? <Text style={styles.detail}>{option.detail}</Text> : null}
            </View>
          );
        })}
      </View>
      <Text style={styles.note}>Prices in the simulator move every session either way. Trades wait for the cadence you pick, and they still stop at your daily limit.</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 12,
    marginTop: 8,
  },
  item: {
    gap: 6,
  },
  detail: {
    color: theme.goldBright,
    fontFamily: fonts.body,
    fontSize: 13,
    textAlign: 'center',
  },
  note: {
    color: theme.muted,
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 16,
  },
});
