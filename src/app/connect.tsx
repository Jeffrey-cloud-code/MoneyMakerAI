import { StyleSheet, Text } from 'react-native';
import { router } from 'expo-router';

import { GoldButton } from '@/components/gold-button';
import { Card, InfoRow, Screen } from '@/components/screen';
import { fonts, theme } from '@/constants/theme';
import { useApp } from '@/lib/app-state';
import { cad } from '@/lib/format';
import { STARTING_BALANCE } from '@/lib/simulation';

export default function ConnectScreen() {
  const { state } = useApp();
  return (
    <Screen
      title="Connect My Accounts"
      subtitle="There is nothing to connect. Ironwell Works does not link to a bank, a broker, or a card."
      showBack
      footer={
        state.activated ? (
          <GoldButton label="Back to the dashboard" onPress={() => router.replace('/dashboard')} />
        ) : (
          <GoldButton label="Use the paper balance" onPress={() => router.push('/onboarding/goal')} />
        )
      }
    >
      <Card>
        <InfoRow label="Paper balance on this phone" value={cad(STARTING_BALANCE)} tone="gold" />
        <InfoRow label="Bank connection" value="None" />
        <InfoRow label="Brokerage connection" value="None" />
      </Card>
      <Text style={styles.body}>
        The balance stays in the app’s storage on this phone. Clearing Expo Go’s data, or uninstalling it, can erase the paper plan. No account is opened anywhere else.
      </Text>
      <Text style={styles.body}>
        In Canada, handling investments for someone else needs securities registration. This screen is a reminder that the app does not do that work.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: {
    color: theme.muted,
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 22,
    marginTop: 14,
  },
});
