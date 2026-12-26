import { useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';

import { DashboardNav } from '@/components/dashboard-nav';
import { GoldButton } from '@/components/gold-button';
import { RequirePlan } from '@/components/require-plan';
import { Screen } from '@/components/screen';
import { Wordmark } from '@/components/wordmark';
import { fonts, theme } from '@/constants/theme';
import { useApp } from '@/lib/app-state';
import { displayName, formatShortDate, signedPct } from '@/lib/format';
import { decisionsToText, portfolioStats } from '@/lib/simulation';
import type { Decision } from '@/lib/types';

export default function DecisionsScreen() {
  const { togglePause } = useApp();
  const [exportText, setExportText] = useState<string | null>(null);

  return (
    <RequirePlan>
      {(portfolio, state) => {
        const stats = portfolioStats(portfolio);
        const newest = [...portfolio.decisions].reverse();
        const shown = newest.slice(0, 40);
        const name = displayName(state.draft.displayName);

        async function onExport() {
          const message = decisionsToText(portfolio, name);
          if (Platform.OS === 'web') {
            setExportText(message);
            return;
          }
          try {
            await Share.share({ message, title: 'Ironwell Works paper log' });
          } catch {
            setExportText(message);
          }
        }

        return (
          <Screen
            field="header"
            dock={<DashboardNav />}
            footer={
              <>
                <GoldButton label="Export log" onPress={onExport} />
                <GoldButton label={portfolio.paused ? 'Resume automation' : 'Pause automation'} variant="ghost" onPress={togglePause} />
              </>
            }
          >
            <Wordmark />
            <Text style={styles.title}>Recent AI Decisions</Text>
            <Text style={styles.subtitle}>Every paper move is written down. Trade size is how much of the portfolio moved, not a profit.</Text>
            <View style={styles.stats}>
              <Mini label="Adjustments" value={String(stats.totalAdjustments)} />
              <Mini label="Avg. trade size" value={signedPct(stats.averageTradeSizePct, 1).replace('+', '')} />
              <Mini label="Held off" value={String(stats.blocked)} />
            </View>
            <Text style={styles.compliance}>
              Guardrail compliance means a trade that would break the daily cap is written as held off, not forced through.
            </Text>
            {shown.length === 0 ? <Text style={styles.empty}>No paper trades yet. Run a session from the overview and the coach will write down what it did.</Text> : null}
            {shown.map((decision) => (
              <DecisionCard key={decision.id} decision={decision} />
            ))}
            {newest.length > shown.length ? (
              <Text style={styles.more}>Showing the latest {shown.length} of {newest.length}. Export has the full log.</Text>
            ) : null}
            <ExportModal text={exportText} onClose={() => setExportText(null)} />
          </Screen>
        );
      }}
    </RequirePlan>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.mini}>
      <Text style={styles.miniValue}>{value}</Text>
      <Text style={styles.miniLabel}>{label}</Text>
    </View>
  );
}

function DecisionCard({ decision }: { decision: Decision }) {
  const tone = decision.kind === 'blocked' ? styles.blocked : decision.kind === 'adjust' ? styles.adjust : styles.note;
  const badge = decision.kind === 'adjust' ? 'Adjusted' : decision.kind === 'blocked' ? 'Held off' : 'Note';
  return (
    <View style={styles.card}>
      <View style={styles.cardTop}>
        <Text style={styles.date}>{formatShortDate(decision.at)}</Text>
        <Text style={[styles.badge, tone]}>{badge}</Text>
      </View>
      <Text style={styles.cardTitle}>{decision.title}</Text>
      <Text style={styles.reason}>{decision.reason}</Text>
      {decision.impactPct != null ? <Text style={styles.impact}>Moved {decision.impactPct.toFixed(1)}% of the paper portfolio</Text> : null}
    </View>
  );
}

function ExportModal({ text, onClose }: { text: string | null; onClose: () => void }) {
  return (
    <Modal visible={text != null} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <Text style={styles.sheetTitle}>Paper log</Text>
          <Text style={styles.sheetNote}>Nothing was uploaded. Select the text if you want to copy it.</Text>
          <ScrollView style={styles.logScroll}>
            <Text selectable style={styles.log}>
              {text}
            </Text>
          </ScrollView>
          <Pressable accessibilityRole="button" onPress={onClose} style={styles.close}>
            <Text style={styles.closeLabel}>Close</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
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
  },
  stats: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14,
  },
  mini: {
    flex: 1,
    backgroundColor: theme.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.lineSoft,
    padding: 10,
  },
  miniValue: {
    color: theme.goldBright,
    fontFamily: fonts.semi,
    fontSize: 16,
  },
  miniLabel: {
    color: theme.muted,
    fontFamily: fonts.body,
    fontSize: 11,
    marginTop: 2,
  },
  compliance: {
    color: theme.dim,
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 10,
  },
  empty: {
    color: theme.muted,
    fontFamily: fonts.body,
    fontSize: 15,
    marginTop: 16,
  },
  card: {
    marginTop: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: theme.lineSoft,
    backgroundColor: theme.card,
    gap: 4,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  date: {
    color: theme.dim,
    fontFamily: fonts.medium,
    fontSize: 12,
  },
  badge: {
    fontFamily: fonts.semi,
    fontSize: 11,
    overflow: 'hidden',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  adjust: {
    color: theme.ink,
    backgroundColor: theme.gold,
  },
  blocked: {
    color: theme.cream,
    backgroundColor: '#6E3A32',
  },
  note: {
    color: theme.ink,
    backgroundColor: theme.goldBright,
  },
  cardTitle: {
    color: theme.cream,
    fontFamily: fonts.semi,
    fontSize: 16,
    marginTop: 4,
  },
  reason: {
    color: theme.muted,
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 20,
  },
  impact: {
    color: theme.gold,
    fontFamily: fonts.medium,
    fontSize: 12,
    marginTop: 2,
  },
  more: {
    color: theme.dim,
    fontFamily: fonts.body,
    fontSize: 13,
    marginTop: 12,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    padding: 18,
  },
  sheet: {
    maxHeight: '80%',
    backgroundColor: theme.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.line,
    padding: 16,
    gap: 8,
  },
  sheetTitle: {
    color: theme.cream,
    fontFamily: fonts.display,
    fontSize: 28,
  },
  sheetNote: {
    color: theme.muted,
    fontFamily: fonts.body,
    fontSize: 13,
  },
  logScroll: {
    maxHeight: 320,
  },
  log: {
    color: theme.cream,
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 18,
  },
  close: {
    alignSelf: 'flex-end',
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  closeLabel: {
    color: theme.goldBright,
    fontFamily: fonts.semi,
    fontSize: 15,
  },
});
