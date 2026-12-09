import type { AuthUser } from '@/api/types/auth';
import { clearUserData, ensureFreshToken, needsRefresh, REFRESH_WINDOW_MS } from '@/auth/session';
import { useSessionStore } from '@/auth/sessionStore';
import { storage } from '@/lib/storage';

import { jwtExpiringIn } from './jwtFixtures';

const mockSecure = new Map<string, string>();
jest.mock('@/auth/tokenStorage', () => ({
  tokenStorage: {
    get: async () => mockSecure.get('t') ?? null,
    set: async (v: string) => void mockSecure.set('t', v),
    clear: async () => void mockSecure.delete('t'),
  },
}));

const user: AuthUser = {
  id: 1,
  email: 'a@b.co',
  firstName: 'A',
  lastName: 'B',
  username: 'ab',
  avatarUrl: null,
  nickname: null,
};

function tokenResponse(token: string): Response {
  const body = {
    access_token: token,
    token_type: 'bearer',
    user: { id: 1, email: 'a@b.co', first_name: 'A', last_name: 'B', username: 'ab' },
  };
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

beforeEach(() => {
  mockSecure.clear();
  useSessionStore.setState({ status: 'signedIn', token: null, user });
});
afterEach(() => jest.restoreAllMocks());

describe('needsRefresh', () => {
  it('is false for a fresh token and true inside the window', () => {
    expect(needsRefresh(jwtExpiringIn(REFRESH_WINDOW_MS * 3))).toBe(false);
    expect(needsRefresh(jwtExpiringIn(REFRESH_WINDOW_MS / 2))).toBe(true);
  });
  it('treats an unreadable token as needing refresh', () => {
    expect(needsRefresh('not-a-jwt')).toBe(true);
  });
});

describe('ensureFreshToken', () => {
  it('returns null when signed out', async () => {
    useSessionStore.setState({ token: null });
    await expect(ensureFreshToken()).resolves.toBeNull();
  });

  it('returns a fresh token untouched, without calling the server', async () => {
    const fresh = jwtExpiringIn(REFRESH_WINDOW_MS * 3);
    useSessionStore.setState({ token: fresh });
    const spy = jest.spyOn(globalThis, 'fetch');
    await expect(ensureFreshToken()).resolves.toBe(fresh);
    expect(spy).not.toHaveBeenCalled();
  });

  it('refreshes a token near expiry and stores the new one', async () => {
    const renewed = jwtExpiringIn(REFRESH_WINDOW_MS * 3);
    useSessionStore.setState({ token: jwtExpiringIn(60_000) });
    const spy = jest.spyOn(globalThis, 'fetch').mockResolvedValue(tokenResponse(renewed));
    await expect(ensureFreshToken()).resolves.toBe(renewed);
    expect(useSessionStore.getState().token).toBe(renewed);
    expect(mockSecure.get('t')).toBe(renewed);
    expect(String(spy.mock.calls[0]?.[0])).toBe('http://api.test/api/auth/refresh');
  });

  it('shares one refresh between concurrent callers', async () => {
    const renewed = jwtExpiringIn(REFRESH_WINDOW_MS * 3);
    useSessionStore.setState({ token: jwtExpiringIn(60_000) });
    const spy = jest
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async () => tokenResponse(renewed));
    const results = await Promise.all([ensureFreshToken(), ensureFreshToken(), ensureFreshToken()]);
    expect(results).toEqual([renewed, renewed, renewed]);
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('keeps the current token when the network is down', async () => {
    const old = jwtExpiringIn(60_000);
    useSessionStore.setState({ token: old });
    jest.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Network request failed'));
    await expect(ensureFreshToken()).resolves.toBe(old);
    expect(useSessionStore.getState().status).toBe('signedIn');
  });

  it('signs the user out when the server says the session is over (401)', async () => {
    useSessionStore.setState({ token: jwtExpiringIn(60_000) });
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ detail: 'Session expired. Please sign in again.' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    await ensureFreshToken();
    await new Promise((r) => setTimeout(r, 0));
    expect(useSessionStore.getState().status).toBe('signedOut');
  });
});

describe('clearUserData', () => {
  it('removes cached data but keeps the theme preference', () => {
    storage.setString('theme.preference', 'dark');
    storage.setString('cart:1', '[]');
    storage.setString('REACT_QUERY_OFFLINE_CACHE', '{}');
    clearUserData();
    expect(storage.keys()).toEqual(['theme.preference']);
  });
});
