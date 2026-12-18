import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { theme } from '@/constants/theme';

export function GoldOrb({ variant = 'ring', size = 168 }: { variant?: 'ring' | 'check'; size?: number }) {
  return (
    <View style={[styles.wrap, { width: size, height: size }]}>
      <View style={[styles.halo, { width: size, height: size, borderRadius: size / 2 }]} />
      <Svg width={size} height={size} viewBox="0 0 168 168">
        <Circle cx="84" cy="84" r="62" stroke={theme.gold} strokeWidth="2" fill="rgba(226,172,85,0.05)" />
        <Circle cx="84" cy="84" r="74" stroke="rgba(243,215,164,0.45)" strokeWidth="1" fill="none" />
        {variant === 'check' ? (
          <Path
            d="M58 86 L76 104 L112 64"
            stroke={theme.teal}
            strokeWidth="6"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : (
          <Circle cx="84" cy="84" r="18" stroke={theme.goldBright} strokeWidth="1.5" fill="rgba(226,172,85,0.18)" />
        )}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignSelf: 'center',
    marginVertical: 12,
  },
  halo: {
    position: 'absolute',
    backgroundColor: 'rgba(226, 172, 85, 0.08)',
  },
});
