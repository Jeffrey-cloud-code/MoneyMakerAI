import { useEffect, useState } from 'react';
import { Redirect, router } from 'expo-router';

import { GoldButton } from '@/components/gold-button';
import { Card, InfoRow, Screen } from '@/components/screen';
import { useApp } from '@/lib/app-state';
import { cad, freedomLabel, limitLabel, riskLabel, timeframeLabel } from '@/lib/format';
import { STARTING_BALANCE } from '@/lib/simulation';

export default function ActivateScreen() {
  const { state, activate } = useApp();
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (busy && state.activated) {
      router.replace('/onboarding/active');
    }
  }, [busy, state.activated]);
  if (!state.draft.timeframe) {
    return <Redirect href="/onboarding/timeframe" />;
  }

  function onActivate() {
    if (busy) return;
    setBusy(true);
    activate();
  }

  return (
    <Screen
      title="Ready To Activate Your Plan"
      subtitle="Once you activate, the coach runs a paper history and then waits for the next session. No real money moves."
      showBack
      footer={
        <>
          <GoldButton label={busy ? 'Reading prices…' : 'Activate Plan'} disabled={busy} onPress={onActivate} />
          <GoldButton label="Go Back" variant="ghost" onPress={() => router.back()} />
        </>
      }
    >
      <Card>
        <InfoRow label="Income goal" value={`${cad(state.draft.monthlyIncomeGoal)} / month`} tone="gold" />
        <InfoRow label="Time-frame" value={timeframeLabel(state.draft.timeframe)} />
        <InfoRow label="Risk" value={riskLabel(state.draft.guardrails.riskLevel)} />
        <InfoRow label="Freedom" value={freedomLabel(state.draft.guardrails.automationFreedom)} />
        <InfoRow label="Daily limit" value={limitLabel(state.draft.guardrails.dailyAdjustmentLimit)} />
        <InfoRow label="Automation" value="Ready" />
        <InfoRow label="Guardrails" value="Will be active" />
        <InfoRow label="Paper balance" value={cad(STARTING_BALANCE)} />
      </Card>
    </Screen>
  );
}
