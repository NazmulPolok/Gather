import { focusManager, onlineManager, QueryClient } from '@tanstack/react-query';
import NetInfo from '@react-native-community/netinfo';
import { AppState, Platform, type AppStateStatus } from 'react-native';

import { isApiError } from './errors';

const STALE_MS = 30_000;
const GC_MS = 24 * 60 * 60 * 1000;
const MAX_RETRIES = 2;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: STALE_MS,
      gcTime: GC_MS,
      // Client errors (4xx) will not succeed on retry; network and 5xx failures may.
      retry: (failureCount, error) =>
        failureCount < MAX_RETRIES &&
        !(isApiError(error) && error.status >= 400 && error.status < 500),
    },
    mutations: { retry: false },
  },
});

/** Wires React Query to the app lifecycle and connectivity. Returns a cleanup function. */
export function wireQueryLifecycle(): () => void {
  const onAppState = (state: AppStateStatus) => {
    if (Platform.OS !== 'web') focusManager.setFocused(state === 'active');
  };
  const appSub = AppState.addEventListener('change', onAppState);
  onlineManager.setEventListener((setOnline) =>
    NetInfo.addEventListener((s) =>
      setOnline(s.isConnected !== false && s.isInternetReachable !== false),
    ),
  );
  return () => appSub.remove();
}
