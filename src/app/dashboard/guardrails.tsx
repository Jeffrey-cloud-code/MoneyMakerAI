import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { CopyrightNotice } from '@/components/copyright-notice';
import { DashboardNav } from '@/components/dashboard-nav';
import { GoldButton } from '@/components/gold-button';
import { GuardrailForm } from '@/components/guardrail-form';
import { RequirePlan } from '@/components/require-plan';
import { Screen } from '@/components/screen';
import { Wordmark } from '@/components/wordmark';
import { fonts, theme } from '@/constants/theme';
import { useApp } from '@/lib/app-state';
import { coachStatusLabel, resolveBackendUrl } from '@/services/aiCoach';
import { RECOMMENDED_GUARDRAILS, type Guardrails, type Timeframe } from '@/lib/types';

export default function GuardrailsScreen() {
  const { saveSettings } = useApp();
  return (
    <RequirePlan>
      {(portfolio, state) => (
        <Editor
          initialGuardrails={portfolio.guardrails}
          initialTimeframe={portfolio.timeframe}
          monthlyGoal={state.draft.monthlyIncomeGoal}
          onSave={saveSettings}
        />
      )}
    </RequirePlan>
  );
}

function Editor({
  initialGuardrails,
  initialTimeframe,
  monthlyGoal,
  onSave,
}: {
  initialGuardrails: Guardrails;
  initialTimeframe: Timeframe;
  monthlyGoal: number;
  onSave: (guardrails: Guardrails, timeframe: Timeframe) => void;
}) {
  const [guardrails, setGuardrails] = useState(initialGuardrails);
  const [timeframe, setTimeframe] = useState(initialTimeframe);
  const [savedNote, setSavedNote] = useState('');

  function save(nextGuardrails: Guardrails, nextTimeframe: Timeframe, note: string) {
    onSave(nextGuardrails, nextTimeframe);
    setGuardrails(nextGuardrails);
    setTimeframe(nextTimeframe);
    setSavedNote(note);
  }

  return (
    <Screen
      field="header"
      dock={<DashboardNav />}
      footer={
        <>
          {savedNote ? <Text style={styles.saved}>{savedNote}</Text> : null}
          <GoldButton
            label="Save Guardrails"
            onPress={() =>
              save(
                guardrails,
                timeframe,
                'Saved. The next mix check walks toward this mix, one allowed step at a time. No real account was changed.',
              )
            }
          />
          <GoldButton
            label="Reset to Recommended Settings"
            variant="ghost"
            onPress={() => save(RECOMMENDED_GUARDRAILS, timeframe, 'Recommended guardrails saved. The cadence you picked stays.')}
          />
        </>
      }
    >
      <Wordmark />
      <Text style={styles.title}>Guardrail Settings</Text>
      <Text style={styles.subtitle}>Fine-tune how the coach makes paper decisions. Past sessions stay as they were.</Text>
      <GuardrailForm
        guardrails={guardrails}
        timeframe={timeframe}
        monthlyGoal={monthlyGoal}
        onChange={(nextGuardrails, nextTimeframe) => {
          setGuardrails(nextGuardrails);
          setTimeframe(nextTimeframe);
          setSavedNote('');
        }}
      />
      <CoachConnection />
      <CopyrightNotice />
    </Screen>
  );
}

function CoachConnection() {
  const { state, setAiBackendUrl, testCoachConnection, coachKeyConfigured } = useApp();
  const [url, setUrl] = useState(state.aiBackendUrl ?? '');
  const [note, setNote] = useState('');
  const effective = resolveBackendUrl(url || state.aiBackendUrl);
  const label = coachStatusLabel(state.coachMode, effective, coachKeyConfigured);

  return (
    <View style={styles.coach}>
      <Text style={styles.coachTitle}>Coach connection</Text>
      <Text style={styles.coachStatus}>{label}</Text>
      <Text style={styles.coachHelp}>
        Leave this blank on the website and paper checks use the coach at this same address. Paste a URL here only to override that. The model key stays on the server. If the coach is not ready, the built-in rules run. This app never asks for the key.
      </Text>
      <TextInput
        value={url}
        onChangeText={setUrl}
        autoCapitalize="none"
        autoCorrect={false}
        placeholder="https://your-coach.workers.dev"
        placeholderTextColor={theme.dim}
        style={styles.input}
        accessibilityLabel="Coach backend URL"
      />
      {note ? <Text style={styles.coachHelp}>{note}</Text> : null}
      <GoldButton
        label="Save coach URL"
        onPress={() => {
          setAiBackendUrl(url);
          setNote(
            url.trim()
              ? 'Coach URL saved on this phone.'
              : 'Cleared. The website uses the coach on this same address. A phone build uses the built-in rules unless a URL is saved or set at build time.',
          );
        }}
      />
      <GoldButton
        label="Test connection"
        variant="ghost"
        onPress={() => {
          setAiBackendUrl(url);
          void testCoachConnection(url).then((result) => setNote(result.message));
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  coach: {
    marginTop: 18,
    gap: 8,
  },
  coachTitle: {
    color: theme.cream,
    fontFamily: fonts.semi,
    fontSize: 16,
  },
  coachStatus: {
    color: theme.teal,
    fontFamily: fonts.medium,
    fontSize: 13,
  },
  coachHelp: {
    color: theme.muted,
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 18,
  },
  input: {
    color: theme.cream,
    fontFamily: fonts.body,
    fontSize: 15,
    borderBottomWidth: 1,
    borderBottomColor: theme.line,
    paddingVertical: 8,
  },
  title: {
    color: theme.cream,
    fontFamily: fonts.display,
    fontSize: 34,
    lineHeight: 38,
  },
  subtitle: {
    color: theme.muted,
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 4,
  },
  saved: {
    color: theme.goldBright,
    fontFamily: fonts.medium,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 8,
  },
});
