import { Redirect, router } from 'expo-router';

import { GoldButton } from '@/components/gold-button';
import { GuardrailForm } from '@/components/guardrail-form';
import { Screen } from '@/components/screen';
import { useApp } from '@/lib/app-state';
import { RECOMMENDED_GUARDRAILS } from '@/lib/types';

export default function OnboardingGuardrailsScreen() {
  const { state, setGuardrails, setTimeframe } = useApp();
  if (!state.draft.timeframe) {
    return <Redirect href="/onboarding/timeframe" />;
  }
  const timeframe = state.draft.timeframe;

  return (
    <Screen
      title="Guardrail Settings"
      subtitle="Fine-tune how the coach makes paper decisions. You can change these later."
      showBack
      footer={
        <>
          <GoldButton label="Continue" onPress={() => router.push('/onboarding/activate')} />
          <GoldButton
            label="Reset to Recommended Settings"
            variant="ghost"
            onPress={() => {
              setGuardrails(RECOMMENDED_GUARDRAILS);
              setTimeframe(timeframe);
            }}
          />
        </>
      }
    >
      <GuardrailForm
        guardrails={state.draft.guardrails}
        timeframe={timeframe}
        monthlyGoal={state.draft.monthlyIncomeGoal}
        onChange={(guardrails, nextTimeframe) => {
          setGuardrails(guardrails);
          setTimeframe(nextTimeframe);
        }}
      />
    </Screen>
  );
}
