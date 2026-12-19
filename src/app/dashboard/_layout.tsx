import { Stack } from 'expo-router';

import { theme } from '@/constants/theme';

export default function DashboardLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: 'fade',
        contentStyle: { backgroundColor: theme.stage },
      }}
    />
  );
}
