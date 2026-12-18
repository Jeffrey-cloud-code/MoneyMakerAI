import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { GoldButton } from '@/components/gold-button';
import { Screen } from '@/components/screen';
import { fonts, theme } from '@/constants/theme';
import { useApp } from '@/lib/app-state';
import type { PathId } from '@/lib/types';

const PATHS: { id: PathId; label: string }[] = [
  { id: 'build', label: 'Build Automated Income' },
  { id: 'track', label: 'Track My Earnings' },
  { id: 'learn', label: 'Learn How It Works' },
  { id: 'goals', label: 'Set My Income Goals' },
  { id: 'connect', label: 'Connect My Accounts' },
  { id: 'explore', label: 'Explore Automation Tools' },
];

export default function PathScreen() {
  const { state, setPath } = useApp();

  function choose(path: PathId) {
    setPath(path);
    if (state.activated && (path === 'build' || path === 'track' || path === 'goals')) {
      router.push('/dashboard');
      return;
    }
    if (path === 'learn') {
      router.push('/learn');
      return;
    }
    if (path === 'connect') {
      router.push('/connect');
      return;
    }
    if (path === 'explore') {
      router.push(state.activated ? '/dashboard/guardrails' : '/explore');
      return;
    }
    router.push('/onboarding/goal');
  }

  return (
    <Screen title="Choose Your Path" subtitle="Pick a place to start. Every path stays on this phone, and every number is simulated." showBack>
      {state.activated ? (
        <Text style={styles.note}>
          A paper plan is already saved here. Tracking and goals open the dashboard. You can start a fresh plan from the welcome-back screen.
        </Text>
      ) : null}
      <View style={styles.list}>
        {PATHS.map((path) => (
          <GoldButton key={path.id} label={path.label} onPress={() => choose(path.id)} />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 12,
    marginTop: 8,
  },
  note: {
    color: theme.muted,
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 8,
  },
});
