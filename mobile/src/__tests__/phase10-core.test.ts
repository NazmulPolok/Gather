import { AppState } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import * as SecureStore from 'expo-secure-store';
import * as Haptics from 'expo-haptics';
import { focusManager, onlineManager } from '@tanstack/react-query';

import { ApiError } from '@/api/errors';
import {
  mapGroup,
  mapGroups,
  mapInboxSummaries,
  mapMembers,
  mapMessage,
  mapMessages,
  mapUserSearch,
} from '@/api/chatMappers';
import { queryClient, wireQueryLifecycle } from '@/api/queryClient';
import { queryKeys } from '@/api/queryKeys';
import { UPLOAD_ABORTED, uploadFile } from '@/api/upload';
import { checkApiUrl } from '@/config/apiUrl';
import { parseLegalLinks } from '@/config/legal';
import { tokenStorage } from '@/auth/tokenStorage';
import { haptics } from '@/lib/haptics';
import { dayKey, formatClock, formatDayLabel, formatInboxTime, parseServerDate } from '@/lib/time';
import { decodeFrame, parseGroupEvent, parseUserEvent } from '@/realtime/events';
import { attachSocketLifecycle } from '@/realtime/lifecycle';
import { toWebSocketUrl } from '@/realtime/wsUrl';

describe('chat mappers', () => {
  const rawGroup = {
    id: 1,
    name: 'Team',
    invite_code: 'ABCD1234',
    owner_id: 9,
    join_policy: 'open',
  };

  it('maps a group and applies defaults', () => {
    const g = mapGroup(rawGroup);
    expect(g).toMatchObject({
      id: 1,
      inviteCode: 'ABCD1234',
      groupType: 'group',
      disappearingTimer: 0,
      isArchived: false,
      isMuted: false,
      pinnedMessageId: null,
      directPeer: null,
      avatarUrl: null,
    });
  });

  it('maps a direct peer', () => {
    const g = mapGroup({
      ...rawGroup,
      group_type: 'direct',
      direct_peer: { id: 2, username: 'bo', first_name: 'Bo', last_name: 'Li' },
    });
    expect(g.directPeer).toEqual({
      id: 2,
      username: 'bo',
      firstName: 'Bo',
      lastName: 'Li',
      avatarUrl: null,
    });
  });

  it('rejects a bad join policy and a non-array list', () => {
    expect(() => mapGroup({ ...rawGroup, join_policy: 'nope' })).toThrow();
    expect(() => mapGroups({})).toThrow();
    expect(mapGroups([rawGroup])).toHaveLength(1);
  });

  it('maps the inbox summary with and without a last message', () => {
    const out = mapInboxSummaries([
      { group_id: 1 },
      {
        group_id: 2,
        unread_count: 3,
        last_message: {
          id: 5,
          preview: 'hey',
          sender_name: 'Bo',
          created_at: '2026-01-01T00:00:00Z',
        },
      },
    ]);
    expect(out[0]).toEqual({ groupId: 1, unreadCount: 0, lastMessage: null });
    expect(out[1]?.lastMessage).toMatchObject({ id: 5, preview: 'hey', isOwn: false });
  });

  const rawMessage = {
    id: 10,
    group_id: 1,
    sender_id: 4,
    sender_name: 'Bo Li',
    sender_username: 'bo',
    created_at: '2026-01-01T00:00:00Z',
  };

  it('decides ownership from the sender id', () => {
    expect(mapMessage(rawMessage, 4).mine).toBe(true);
    expect(mapMessage(rawMessage, 5).mine).toBe(false);
    expect(mapMessage({ ...rawMessage, sender_id: 0 }, 0).mine).toBe(true);
  });

  it('maps a reply preview and unknown delivery statuses', () => {
    const m = mapMessage(
      {
        ...rawMessage,
        status: 'weird',
        reply_to: { id: 3, sender_name: 'A', sender_username: 'a', body: 'x' },
      },
      1,
    );
    expect(m.status).toBe('sent');
    expect(m.replyTo).toMatchObject({ id: 3, messageType: 'text', imageUrl: null });
    expect(mapMessage({ ...rawMessage, status: 'seen' }, 1).status).toBe('seen');
  });

  it('rejects a malformed message and maps lists', () => {
    expect(() => mapMessage({ id: 'x' }, 1)).toThrow();
    expect(mapMessages([rawMessage], 4)).toHaveLength(1);
  });

  it('maps user search results and members', () => {
    expect(
      mapUserSearch([{ id: 1, username: 'a', first_name: 'A', last_name: 'B' }])[0]?.friendStatus,
    ).toBe('none');
    const members = mapMembers([
      {
        user_id: 1,
        first_name: 'A',
        last_name: 'B',
        username: 'a',
        role: 'owner?',
        status: 'pending',
      },
      { user_id: 2, first_name: 'C', last_name: 'D', username: 'c', role: 'admin' },
    ]);
    expect(members[0]).toMatchObject({ role: 'member', status: 'pending', isOnline: false });
    expect(members[1]).toMatchObject({ role: 'admin', status: 'active' });
  });
});

describe('query keys', () => {
  it('builds stable, normalised keys', () => {
    expect(queryKeys.messages(3)).toEqual(['messages', 3]);
    expect(queryKeys.profile('BoB')).toEqual(['profile', 'bob']);
    expect(queryKeys.userFriends('BoB')).toEqual(['user-friends', 'bob']);
    expect(queryKeys.userPosts('BoB')).toEqual(['user-posts', 'bob']);
    expect(queryKeys.feed('all', 'recent')).toEqual(['feed', 'all', 'recent']);
    expect(queryKeys.videos([1, 2])).toEqual(['watch-videos', 1, 2]);
    expect(queryKeys.products('a', 'b', 'c')).toEqual(['products', 'a', 'b', 'c']);
    const dynamic = [
      queryKeys.members(1),
      queryKeys.friendStatus(1),
      queryKeys.post(1),
      queryKeys.comments(1),
      queryKeys.community('s'),
      queryKeys.communityFeed('s'),
      queryKeys.communityRequests('s'),
      queryKeys.userSearch('q'),
      queryKeys.watchFeed('recent'),
      queryKeys.channelVideos('s'),
      queryKeys.relatedVideos('s'),
      queryKeys.product(1),
      queryKeys.storefront('s'),
      queryKeys.storefrontProducts(1),
      queryKeys.tracking('X'),
      queryKeys.merchantProducts(1),
    ];
    expect(new Set(dynamic.map((k) => JSON.stringify(k))).size).toBe(dynamic.length);
  });
});

describe('server time formatting', () => {
  it('treats a zone-less timestamp as UTC', () => {
    expect(parseServerDate('2026-03-01T10:00:00').toISOString()).toBe('2026-03-01T10:00:00.000Z');
    expect(parseServerDate('2026-03-01T10:00:00+02:00').toISOString()).toBe(
      '2026-03-01T08:00:00.000Z',
    );
  });

  it('formats the clock and day key', () => {
    expect(formatClock('2026-03-01T10:00:00Z')).toMatch(/\d{1,2}:\d{2}/);
    expect(dayKey('2026-03-01T12:00:00Z')).toMatch(/^2026-03-0[12]$/);
  });

  it('formats the inbox time relative to now', () => {
    const now = new Date('2026-03-10T12:00:00Z');
    expect(formatInboxTime('2026-03-10T09:00:00Z', now)).toMatch(/:/);
    expect(formatInboxTime('2026-03-09T12:00:00Z', now)).toBe('Yesterday');
    expect(formatInboxTime('2026-03-06T12:00:00Z', now)).toMatch(/^[A-Z][a-z]{2}$/);
    expect(formatInboxTime('2026-01-02T12:00:00Z', now)).toBe('2 Jan');
    expect(formatInboxTime('2025-01-02T12:00:00Z', now)).toBe('2 Jan 2025');
  });

  it('labels days in a conversation', () => {
    const now = new Date('2026-03-10T12:00:00Z');
    expect(formatDayLabel('2026-03-10T01:00:00Z', now)).toBe('Today');
    expect(formatDayLabel('2026-03-09T12:00:00Z', now)).toBe('Yesterday');
    expect(formatDayLabel('2026-02-01T12:00:00Z', now)).toMatch(/^[A-Z][a-z]{2}, 1 Feb$/);
    expect(formatDayLabel('2024-02-01T12:00:00Z', now)).toBe('1 Feb 2024');
  });
});

describe('realtime frames', () => {
  it('decodes only JSON objects', () => {
    expect(decodeFrame('{"type":"pong"}')).toEqual({ type: 'pong' });
    expect(decodeFrame('[1]')).toEqual([1]);
    expect(decodeFrame('null')).toBeUndefined();
    expect(decodeFrame('3')).toBeUndefined();
    expect(decodeFrame('{bad')).toBeUndefined();
    expect(decodeFrame(new ArrayBuffer(2))).toBeUndefined();
  });

  it('parses known group events and degrades unknown ones', () => {
    expect(parseGroupEvent({ type: 'typing', user_id: 1, name: 'A', is_typing: true })).toEqual({
      type: 'typing',
      user_id: 1,
      name: 'A',
      is_typing: true,
      is_anonymous: false,
    });
    expect(parseGroupEvent({ type: 'delete_message', message_id: 4 }).type).toBe('delete_message');
    expect(parseGroupEvent({ type: 'presence_state', online_user_ids: [1] }).type).toBe(
      'presence_state',
    );
    expect(parseGroupEvent({ type: 'delete_message', message_id: 'x' })).toEqual({
      type: 'unknown',
    });
    expect(parseGroupEvent({ type: 'future_event' })).toEqual({ type: 'unknown' });
    expect(parseGroupEvent(undefined)).toEqual({ type: 'unknown' });
  });

  it('parses user events', () => {
    expect(parseUserEvent({ type: 'hello' }).type).toBe('hello');
    expect(parseUserEvent({ type: 'notification', group_id: null }).type).toBe('notification');
    expect(parseUserEvent({ type: 'nope' })).toEqual({ type: 'unknown' });
  });

  it('builds ws and wss urls from the api url', () => {
    expect(toWebSocketUrl('http://10.0.2.2:8000', '/api/ws')).toBe('ws://10.0.2.2:8000/api/ws');
    expect(toWebSocketUrl('https://api.example.org', '/api/ws')).toBe(
      'wss://api.example.org/api/ws',
    );
  });
});

describe('socket lifecycle', () => {
  it('reconnects on foreground and follows connectivity, then detaches', () => {
    const remove = jest.fn();
    let onApp: (s: string) => void = () => undefined;
    jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, cb: never) => {
      onApp = cb;
      return { remove };
    }) as never);
    const unsubscribeNet = jest.fn();
    let onNet: (s: {
      isConnected: boolean | null;
      isInternetReachable: boolean | null;
    }) => void = () => undefined;
    jest.spyOn(NetInfo, 'addEventListener').mockImplementation(((cb: never) => {
      onNet = cb;
      return unsubscribeNet;
    }) as never);

    const socket = { reconnectNow: jest.fn(), setOnline: jest.fn() };
    const detach = attachSocketLifecycle(socket as never);

    onApp('background');
    expect(socket.reconnectNow).not.toHaveBeenCalled();
    onApp('active');
    expect(socket.reconnectNow).toHaveBeenCalledTimes(1);

    onNet({ isConnected: true, isInternetReachable: null });
    onNet({ isConnected: false, isInternetReachable: false });
    onNet({ isConnected: true, isInternetReachable: false });
    expect(socket.setOnline.mock.calls.map((c) => c[0])).toEqual([true, false, false]);

    detach();
    expect(remove).toHaveBeenCalled();
    expect(unsubscribeNet).toHaveBeenCalled();
  });
});

describe('query client wiring', () => {
  afterEach(() => jest.restoreAllMocks());

  it('does not retry client errors but retries server errors twice', () => {
    const retry = queryClient.getDefaultOptions().queries?.retry as (
      n: number,
      e: unknown,
    ) => boolean;
    const clientErr = new ApiError({ status: 404, code: 'http', message: 'x' });
    const serverErr = new ApiError({ status: 503, code: 'http', message: 'x' });
    expect(retry(0, clientErr)).toBe(false);
    expect(retry(0, serverErr)).toBe(true);
    expect(retry(1, serverErr)).toBe(true);
    expect(retry(2, serverErr)).toBe(false);
    expect(retry(0, new Error('boom'))).toBe(true);
  });

  it('links app focus and connectivity to react-query', () => {
    const remove = jest.fn();
    let onApp: (s: string) => void = () => undefined;
    jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, cb: never) => {
      onApp = cb;
      return { remove };
    }) as never);
    const focus = jest.spyOn(focusManager, 'setFocused');
    const netSub = jest
      .spyOn(NetInfo, 'addEventListener')
      .mockImplementation((() => () => undefined) as never);
    jest.spyOn(onlineManager, 'setEventListener').mockImplementation(((
      setup: (cb: (v: boolean) => void) => unknown,
    ) => {
      setup(() => undefined);
    }) as never);

    const cleanup = wireQueryLifecycle();
    onApp('active');
    onApp('background');
    expect(focus.mock.calls.map((c) => c[0])).toEqual([true, false]);
    expect(netSub).toHaveBeenCalled();
    cleanup();
    expect(remove).toHaveBeenCalled();
  });
});

describe('token storage and haptics', () => {
  it('keeps the token only in the secure store under one key', async () => {
    const set = jest.spyOn(SecureStore, 'setItemAsync').mockResolvedValue();
    const get = jest.spyOn(SecureStore, 'getItemAsync').mockResolvedValue('tok');
    const del = jest.spyOn(SecureStore, 'deleteItemAsync').mockResolvedValue();
    await tokenStorage.set('tok');
    expect(await tokenStorage.get()).toBe('tok');
    await tokenStorage.clear();
    expect(set).toHaveBeenCalledWith('gather.access_token', 'tok');
    expect(get).toHaveBeenCalledWith('gather.access_token');
    expect(del).toHaveBeenCalledWith('gather.access_token');
  });

  it('never lets a haptics failure escape', async () => {
    jest.spyOn(Haptics, 'impactAsync').mockRejectedValue(new Error('no engine'));
    jest.spyOn(Haptics, 'selectionAsync').mockResolvedValue();
    jest.spyOn(Haptics, 'notificationAsync').mockRejectedValue(new Error('no engine'));
    expect(() => {
      haptics.tap();
      haptics.select();
      haptics.success();
      haptics.error();
    }).not.toThrow();
    await Promise.resolve();
  });
});

type XhrStub = {
  open: jest.Mock;
  setRequestHeader: jest.Mock;
  send: jest.Mock;
  abort: jest.Mock;
  upload: { onprogress?: (e: unknown) => void };
  status: number;
  responseText: string;
  timeout: number;
  onload?: () => void;
  onerror?: () => void;
  ontimeout?: () => void;
  onabort?: () => void;
};

describe('uploadFile', () => {
  let xhr: XhrStub;
  const original = globalThis.XMLHttpRequest;

  beforeEach(() => {
    xhr = {
      open: jest.fn(),
      setRequestHeader: jest.fn(),
      send: jest.fn(),
      abort: jest.fn(() => xhr.onabort?.()),
      upload: {},
      status: 200,
      responseText: '',
      timeout: 0,
    };
    globalThis.XMLHttpRequest = jest.fn(() => xhr) as unknown as typeof XMLHttpRequest;
  });
  afterEach(() => {
    globalThis.XMLHttpRequest = original;
  });

  const file = { uri: 'file:///a.png', name: 'a.png', mimeType: 'image/png' };

  it('posts with auth, reports progress and resolves with the parsed body', async () => {
    const onProgress = jest.fn();
    const { promise } = uploadFile({ url: 'http://api.test/up', token: 'tok', file, onProgress });
    expect(xhr.open).toHaveBeenCalledWith('POST', 'http://api.test/up');
    expect(xhr.setRequestHeader).toHaveBeenCalledWith('Authorization', 'Bearer tok');
    expect(xhr.timeout).toBe(120_000);
    xhr.upload.onprogress?.({ lengthComputable: true, loaded: 1, total: 4 });
    xhr.upload.onprogress?.({ lengthComputable: false, loaded: 1, total: 0 });
    expect(onProgress).toHaveBeenCalledTimes(1);
    expect(onProgress).toHaveBeenCalledWith(0.25);
    xhr.responseText = '{"url":"/uploads/a.png"}';
    xhr.onload?.();
    await expect(promise).resolves.toEqual({ url: '/uploads/a.png' });
  });

  it('sends no auth header without a token', async () => {
    const { promise } = uploadFile({ url: 'u', token: null, file, timeoutMs: 5 });
    expect(xhr.setRequestHeader).not.toHaveBeenCalledWith('Authorization', expect.anything());
    expect(xhr.timeout).toBe(5);
    xhr.responseText = 'not json';
    xhr.onload?.();
    await expect(promise).resolves.toBeUndefined();
  });

  it('turns server errors into ApiError with field details', async () => {
    const { promise } = uploadFile({ url: 'u', token: 't', file });
    xhr.status = 413;
    xhr.responseText = '{"detail":"File too large"}';
    xhr.onload?.();
    await expect(promise).rejects.toMatchObject({ status: 413, message: 'File too large' });
  });

  it('falls back to a generic message', async () => {
    const { promise } = uploadFile({ url: 'u', token: 't', file });
    xhr.status = 500;
    xhr.responseText = '';
    xhr.onload?.();
    await expect(promise).rejects.toMatchObject({ status: 500, message: 'Upload failed (500)' });
  });

  it('maps network errors, timeouts and cancellation', async () => {
    const a = uploadFile({ url: 'u', token: 't', file });
    xhr.onerror?.();
    await expect(a.promise).rejects.toMatchObject({ code: 'network' });

    const b = uploadFile({ url: 'u', token: 't', file });
    xhr.ontimeout?.();
    await expect(b.promise).rejects.toMatchObject({ code: 'timeout' });

    const c = uploadFile({ url: 'u', token: 't', file });
    c.cancel();
    expect(xhr.abort).toHaveBeenCalled();
    await expect(c.promise).rejects.toMatchObject({ code: UPLOAD_ABORTED });
  });
});

describe('api url policy', () => {
  it('allows http only outside production', () => {
    expect(checkApiUrl('http://10.0.2.2:8000', 'development')).toEqual([]);
    expect(checkApiUrl('http://api.example.org', 'preview')).toEqual([]);
    expect(checkApiUrl('https://api.example.org', 'production')).toEqual([]);
    expect(checkApiUrl('http://api.example.org', 'production')).toHaveLength(1);
  });

  it('rejects missing, malformed and non-http urls', () => {
    expect(checkApiUrl(undefined, 'development')).toHaveLength(1);
    expect(checkApiUrl('', 'development')).toHaveLength(1);
    expect(checkApiUrl('not a url', 'development')).toHaveLength(1);
    expect(checkApiUrl('ftp://x.org', 'development')).toHaveLength(1);
  });
});

describe('legal links', () => {
  it('accepts https links and a plausible email only', () => {
    expect(
      parseLegalLinks({
        privacyUrl: 'https://example.org/privacy',
        termsUrl: ' https://example.org/terms ',
        supportEmail: 'help@example.org',
      }),
    ).toEqual({
      privacyUrl: 'https://example.org/privacy',
      termsUrl: 'https://example.org/terms',
      supportEmail: 'help@example.org',
    });
  });

  it('treats unsafe or malformed values as not set', () => {
    expect(
      parseLegalLinks({
        privacyUrl: 'http://example.org/privacy',
        termsUrl: 'javascript:alert(1)',
        supportEmail: 'not an email',
      }),
    ).toEqual({ privacyUrl: null, termsUrl: null, supportEmail: null });
    expect(parseLegalLinks({})).toEqual({ privacyUrl: null, termsUrl: null, supportEmail: null });
  });
});
