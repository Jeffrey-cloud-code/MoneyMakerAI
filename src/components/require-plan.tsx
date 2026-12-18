import type { ReactNode } from 'react';
import { Redirect } from 'expo-router';

import { useApp } from '@/lib/app-state';
import type { AppState, Portfolio } from '@/lib/types';

export function RequirePlan({ children }: { children: (portfolio: Portfolio, state: AppState) => ReactNode }) {
  const { state } = useApp();
  if (!state.activated || !state.portfolio) {
    return <Redirect href="/" />;
  }
  return children(state.portfolio, state);
}
