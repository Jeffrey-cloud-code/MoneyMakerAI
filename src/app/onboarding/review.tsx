import { Redirect, router } from 'expo-router';

import { Card, InfoRow, Screen } from '@/components/screen';
import { GoldButton } from '@/components/gold-button';
import { useApp } from '@/lib/app-state';
import { cad, timeframeLabel } from '@/lib/format';
import { STARTING_BALANCE, goalAnnualPace, projectedMonthlyIncome } from '@/lib/simulation';

export default function ReviewScreen() {
  const { state } = useApp();
  if (!state.draft.timeframe) {
    return <Redirect href="/onboarding/timeframe" />;
  }
  const projected = projectedMonthlyIncome(state.draft.guardrails.riskLevel);
  const pace = goalAnnualPace(state.draft.monthlyIncomeGoal);

  return (
    <Screen
      title="Review Your Plan"
      subtitle="One step away from a paper plan. Nothing here touches a real account."
      showBack
      footer={<GoldButton label="Confirm & Continue" onPress={() => router.push('/onboarding/safety')} />}
    >
      <Card>
        <InfoRow label="Income goal" value={`${cad(state.draft.monthlyIncomeGoal)} / month`} tone="gold" />
        <InfoRow label="Time-frame" value={timeframeLabel(state.draft.timeframe)} />
        <InfoRow label="Paper balance" value={cad(STARTING_BALANCE)} />
        <InfoRow label="Mode" value="Simulation" />
      </Card>
      <Card>
        <InfoRow label="Made-up yield at this mix" value={`${cad(projected)} / month`} tone="gold" />
        <InfoRow label="Yearly pace of your goal" value={`${(pace * 100).toFixed(0)}%`} tone={pace > 0.12 ? 'down' : 'cream'} />
      </Card>
    </Screen>
  );
}
