import { StyleSheet, Text } from 'react-native';

import { fonts, theme } from '@/constants/theme';

export const COPYRIGHT_NOTICE = '© 2026 Ironwell Works. All rights reserved.';

export function CopyrightNotice({ centered = false }: { centered?: boolean }) {
  return <Text style={[styles.notice, centered && styles.centered]}>{COPYRIGHT_NOTICE}</Text>;
}

const styles = StyleSheet.create({
  notice: {
    color: theme.dim,
    fontFamily: fonts.body,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 16,
  },
  centered: {
    textAlign: 'center',
  },
});
