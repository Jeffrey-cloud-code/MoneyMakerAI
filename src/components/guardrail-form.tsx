import { Pressable, StyleSheet, Text, View } from 'react-native';

import { fonts, theme } from '@/constants/theme';
import { freedomLabel, riskLabel, timeframeLabel } from '@/lib/format';
import { projectedMonthlyIncome } from '@/lib/simulation';
import { cad } from '@/lib/format';
import type { AutomationFreedom, Guardrails, RiskLevel, Timeframe } from '@/lib/types';
import { GoldSlider } from '@/components/slider';

const RISKS: RiskLevel[] = ['conservative', 'balanced', 'aggressive'];
const FREEDOMS: AutomationFreedom[] = ['minimal', 'moderate', 'full'];
const CADENCES: Timeframe[] = ['daily', 'weekly', 'monthly'];
const LIMIT_STOPS: Array<number | null> = [1, 2, 3, 4, 5, 8, null];

const RISK_COPY: Record<RiskLevel, string> = {
  conservative: 'Calmer paper mix. More bonds, dividends, and cash.',
  balanced: 'A middle mix of the broad market, income, and a little growth.',
  aggressive: 'More tech, energy, and health. Wider paper swings. The daily cap still applies.',
};

const FREEDOM_COPY: Record<AutomationFreedom, string> = {
  minimal: 'Trades only when a sleeve is far from its target, and only a small step.',
  moderate: 'Trades a medium gap, and takes a medium step.',
  full: 'Tighter band and larger steps. Still stops at the daily cap.',
};

function limitIndex(limit: number | null): number {
  const index = LIMIT_STOPS.findIndex((stop) => stop === limit);
  return index === -1 ? 2 : index;
}

export function GuardrailForm({
  guardrails,
  timeframe,
  monthlyGoal,
  onChange,
}: {
  guardrails: Guardrails;
  timeframe: Timeframe;
  monthlyGoal: number;
  onChange: (guardrails: Guardrails, timeframe: Timeframe) => void;
}) {
  const projected = projectedMonthlyIncome(guardrails.riskLevel);
  const index = limitIndex(guardrails.dailyAdjustmentLimit);
  const limitText =
    guardrails.dailyAdjustmentLimit == null
      ? 'No fixed cap. Each sleeve can be adjusted once per session.'
      : `The coach may make ${guardrails.dailyAdjustmentLimit} paper adjustment${guardrails.dailyAdjustmentLimit === 1 ? '' : 's'} on a check day, then it stops and writes that down.`;

  return (
    <View style={styles.wrap}>
      <View style={styles.yieldBox}>
        <Text style={styles.yieldTitle}>Paper yield at this mix</Text>
        <Text style={styles.yieldValue}>about {cad(projected)} / month</Text>
        <Text style={styles.copy}>
          Your goal is {cad(monthlyGoal)} / month. Yields here are indicative figures stored in the app, not a live dividend quote. The calmer mix shows a bigger paper cheque because BND, SCHD, and BIL yield more than QQQ in these figures. Raising risk does not raise that cheque.
          {projected + 1 >= monthlyGoal
            ? ' The indicative yields can cover a goal this size. That is still not a promise.'
            : ' The coach will not break these guardrails to chase the gap.'}
        </Text>
      </View>

      <Text style={styles.heading}>Risk level</Text>
      <Segmented
        options={RISKS.map((risk) => ({ id: risk, label: riskLabel(risk) }))}
        selected={guardrails.riskLevel}
        onSelect={(riskLevel) => onChange({ ...guardrails, riskLevel }, timeframe)}
      />
      <Text style={styles.copy}>{RISK_COPY[guardrails.riskLevel]}</Text>

      <Text style={styles.heading}>Automation freedom</Text>
      <Segmented
        options={FREEDOMS.map((freedom) => ({
          id: freedom,
          label: freedom === 'full' ? 'Full auto' : freedomLabel(freedom),
        }))}
        selected={guardrails.automationFreedom}
        onSelect={(automationFreedom) => onChange({ ...guardrails, automationFreedom }, timeframe)}
      />
      <Text style={styles.copy}>{FREEDOM_COPY[guardrails.automationFreedom]}</Text>

      <Text style={styles.heading}>Daily adjustment limit</Text>
      <Text style={styles.limitValue}>
        {guardrails.dailyAdjustmentLimit == null ? 'Unlimited' : String(guardrails.dailyAdjustmentLimit)}
      </Text>
      <GoldSlider
        min={0}
        max={LIMIT_STOPS.length - 1}
        step={1}
        value={index}
        accessibilityLabel="daily adjustment limit"
        leftLabel="1"
        rightLabel="Unlimited"
        onChange={(next) => onChange({ ...guardrails, dailyAdjustmentLimit: LIMIT_STOPS[next] }, timeframe)}
      />
      <Text style={styles.copy}>{limitText}</Text>

      <Text style={styles.heading}>Check cadence</Text>
      <Segmented
        options={CADENCES.map((cadence) => ({ id: cadence, label: timeframeLabel(cadence) }))}
        selected={timeframe}
        onSelect={(next) => onChange(guardrails, next)}
      />
      <Text style={styles.copy}>
        Prices wiggle every paper session. Trades only happen on this cadence, and only inside the limits above.
      </Text>
    </View>
  );
}

function Segmented<T extends string>({
  options,
  selected,
  onSelect,
}: {
  options: { id: T; label: string }[];
  selected: T;
  onSelect: (id: T) => void;
}) {
  return (
    <View style={styles.segment}>
      {options.map((option) => {
        const on = option.id === selected;
        return (
          <Pressable
            key={option.id}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => onSelect(option.id)}
            style={[styles.segmentItem, on && styles.segmentOn]}
          >
            <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.segmentLabel, on && styles.segmentLabelOn]}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 8,
    paddingBottom: 8,
  },
  heading: {
    color: theme.cream,
    fontFamily: fonts.semi,
    fontSize: 15,
    marginTop: 14,
  },
  copy: {
    color: theme.muted,
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 20,
  },
  limitValue: {
    color: theme.goldBright,
    fontFamily: fonts.semi,
    fontSize: 32,
    lineHeight: 36,
  },
  segment: {
    flexDirection: 'row',
    gap: 8,
  },
  segmentItem: {
    flex: 1,
    minHeight: 42,
    borderRadius: 21,
    borderWidth: 1,
    borderColor: theme.line,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
    backgroundColor: 'rgba(226, 172, 85, 0.04)',
  },
  segmentOn: {
    backgroundColor: theme.gold,
    borderColor: theme.gold,
  },
  segmentLabel: {
    color: theme.goldBright,
    fontFamily: fonts.medium,
    fontSize: 13,
  },
  segmentLabelOn: {
    color: theme.ink,
  },
  yieldBox: {
    marginTop: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: theme.card,
    gap: 4,
  },
  yieldTitle: {
    color: theme.muted,
    fontFamily: fonts.medium,
    fontSize: 13,
  },
  yieldValue: {
    color: theme.goldBright,
    fontFamily: fonts.semi,
    fontSize: 18,
  },
});
