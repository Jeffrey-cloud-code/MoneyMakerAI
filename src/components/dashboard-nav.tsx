import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, usePathname } from 'expo-router';

import { fonts, theme } from '@/constants/theme';

const ITEMS = [
  { href: '/dashboard', label: 'Overview' },
  { href: '/dashboard/trade', label: 'Trade' },
  { href: '/dashboard/guardrails', label: 'Limits' },
  { href: '/dashboard/decisions', label: 'Log' },
  { href: '/dashboard/think', label: 'Rules' },
] as const;

export function DashboardNav() {
  const pathname = usePathname();
  return (
    <View style={styles.bar}>
      {ITEMS.map((item) => {
        const on = pathname === item.href;
        return (
          <Pressable key={item.href} accessibilityRole="button" onPress={() => router.replace(item.href)} style={styles.item}>
            <Text style={[styles.label, on && styles.on]}>{item.label}</Text>
            {on ? <View style={styles.dot} /> : <View style={styles.dotHidden} />}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: theme.lineSoft,
    backgroundColor: '#100E0B',
    paddingTop: 8,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  label: {
    color: theme.dim,
    fontFamily: fonts.medium,
    fontSize: 11,
  },
  on: {
    color: theme.teal,
  },
  dot: {
    width: 18,
    height: 2,
    borderRadius: 1,
    backgroundColor: theme.teal,
  },
  dotHidden: {
    width: 4,
    height: 4,
  },
});
