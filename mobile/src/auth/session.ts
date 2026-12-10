import { AppState } from 'react-native';

import { createAuthApi } from '@/api/endpoints/auth';
import { createFeedApi } from '@/api/endpoints/feed';
import { createSocialApi } from '@/api/endpoints/social';
import { createReportsApi } from '@/api/endpoints/reports';
import { createShopApi } from '@/api/endpoints/shop';
import { createWatchApi } from '@/api/endpoints/watch';
import { createChatApi } from '@/api/endpoints/chat';
import { isApiError } from '@/api/errors';
import { createHttpClient } from '@/api/http';
import { queryClient } from '@/api/queryClient';
import { env } from '@/config/env';
import { tokenExpiryMs } from '@/lib/jwt';
import { storage } from '@/lib/storage';

import { useSessionStore } from './sessionStore';

/** Renew when fewer than this many ms remain on the token. */
export const REFRESH_WINDOW_MS = 10 * 60 * 1000;
const THEME_KEY = 'theme.preference';

let inFlight: Promise<void> | null = null;

/** Clears every user-scoped cache: query cache and all MMKV keys except the theme preference. */
export function clearUserData(): void {
  queryClient.clear();
  for (const key of storage.keys()) {
    if (key !== THEME_KEY) storage.remove(key);
  }
}

export function signOutAndClear(): Promise<void> {
  return useSessionStore.getState().signOut();
}

const onUnauthorized = () => {
  void signOutAndClear();
};

/** Used by every authenticated call: renews the token first when it is close to expiry. */
export const http = createHttpClient({
  baseUrl: env.apiUrl,
  getToken: ensureFreshToken,
  onUnauthorized,
});

export const authApi = createAuthApi(http);
export const feedApi = createFeedApi(http);
export const socialApi = createSocialApi(http);
export const watchApi = createWatchApi(http);
export const shopApi = createShopApi(http);
export const reportsApi = createReportsApi(http);
export const chatApi = createChatApi(http, () => useSessionStore.getState().user?.id ?? 0);

// The refresh request itself must not wait on a refresh (that would deadlock), so it reads the token raw.
const refreshApi = createAuthApi(
  createHttpClient({
    baseUrl: env.apiUrl,
    getToken: async () => useSessionStore.getState().token,
    onUnauthorized,
  }),
);

/** True when the token is missing an expiry or will expire within the refresh window. */
export function needsRefresh(token: string, now: number = Date.now()): boolean {
  const exp = tokenExpiryMs(token);
  return exp === null || exp - now < REFRESH_WINDOW_MS;
}

async function refreshOnce(): Promise<void> {
  try {
    const session = await refreshApi.refresh();
    await useSessionStore.getState().replaceToken(session.accessToken);
    useSessionStore.getState().setUser(session.user);
  } catch (e) {
    // 401 already signed the user out via onUnauthorized. Network failures keep the old token.
    if (isApiError(e) && !e.isNetwork && e.status !== 401) throw e;
  }
}

/** Returns a usable token, renewing it first when close to expiry. Concurrent callers share one refresh. */
export async function ensureFreshToken(): Promise<string | null> {
  const token = useSessionStore.getState().token;
  if (!token) return null;
  if (!needsRefresh(token)) return token;
  inFlight ??= refreshOnce().finally(() => {
    inFlight = null;
  });
  try {
    await inFlight;
  } catch {
    // A failed renewal must not block the original request; it will surface its own error.
  }
  return useSessionStore.getState().token;
}

/** Starts session restore, and renews the token whenever the app returns to the foreground. */
export function startSession(): () => void {
  // One place clears caches, whatever caused the sign-out (button, 401, revoked token, failed validation).
  const unsubscribe = useSessionStore.subscribe((state, prev) => {
    if (prev.status === 'signedIn' && state.status === 'signedOut') clearUserData();
  });
  void useSessionStore.getState().hydrate((token) => {
    // Validate with the stored token directly: the store has no token set for callers yet.
    return createAuthApi(
      createHttpClient({
        baseUrl: env.apiUrl,
        getToken: async () => token,
        onUnauthorized: () => undefined,
      }),
    ).me();
  });
  const sub = AppState.addEventListener('change', (state) => {
    if (state === 'active') void ensureFreshToken();
  });
  return () => {
    sub.remove();
    unsubscribe();
  };
}
