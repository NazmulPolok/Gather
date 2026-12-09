import type { AuthUser } from '@/api/types/auth';
import { routeGuard, useSessionStore } from '@/auth/sessionStore';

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

beforeEach(() => {
  mockSecure.clear();
  useSessionStore.setState({ status: 'loading', token: null, user: null });
});

describe('session store', () => {
  it('starts signed out when no token is saved', async () => {
    await useSessionStore.getState().hydrate(jest.fn());
    expect(useSessionStore.getState().status).toBe('signedOut');
  });

  it('restores a saved session and loads the user', async () => {
    mockSecure.set('t', 'saved');
    await useSessionStore.getState().hydrate(async () => user);
    const s = useSessionStore.getState();
    expect([s.status, s.token, s.user?.username]).toEqual(['signedIn', 'saved', 'ab']);
  });

  it('shows the app before the server answers (no splash wait)', async () => {
    mockSecure.set('t', 'saved');
    let release: (u: AuthUser) => void = () => undefined;
    const pending = new Promise<AuthUser>((resolve) => (release = resolve));
    const done = useSessionStore.getState().hydrate(() => pending);
    await new Promise((r) => setTimeout(r, 0));
    expect(useSessionStore.getState().status).toBe('signedIn');
    release(user);
    await done;
    expect(useSessionStore.getState().user).toEqual(user);
  });

  it('signs out and deletes the token when validation returns 401', async () => {
    mockSecure.set('t', 'revoked');
    await useSessionStore.getState().hydrate(() => Promise.reject({ status: 401 }));
    expect(useSessionStore.getState().status).toBe('signedOut');
    expect(mockSecure.has('t')).toBe(false);
  });

  it('keeps the session when validation fails because the network is down', async () => {
    mockSecure.set('t', 'saved');
    await useSessionStore.getState().hydrate(() => Promise.reject({ status: 0 }));
    expect(useSessionStore.getState().status).toBe('signedIn');
    expect(mockSecure.get('t')).toBe('saved');
  });

  it('signIn stores the token securely and sets the user', async () => {
    await useSessionStore.getState().signIn('abc', user);
    expect(mockSecure.get('t')).toBe('abc');
    expect(useSessionStore.getState().user).toEqual(user);
  });

  it('replaceToken swaps the token (fresh token after revoke-others or refresh)', async () => {
    await useSessionStore.getState().signIn('old', user);
    await useSessionStore.getState().replaceToken('new');
    expect(mockSecure.get('t')).toBe('new');
    expect(useSessionStore.getState().token).toBe('new');
  });

  it('signOut clears the token and user', async () => {
    await useSessionStore.getState().signIn('abc', user);
    await useSessionStore.getState().signOut();
    const s = useSessionStore.getState();
    expect([s.status, s.token, s.user, mockSecure.has('t')]).toEqual([
      'signedOut',
      null,
      null,
      false,
    ]);
  });
});

describe('route guard', () => {
  it('holds the splash while loading and shows exactly one stack otherwise', () => {
    expect(routeGuard('loading')).toEqual({ ready: false, showApp: false, showAuth: false });
    expect(routeGuard('signedOut')).toEqual({ ready: true, showApp: false, showAuth: true });
    expect(routeGuard('signedIn')).toEqual({ ready: true, showApp: true, showAuth: false });
  });
});
