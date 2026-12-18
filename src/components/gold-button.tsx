import { Pressable, StyleSheet, Text } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

import { fonts, theme } from '@/constants/theme';

export function GoldButton({
  label,
  onPress,
  variant = 'solid',
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  variant?: 'solid' | 'ghost';
  disabled?: boolean;
}) {
  if (variant === 'ghost') {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => [styles.ghost, disabled && styles.disabled, pressed && !disabled && styles.pressed]}
      >
        <Text style={styles.ghostLabel}>{label}</Text>
      </Pressable>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.solidWrap, disabled && styles.disabled, pressed && !disabled && styles.pressed]}
    >
      <LinearGradient colors={['#F6D7A2', '#E2AC55', '#C48A32']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.solid}>
        <Text style={styles.solidLabel}>{label}</Text>
      </LinearGradient>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  solidWrap: {
    borderRadius: 28,
    overflow: 'hidden',
  },
  solid: {
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  solidLabel: {
    color: theme.ink,
    fontFamily: fonts.semi,
    fontSize: 16,
    textAlign: 'center',
  },
  ghost: {
    minHeight: 52,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: theme.line,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
    backgroundColor: 'rgba(226, 172, 85, 0.06)',
  },
  ghostLabel: {
    color: theme.goldBright,
    fontFamily: fonts.semi,
    fontSize: 16,
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.86,
  },
  disabled: {
    opacity: 0.4,
  },
});
