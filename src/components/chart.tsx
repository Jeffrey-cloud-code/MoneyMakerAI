import { useId, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { fonts, theme } from '@/constants/theme';
import { formatShortDate } from '@/lib/format';
import type { Snapshot } from '@/lib/types';

export function PerformanceChart({ points, height = 168 }: { points: Snapshot[]; height?: number }) {
  const [width, setWidth] = useState(0);
  const fillId = `tealFill${useId().replace(/:/g, '')}`;
  const values = points.map((point) => point.value);
  const ready = width > 0 && values.length > 1;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const pad = Math.max((max - min) * 0.18, 1);
  const yMin = min - pad;
  const yMax = max + pad;

  const coords = values.map((value, index) => {
    const x = 8 + (index / (values.length - 1)) * (width - 16);
    const y = 12 + (1 - (value - yMin) / (yMax - yMin)) * (height - 24);
    return { x, y };
  });

  const line = coords.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(' ');
  const last = coords[coords.length - 1];
  const first = coords[0];
  const fill = ready ? `${line} L ${last.x.toFixed(1)} ${height} L ${first.x.toFixed(1)} ${height} Z` : '';

  return (
    <View
      style={styles.wrap}
      onLayout={(event) => {
        setWidth(event.nativeEvent.layout.width);
      }}
    >
      {ready ? (
        <Svg width={width} height={height}>
          <Defs>
            <LinearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={theme.teal} stopOpacity="0.42" />
              <Stop offset="1" stopColor={theme.teal} stopOpacity="0" />
            </LinearGradient>
          </Defs>
          <Path d={fill} fill={`url(#${fillId})`} />
          <Path d={line} stroke={theme.teal} strokeWidth={7} strokeOpacity={0.28} fill="none" strokeLinejoin="round" strokeLinecap="round" />
          <Path d={line} stroke={theme.teal} strokeWidth={2.4} fill="none" strokeLinejoin="round" strokeLinecap="round" />
          <Circle cx={last.x} cy={last.y} r={5.5} fill={theme.teal} opacity={0.28} />
          <Circle cx={last.x} cy={last.y} r={3.5} fill={theme.teal} />
        </Svg>
      ) : (
        <View style={{ height }} />
      )}
      {points.length > 1 ? (
        <View style={styles.axis}>
          <Text style={styles.axisLabel}>{formatShortDate(points[0].at)}</Text>
          <Text style={styles.axisLabel}>{formatShortDate(points[Math.floor(points.length / 2)].at)}</Text>
          <Text style={styles.axisLabel}>{formatShortDate(points[points.length - 1].at)}</Text>
        </View>
      ) : null}
    </View>
  );
}

export function AllocationBar({ segments }: { segments: { color: string; weight: number; name: string }[] }) {
  return (
    <View style={styles.barTrack}>
      {segments
        .filter((segment) => segment.weight > 0.004)
        .map((segment) => (
          <View
            key={segment.name}
            style={{
              width: `${Math.max(segment.weight * 100, 1)}%`,
              backgroundColor: segment.color,
              height: '100%',
            }}
          />
        ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginTop: 8,
  },
  axis: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  axisLabel: {
    color: theme.dim,
    fontFamily: fonts.body,
    fontSize: 12,
  },
  barTrack: {
    flexDirection: 'row',
    height: 10,
    borderRadius: 999,
    overflow: 'hidden',
    backgroundColor: '#2A241C',
    marginTop: 8,
  },
});
