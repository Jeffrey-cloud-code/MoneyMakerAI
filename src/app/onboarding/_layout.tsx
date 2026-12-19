import { Redirect, Stack, usePathname } from 'expo-router';

import { theme } from '@/constants/theme';
import { useApp } from '@/lib/app-state';

export default function OnboardingLayout() {
  const { state } = useApp();
  const pathname = usePathname();
  const finishing = pathname === '/onboarding/activate' || pathname === '/onboarding/active';
  if (state.activated && !finishing) {
    return <Redirect href="/dashboard" />;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
        contentStyle: { backgroundColor: theme.stage },
      }}
    />
  );
}
