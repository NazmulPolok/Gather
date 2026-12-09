import { create } from 'zustand';

import type { AuthUser } from '@/api/types/auth';

import { tokenStorage } from './tokenStorage';

export type SessionStatus = 'loading' | 'signedOut' | 'signedIn';

type SessionState = {
  status: SessionStatus;
  token: string | null;
  user: AuthUser | null;
  /** Restores the saved token, shows the app, then validates the token with the server. Runs once at startup. */
  hydrate: (loadUser: (token: string) => Promise<AuthUser>) => Promise<void>;
  signIn: (token: string, user: AuthUser) => Promise<void>;
  /** Swaps in a renewed token (refresh, "sign out of other devices", password reset). */
  replaceToken: (token: string) => Promise<void>;
  setUser: (user: AuthUser) => void;
  /** Clears the token and every in-memory copy. Cache clearing is triggered in `session.ts`. */
  signOut: () => Promise<void>;
};

function isUnauthorized(e: unknown): boolean {
  return typeof e === 'object' && e !== null && (e as { status?: number }).status === 401;
}

export const useSessionStore = create<SessionState>((set, get) => ({
  status: 'loading',
  token: null,
  user: null,

  hydrate: async (loadUser) => {
    const saved = await tokenStorage.get();
    if (!saved) {
      set({ status: 'signedOut', token: null, user: null });
      return;
    }
    // Show the app immediately with the saved token and validate it in the background, so the splash
    // screen never waits on a slow or offline server. A 401 from validation signs the user out.
    set({ status: 'signedIn', token: saved });
    try {
      const user = await loadUser(saved);
      if (get().token === saved) set({ user });
    } catch (e) {
      if (isUnauthorized(e) && get().token === saved) await get().signOut();
      // Otherwise (offline, server down) keep the session; the user loads on the next successful request.
    }
  },

  signIn: async (token, user) => {
    await tokenStorage.set(token);
    set({ status: 'signedIn', token, user });
  },

  replaceToken: async (token) => {
    await tokenStorage.set(token);
    set({ token });
  },

  setUser: (user) => set({ user }),

  signOut: async () => {
    set({ status: 'signedOut', token: null, user: null });
    await tokenStorage.clear();
  },
}));

/** Pure routing decision used by the root layout (kept separate so it can be unit-tested). */
export function routeGuard(status: SessionStatus): {
  ready: boolean;
  showApp: boolean;
  showAuth: boolean;
} {
  return {
    ready: status !== 'loading',
    showApp: status === 'signedIn',
    showAuth: status === 'signedOut',
  };
}
