import { StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';

import { CopyrightNotice } from '@/components/copyright-notice';
import { GoldButton } from '@/components/gold-button';
import { Screen } from '@/components/screen';
import { Wordmark } from '@/components/wordmark';
import { fonts, theme } from '@/constants/theme';
import { useApp } from '@/lib/app-state';
import { displayName } from '@/lib/format';

export default function SplashScreen() {
  const { state, setName } = useApp();
  const ready = state.activated && state.portfolio;

  return (
    <Screen
      field="hero"
      scroll={false}
      footer={
        <View style={styles.actions}>
          <Text style={styles.label}>What should we call you?</Text>
          <TextInput
            value={state.draft.displayName}
            onChangeText={setName}
            placeholder="Your name"
            placeholderTextColor={theme.dim}
            style={styles.input}
            maxLength={24}
            autoCorrect={false}
          />
          {ready ? (
            <GoldButton
              label={`Welcome back, ${displayName(state.draft.displayName)}`}
              onPress={() => router.push('/dashboard/welcome-back')}
            />
          ) : (
            <GoldButton label="Get Started" onPress={() => router.push('/onboarding/path')} />
          )}
          {ready ? (
            <GoldButton label="Open the dashboard" variant="ghost" onPress={() => router.push('/dashboard')} />
          ) : null}
          <CopyrightNotice centered />
        </View>
      }
    >
      <View style={styles.fill}>
        <View style={styles.hero}>
          <Wordmark large centered tealArc />
          <Text style={styles.tagline}>Automate your income</Text>
          <Text style={styles.note}>
            A personal coach for a pretend portfolio. The $10,000 is paper. No brokerage, no real trades.
          </Text>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
    justifyContent: 'space-between',
    paddingBottom: 12,
  },
  hero: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  tagline: {
    color: theme.teal,
    fontFamily: fonts.display,
    fontSize: 30,
    lineHeight: 34,
    textAlign: 'center',
    marginTop: 8,
  },
  note: {
    color: theme.muted,
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    marginTop: 4,
  },
  actions: {
    gap: 10,
  },
  label: {
    color: theme.muted,
    fontFamily: fonts.medium,
    fontSize: 13,
  },
  input: {
    color: theme.cream,
    fontFamily: fonts.medium,
    fontSize: 18,
    borderBottomWidth: 1,
    borderBottomColor: theme.line,
    paddingVertical: 8,
    marginBottom: 6,
  },
});
