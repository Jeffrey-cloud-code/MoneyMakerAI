import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { fonts, theme } from '@/constants/theme';

export function GoldSlider({
  min,
  max,
  step,
  value,
  onChange,
  accessibilityLabel,
  leftLabel,
  rightLabel,
}: {
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (value: number) => void;
  accessibilityLabel: string;
  leftLabel?: string;
  rightLabel?: string;
}) {
  const [width, setWidth] = useState(1);
  const ratio = max === min ? 0 : (value - min) / (max - min);

  function setFromX(locationX: number) {
    const nextRatio = Math.min(1, Math.max(0, locationX / width));
    const raw = min + nextRatio * (max - min);
    const stepped = Math.round(raw / step) * step;
    const clamped = Math.min(max, Math.max(min, Number(stepped.toFixed(4))));
    onChange(clamped);
  }

  function nudge(direction: -1 | 1) {
    const next = Math.min(max, Math.max(min, Number((value + direction * step).toFixed(4))));
    onChange(next);
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Decrease ${accessibilityLabel}`}
          onPress={() => nudge(-1)}
          style={styles.nudge}
        >
          <Text style={styles.nudgeLabel}>−</Text>
        </Pressable>
        <View
          style={styles.trackHit}
          onLayout={(event) => setWidth(Math.max(1, event.nativeEvent.layout.width))}
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onResponderGrant={(event) => setFromX(event.nativeEvent.locationX)}
          onResponderMove={(event) => setFromX(event.nativeEvent.locationX)}
          accessibilityRole="adjustable"
          accessibilityLabel={accessibilityLabel}
        >
          <View style={styles.track} />
          <View style={[styles.fill, { width: `${ratio * 100}%` }]} />
          <View style={[styles.thumb, { left: Math.max(0, ratio * width - 11) }]} />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Increase ${accessibilityLabel}`}
          onPress={() => nudge(1)}
          style={styles.nudge}
        >
          <Text style={styles.nudgeLabel}>+</Text>
        </Pressable>
      </View>
      {leftLabel || rightLabel ? (
        <View style={styles.ends}>
          <Text style={styles.end}>{leftLabel}</Text>
          <Text style={styles.end}>{rightLabel}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginTop: 8,
    gap: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  nudge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.line,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(226, 172, 85, 0.08)',
  },
  nudgeLabel: {
    color: theme.goldBright,
    fontFamily: fonts.semi,
    fontSize: 20,
    lineHeight: 22,
  },
  trackHit: {
    flex: 1,
    height: 36,
    justifyContent: 'center',
  },
  track: {
    height: 4,
    borderRadius: 2,
    backgroundColor: '#3A3126',
  },
  fill: {
    position: 'absolute',
    left: 0,
    height: 4,
    borderRadius: 2,
    backgroundColor: theme.gold,
  },
  thumb: {
    position: 'absolute',
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: theme.goldBright,
    borderWidth: 2,
    borderColor: theme.ink,
  },
  ends: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 46,
  },
  end: {
    color: theme.dim,
    fontFamily: fonts.body,
    fontSize: 12,
  },
});
