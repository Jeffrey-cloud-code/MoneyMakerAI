import { type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';

import { ShieldMark } from '@/components/shield-mark';
import { fonts, theme } from '@/constants/theme';

export function Screen({
  children,
  title,
  subtitle,
  footer,
  dock,
  scroll = true,
  onBack,
  showBack = false,
  field = 'quiet',
}: {
  children: ReactNode;
  title?: string;
  subtitle?: string;
  footer?: ReactNode;
  dock?: ReactNode;
  scroll?: boolean;
  onBack?: () => void;
  showBack?: boolean;
  /** Static gold glow. Hero is the splash and the plan-active screen. Header is the dashboard top. */
  field?: 'quiet' | 'hero' | 'header';
}) {
  const insets = useSafeAreaInsets();
  const body = (
    <View style={styles.body}>
      {showBack ? (
        <Pressable
          accessibilityRole="button"
          onPress={onBack ?? (() => router.back())}
          hitSlop={10}
          style={styles.backHit}
        >
          <Text style={styles.back}>‹ Back</Text>
        </Pressable>
      ) : null}
      {title ? <Text style={styles.title}>{title}</Text> : null}
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      {children}
    </View>
  );

  return (
    <View style={styles.stage}>
      <View style={[styles.phone, { paddingTop: insets.top + 8 }]}>
        <View pointerEvents="none" style={[styles.topGlow, field !== 'quiet' && styles.topGlowStrong]} />
        {field === 'hero' ? <View pointerEvents="none" style={styles.bottomGlow} /> : null}
        <Sparkles field={field} />
        <View style={styles.bannerWrap}>
          <Text style={styles.banner} adjustsFontSizeToFit numberOfLines={1}>
            Simulation mode, not financial advice
          </Text>
        </View>
        {scroll ? (
          <ScrollView
            style={styles.flex}
            contentContainerStyle={[styles.scroll, { paddingBottom: footer || dock ? 36 : insets.bottom + 28 }]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {body}
          </ScrollView>
        ) : (
          <View style={[styles.flex, styles.scroll]}>{body}</View>
        )}
        {footer ? (
          <View style={[styles.footer, { paddingBottom: dock ? 8 : Math.max(insets.bottom, 16) }]}>{footer}</View>
        ) : null}
        {dock ? <View style={{ paddingBottom: Math.max(insets.bottom, 10) }}>{dock}</View> : null}
      </View>
    </View>
  );
}

function Sparkles({ field }: { field: 'quiet' | 'hero' | 'header' }) {
  const dots =
    field === 'hero'
      ? [
          { top: 70, left: 24, size: 3, opacity: 0.7 },
          { top: 110, right: 40, size: 2, opacity: 0.55 },
          { top: 160, left: 48, size: 2, opacity: 0.4, teal: true },
          { top: 210, right: 28, size: 3, opacity: 0.5 },
          { top: 260, left: 18, size: 2, opacity: 0.35 },
          { top: 320, right: 70, size: 2, opacity: 0.45, teal: true },
          { top: 380, left: 36, size: 2, opacity: 0.3 },
          { bottom: 160, right: 22, size: 3, opacity: 0.4 },
          { bottom: 90, left: 30, size: 2, opacity: 0.35 },
          { top: 48, left: 120, size: 2, opacity: 0.4 },
        ]
      : field === 'header'
        ? [
            { top: 28, right: 36, size: 3, opacity: 0.6 },
            { top: 64, left: 22, size: 2, opacity: 0.45 },
            { top: 96, right: 80, size: 2, opacity: 0.4, teal: true },
            { top: 140, left: 40, size: 2, opacity: 0.3 },
            { top: 48, left: 150, size: 2, opacity: 0.35 },
          ]
        : [
            { top: 86, left: 28, size: 3, opacity: 0.45 },
            { top: 150, right: 36, size: 2, opacity: 0.3 },
            { bottom: 160, right: 24, size: 2, opacity: 0.28 },
          ];
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {dots.map((dot, index) => (
        <View
          key={index}
          style={{
            position: 'absolute',
            top: dot.top,
            left: dot.left,
            right: dot.right,
            bottom: dot.bottom,
            width: dot.size,
            height: dot.size,
            borderRadius: dot.size,
            backgroundColor: 'teal' in dot && dot.teal ? theme.teal : theme.goldBright,
            opacity: dot.opacity,
          }}
        />
      ))}
    </View>
  );
}

export function Card({ children }: { children: ReactNode }) {
  return <View style={styles.card}>{children}</View>;
}

export function InfoRow({ label, value, tone = 'cream' }: { label: string; value: string; tone?: 'cream' | 'gold' | 'teal' | 'down' }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <View style={styles.infoValueWrap}>
        {tone === 'teal' ? <ShieldMark /> : null}
        <Text style={[styles.infoValue, tone === 'gold' && styles.goldText, tone === 'teal' && styles.tealText, tone === 'down' && styles.downText]}>
          {value}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    flex: 1,
    backgroundColor: theme.stage,
    alignItems: 'center',
  },
  phone: {
    flex: 1,
    width: '100%',
    maxWidth: 460,
    backgroundColor: theme.bg,
    overflow: 'hidden',
    ...(Platform.OS === 'web'
      ? { borderLeftWidth: 1, borderRightWidth: 1, borderColor: '#2A2118' }
      : null),
  },
  flex: {
    flex: 1,
  },
  scroll: {
    paddingHorizontal: 22,
  },
  body: {
    flexGrow: 1,
    gap: 4,
  },
  bannerWrap: {
    marginHorizontal: 22,
    marginBottom: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: 'rgba(226, 172, 85, 0.08)',
    paddingVertical: 7,
    paddingHorizontal: 12,
  },
  banner: {
    color: theme.goldBright,
    fontFamily: fonts.medium,
    fontSize: 12,
    textAlign: 'center',
    letterSpacing: 0.2,
  },
  backHit: {
    alignSelf: 'flex-start',
    marginBottom: 6,
  },
  back: {
    color: theme.gold,
    fontFamily: fonts.medium,
    fontSize: 15,
  },
  title: {
    color: theme.cream,
    fontFamily: fonts.display,
    fontSize: 34,
    lineHeight: 38,
    marginBottom: 6,
  },
  subtitle: {
    color: theme.muted,
    fontFamily: fonts.body,
    fontSize: 15.5,
    lineHeight: 22,
    marginBottom: 16,
  },
  footer: {
    paddingHorizontal: 22,
    paddingTop: 12,
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: theme.lineSoft,
    backgroundColor: 'rgba(12, 10, 8, 0.96)',
  },
  card: {
    backgroundColor: theme.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.line,
    padding: 16,
    marginTop: 12,
    gap: 8,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 4,
  },
  infoLabel: {
    color: theme.muted,
    fontFamily: fonts.body,
    fontSize: 14,
    flex: 1,
  },
  infoValue: {
    color: theme.cream,
    fontFamily: fonts.medium,
    fontSize: 14,
    textAlign: 'right',
    flexShrink: 1,
  },
  infoValueWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 1,
  },
  goldText: {
    color: theme.goldBright,
  },
  tealText: {
    color: theme.teal,
  },
  downText: {
    color: theme.down,
  },
  topGlow: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: theme.glow,
    top: -120,
    right: -80,
  },
  topGlowStrong: {
    width: 340,
    height: 280,
    borderRadius: 170,
    backgroundColor: 'rgba(226, 168, 74, 0.22)',
    top: -90,
    right: -60,
  },
  bottomGlow: {
    position: 'absolute',
    left: -30,
    right: -30,
    bottom: -90,
    height: 220,
    borderRadius: 120,
    backgroundColor: 'rgba(196, 138, 50, 0.13)',
  },
});
