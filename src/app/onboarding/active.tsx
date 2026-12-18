import { StyleSheet, Text } from 'react-native';
import { Redirect, router } from 'expo-router';

import { GoldButton } from '@/components/gold-button';
import { GoldOrb } from '@/components/orb';
import { Card, InfoRow, Screen } from '@/components/screen';
import { fonts, theme } from '@/constants/theme';
import { useApp } from '@/lib/app-state';
import { limitLabel, riskLabel } from '@/lib/format';

export default function ActiveScreen() {
  const { state } = useApp();
  if (!state.activated || !state.portfolio) {
    return <Redirect href="/onboarding/activate" />;
  }
  const portfolio = state.portfolio;

  return (
    <Screen
      field="hero"
      title="Your Plan Is Now Active"
      subtitle="The paper coach is on. It will only move the paper ETF book, and only inside the limits you set."
      footer={
        <>
          <GoldButton label="View Dashboard" onPress={() => router.replace('/dashboard/welcome')} />
          <GoldButton label="Return Home" variant="ghost" onPress={() => router.replace('/')} />
        </>
      }
    >
      <GoldOrb variant="check" />
      <Text style={styles.center}>Your paper plan is running on this phone.</Text>
      <Card>
        <InfoRow label="Activation status" value="Active" tone="teal" />
        <InfoRow label="Next paper session" value="When you ask, or next open" />
        <InfoRow label="Automation" value={portfolio.paused ? 'Paused' : 'Running'} tone={portfolio.paused ? 'cream' : 'teal'} />
        <InfoRow label="Guardrails" value="Monitoring" tone="teal" />
        <InfoRow label="Risk" value={riskLabel(portfolio.guardrails.riskLevel)} />
        <InfoRow label="Daily limit" value={limitLabel(portfolio.guardrails.dailyAdjustmentLimit)} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: {
    color: theme.muted,
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    marginBottom: 8,
  },
});
