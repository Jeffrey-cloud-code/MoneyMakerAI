import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { DashboardNav } from '@/components/dashboard-nav';
import { GoldButton } from '@/components/gold-button';
import { RequirePlan } from '@/components/require-plan';
import { Screen } from '@/components/screen';
import { fonts, theme } from '@/constants/theme';
import { useApp } from '@/lib/app-state';
import { cad } from '@/lib/format';
import { sleeveSnapshots } from '@/lib/simulation';
import { SLEEVES } from '@/lib/sleeves';
import type { SleeveId } from '@/lib/types';

const TRADABLE = SLEEVES.filter((sleeve) => sleeve.id !== 'MCSH');

export default function TradeScreen() {
  const { placeTrade } = useApp();
  const [sleeveId, setSleeveId] = useState<SleeveId>('MTEC');
  const [side, setSide] = useState<'buy' | 'sell'>('buy');
  const [amount, setAmount] = useState('200');
  const [note, setNote] = useState('');

  return (
    <RequirePlan>
      {(portfolio) => {
        const snaps = sleeveSnapshots(portfolio);
        const cash = snaps.find((sleeve) => sleeve.id === 'MCSH');
        const picked = snaps.find((sleeve) => sleeve.id === sleeveId);
        const cap = portfolio.guardrails.dailyAdjustmentLimit;
        return (
          <Screen
            field="header"
            dock={<DashboardNav />}
            footer={
              <GoldButton
                label={side === 'buy' ? 'Buy with paper cash' : 'Sell for paper cash'}
                onPress={() => {
                  const dollars = Number(amount);
                  const result = placeTrade(sleeveId, side, dollars);
                  setNote(result.message);
                }}
              />
            }
          >
            <Text style={styles.title}>Paper trade</Text>
            <Text style={styles.body}>
              Buys spend the BIL cash reserve. Sells put the dollars back into BIL. This uses the same daily cap as the coach.
              {cap == null ? ' No fixed daily cap is set.' : ` ${portfolio.adjustmentsOnDay} of ${cap} used on this close.`}
            </Text>
            <Text style={styles.cash}>
              Paper cash {cash ? `${cad(cash.value)} in ${cash.ticker}` : 'unavailable'}
              {picked ? ` · ${picked.ticker} last ${cad(picked.price, 2)}` : ''}
            </Text>
            <View style={styles.row}>
              <Pressable accessibilityRole="button" onPress={() => setSide('buy')} style={[styles.side, side === 'buy' && styles.sideOn]}>
                <Text style={[styles.sideLabel, side === 'buy' && styles.sideLabelOn]}>Buy</Text>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={() => setSide('sell')} style={[styles.side, side === 'sell' && styles.sideOn]}>
                <Text style={[styles.sideLabel, side === 'sell' && styles.sideLabelOn]}>Sell</Text>
              </Pressable>
            </View>
            {TRADABLE.map((sleeve) => {
              const on = sleeve.id === sleeveId;
              const snap = snaps.find((item) => item.id === sleeve.id);
              return (
                <Pressable key={sleeve.id} accessibilityRole="button" onPress={() => setSleeveId(sleeve.id)} style={[styles.choice, on && styles.choiceOn]}>
                  <Text style={[styles.choiceTitle, on && styles.choiceTitleOn]}>
                    {sleeve.ticker} · {sleeve.name}
                  </Text>
                  <Text style={[styles.choiceMeta, on && styles.choiceTitleOn]}>
                    {snap ? `${snap.shares.toFixed(2)} shares · ${cad(snap.value)}` : ''}
                  </Text>
                </Pressable>
              );
            })}
            <Text style={styles.label}>Dollars (USD)</Text>
            <TextInput
              value={amount}
              onChangeText={setAmount}
              keyboardType="decimal-pad"
              style={styles.input}
              accessibilityLabel="Paper trade amount in dollars"
            />
            {note ? <Text style={styles.note}>{note}</Text> : null}
            <Text style={styles.fine}>
              Filled at the latest close in this book, not a live bid. No brokerage is connected, and no real order is sent.
            </Text>
          </Screen>
        );
      }}
    </RequirePlan>
  );
}

const styles = StyleSheet.create({
  title: {
    color: theme.cream,
    fontFamily: fonts.display,
    fontSize: 34,
    lineHeight: 38,
  },
  body: {
    color: theme.muted,
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 8,
  },
  cash: {
    color: theme.teal,
    fontFamily: fonts.medium,
    fontSize: 14,
    marginBottom: 10,
  },
  row: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  side: {
    flex: 1,
    minHeight: 42,
    borderRadius: 21,
    borderWidth: 1,
    borderColor: theme.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sideOn: {
    backgroundColor: theme.gold,
    borderColor: theme.gold,
  },
  sideLabel: {
    color: theme.goldBright,
    fontFamily: fonts.semi,
    fontSize: 15,
  },
  sideLabelOn: {
    color: theme.ink,
  },
  choice: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.lineSoft,
    padding: 12,
    marginBottom: 8,
  },
  choiceOn: {
    borderColor: theme.teal,
    backgroundColor: 'rgba(25, 227, 196, 0.08)',
  },
  choiceTitle: {
    color: theme.cream,
    fontFamily: fonts.medium,
    fontSize: 15,
  },
  choiceTitleOn: {
    color: theme.teal,
  },
  choiceMeta: {
    color: theme.dim,
    fontFamily: fonts.body,
    fontSize: 12,
    marginTop: 2,
  },
  label: {
    color: theme.muted,
    fontFamily: fonts.medium,
    fontSize: 13,
    marginTop: 6,
  },
  input: {
    color: theme.cream,
    fontFamily: fonts.semi,
    fontSize: 22,
    borderBottomWidth: 1,
    borderBottomColor: theme.line,
    paddingVertical: 8,
  },
  note: {
    color: theme.goldBright,
    fontFamily: fonts.medium,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 12,
  },
  fine: {
    color: theme.dim,
    fontFamily: fonts.body,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 12,
  },
});
