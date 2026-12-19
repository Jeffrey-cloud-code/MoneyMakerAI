import { StyleSheet, Text } from 'react-native';
import { router } from 'expo-router';

import { GoldButton } from '@/components/gold-button';
import { GoldOrb } from '@/components/orb';
import { RequirePlan } from '@/components/require-plan';
import { Card, InfoRow, Screen } from '@/components/screen';
import { fonts, theme } from '@/constants/theme';
import { formatSessionDate, sessionCount, signedPct } from '@/lib/format';
import { lastSessionWasCheck, portfolioStats, sessionsUntilNextCheck } from '@/lib/simulation';

export default function WelcomeDashboardScreen() {
  return (
    <RequirePlan>
      {(portfolio) => {
        const stats = portfolioStats(portfolio);
        const down = stats.returnPct < 0;
        const checked = lastSessionWasCheck(portfolio.dayIndex, portfolio.timeframe);
        const away = sessionsUntilNextCheck(portfolio.dayIndex, portfolio.timeframe);
        return (
          <Screen
            field="hero"
            title="Welcome to Your Dashboard"
            subtitle="Your paper coach has a history ready. These numbers are simulated."
            footer={
              <>
                <GoldButton label="Enter Dashboard" onPress={() => router.replace('/dashboard')} />
                <GoldButton label="Return Home" variant="ghost" onPress={() => router.replace('/')} />
              </>
            }
          >
            <GoldOrb variant="ring" />
            <Text style={styles.center}>The coach is marking the paper ETF book to daily closes, not sending orders.</Text>
            <Card>
              <InfoRow label="Current status" value={portfolio.paused ? 'Paused' : 'Active'} tone={portfolio.paused ? 'cream' : 'teal'} />
              <InfoRow
                label="Next mix check"
                value={checked ? 'The latest session checked' : `${sessionCount(away)} away`}
              />
              <InfoRow label="Paper result so far" value={signedPct(stats.returnPct)} tone={down ? 'down' : 'teal'} />
              <InfoRow label="Last paper session" value={formatSessionDate(portfolio.lastMarketDay)} />
            </Card>
            <Text style={styles.note}>This is the result so far, not a forecast of what comes next.</Text>
          </Screen>
        );
      }}
    </RequirePlan>
  );
}

const styles = StyleSheet.create({
  center: {
    color: theme.muted,
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
  },
  note: {
    color: theme.dim,
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 14,
    textAlign: 'center',
  },
});
