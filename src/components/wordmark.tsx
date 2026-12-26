import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { fonts, theme } from '@/constants/theme';

export function Wordmark({
  large = false,
  centered = false,
  tealArc = false,
}: {
  large?: boolean;
  centered?: boolean;
  tealArc?: boolean;
}) {
  return (
    <View style={[styles.wrap, centered && styles.centered]}>
      <Text style={[styles.mark, large && styles.large]}>
        Ironwell<Text style={styles.works}> Works</Text>
      </Text>
      <Svg width={large ? 188 : 128} height={tealArc ? 16 : 12} viewBox="0 0 168 16">
        <Path d="M4 9 C 40 3, 90 3, 164 8" stroke={theme.gold} strokeWidth={1.8} fill="none" strokeLinecap="round" />
        {tealArc ? (
          <Path d="M36 12 C 78 4, 118 4, 148 10" stroke={theme.teal} strokeWidth={1.6} fill="none" strokeLinecap="round" />
        ) : null}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  centered: {
    alignItems: 'center',
  },
  mark: {
    color: theme.goldBright,
    fontFamily: fonts.displayItalic,
    fontSize: 28,
    lineHeight: 32,
  },
  large: {
    fontSize: 40,
    lineHeight: 46,
  },
  works: {
    color: theme.gold,
  },
});
