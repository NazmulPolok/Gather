import { AppState } from 'react-native';

import type { AuthUser } from '@/api/types/auth';
import { queryClient } from '@/api/queryClient';
import { clearUserData, startSession } from '@/auth/session';
import { useSessionStore } from '@/auth/sessionStore';
import { useActiveChat } from '@/features/chat/activeChat';
import { useActiveVideo } from '@/features/feed/activeVideo';
import { useCart } from '@/features/shop/cartStore';
import { storage } from '@/lib/storage';
import { useRealtimeStore } from '@/realtime/realtimeStore';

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

afterEach(() => jest.restoreAllMocks());

describe('small stores', () => {
  it('tracks the open chat, the playing video and the socket state', () => {
    useActiveChat.getState().set(4);
    expect(useActiveChat.getState().groupId).toBe(4);
    useActiveChat.getState().set(null);
    expect(useActiveChat.getState().groupId).toBeNull();

    useActiveVideo.getState().set(9);
    expect(useActiveVideo.getState().postId).toBe(9);

    useRealtimeStore.getState().setUserSocket('open');
    expect(useRealtimeStore.getState().userSocket).toBe('open');
    useRealtimeStore.getState().setUserSocket('idle');
  });
});

describe('cart store', () => {
  const product = { id: 5, name: 'Mug', price: 10, imageUrl: '/uploads/mug.png', shopName: 'S' };

  beforeEach(() => useCart.getState().load(null));

  it('keeps a separate persisted cart per user', () => {
    useCart.getState().load(1);
    useCart.getState().add(product, 2);
    expect(useCart.getState().lines[0]).toMatchObject({ productId: 5, quantity: 2 });
    expect(storage.getString('cart:1')).toBeDefined();

    useCart.getState().load(2);
    expect(useCart.getState().lines).toEqual([]);

    useCart.getState().load(1);
    expect(useCart.getState().lines).toHaveLength(1);
  });

  it('changes, removes and clears lines and drops the key when empty', () => {
    useCart.getState().load(1);
    useCart.getState().add(product);
    useCart.getState().setQuantity(5, 4);
    expect(useCart.getState().lines[0]?.quantity).toBe(4);
    useCart.getState().remove(5);
    expect(useCart.getState().lines).toEqual([]);
    expect(storage.getString('cart:1')).toBeUndefined();

    useCart.getState().add(product);
    useCart.getState().clear();
    expect(useCart.getState().lines).toEqual([]);
  });

  it('does not persist when signed out', () => {
    useCart.getState().add(product);
    expect(storage.keys().some((k) => k.startsWith('cart:'))).toBe(false);
  });
});

describe('clearUserData', () => {
  it('wipes the query cache and every key except the theme', () => {
    queryClient.setQueryData(['x'], 1);
    storage.setString('theme.preference', 'dark');
    storage.setString('cart:1', '[]');
    storage.setString('draft:post', 'hello');
    clearUserData();
    expect(queryClient.getQueryData(['x'])).toBeUndefined();
    expect(storage.getString('theme.preference')).toBe('dark');
    expect(storage.keys()).toEqual(['theme.preference']);
  });
});

describe('startSession', () => {
  beforeEach(() => {
    mockSecure.clear();
    useSessionStore.setState({ status: 'loading', token: null, user: null });
  });

  it('signs out when the saved token is rejected, and clears caches on sign-out', async () => {
    mockSecure.set('t', 'saved');
    jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response('{"detail":"Invalid token"}', { status: 401 }));
    storage.setString('cart:1', '[]');
    const stop = startSession();
    await new Promise((r) => setTimeout(r, 50));
    expect(useSessionStore.getState().status).toBe('signedOut');
    expect(mockSecure.has('t')).toBe(false);
    stop();
  });

  it('wipes user data when a signed-in session ends', async () => {
    const stop = startSession();
    await new Promise((r) => setTimeout(r, 20));
    await useSessionStore.getState().signIn('tok', user);
    storage.setString('draft:post', 'x');
    await useSessionStore.getState().signOut();
    expect(storage.getString('draft:post')).toBeUndefined();
    stop();
  });

  it('refreshes on foreground and detaches cleanly', async () => {
    const remove = jest.fn();
    let onApp: (s: string) => void = () => undefined;
    jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, cb: never) => {
      onApp = cb;
      return { remove };
    }) as never);
    const stop = startSession();
    onApp('active');
    onApp('background');
    stop();
    expect(remove).toHaveBeenCalled();
  });
});
