import {
  mapFriendRequests,
  mapNotificationFeed,
  mapPublicUsers,
  mapSearchUsers,
  mapSettings,
  toFriendStatus,
} from '@/api/socialMappers';
import { routeForPush } from '@/features/push/routing';
import { filterPeople, mergeSearch } from '@/features/social/queries';
import { getAvatarPreset, AVATAR_PRESETS } from '@/features/chat/emoji/avatarPresets';

const user = (over: Record<string, unknown> = {}) => ({
  id: 1,
  username: 'sam',
  first_name: 'Sam',
  last_name: 'Lee',
  nickname: null,
  avatar_url: null,
  mutual_friends_count: 2,
  ...over,
});

describe('push routing', () => {
  it('opens the conversation for message pushes', () => {
    expect(routeForPush({ type: 'message', groupId: 12 })).toEqual({
      pathname: '/chat/[id]',
      params: { id: '12' },
    });
  });
  it('sends friend pushes to the profile and join requests to the notification center', () => {
    expect(routeForPush({ type: 'friend_request', username: 'sam_lee' })).toEqual({
      pathname: '/u/[username]',
      params: { username: 'sam_lee' },
    });
    expect(routeForPush({ type: 'join_request', groupId: 4 })).toEqual({
      pathname: '/notifications',
    });
  });
  it.each([
    null,
    'text',
    {},
    { type: 'message' },
    { type: 'message', groupId: '12' },
    { type: 'message', groupId: -3 },
    { type: 'message', groupId: 1.5 },
    { type: 'unknown', groupId: 1 },
  ])('ignores malformed payload %p', (payload) => {
    expect(routeForPush(payload)).toBeNull();
  });
  it('never routes an unsafe username', () => {
    expect(routeForPush({ type: 'friend_request', username: '../../etc' })).toEqual({
      pathname: '/notifications',
    });
  });
});

describe('search helpers', () => {
  const people = mapPublicUsers([
    user({ id: 1, username: 'sam', first_name: 'Sam', last_name: 'Lee' }),
    user({ id: 2, username: 'bea', first_name: 'Bea', last_name: 'Ray', nickname: 'Bee' }),
  ]);
  it('matches name, @username, reversed name and nickname', () => {
    expect(filterPeople(people, 'sam').map((p) => p.id)).toEqual([1]);
    expect(filterPeople(people, '@bea').map((p) => p.id)).toEqual([2]);
    expect(filterPeople(people, 'ray bea').map((p) => p.id)).toEqual([2]);
    expect(filterPeople(people, 'bee').map((p) => p.id)).toEqual([2]);
    expect(filterPeople(people, '   ')).toEqual([]);
  });
  it('shows local friends first and removes duplicates from the server list', () => {
    expect(mergeSearch([{ id: 1 }, { id: 2 }], [{ id: 2 }, { id: 3 }]).map((p) => p.id)).toEqual([
      1, 2, 3,
    ]);
  });
});

describe('social mappers', () => {
  it('maps public users without any email field', () => {
    const [u] = mapPublicUsers([user({ email: 'secret@example.com' })]);
    expect(u).toEqual({
      id: 1,
      username: 'sam',
      firstName: 'Sam',
      lastName: 'Lee',
      nickname: null,
      avatarUrl: null,
      mutualFriendsCount: 2,
    });
    expect(JSON.stringify(u)).not.toContain('secret');
  });
  it('maps search results and falls back to "none" for unknown statuses', () => {
    expect(mapSearchUsers([user({ friend_status: 'friends' })])[0]?.friendStatus).toBe('friends');
    expect(mapSearchUsers([user({ friend_status: 'weird' })])[0]?.friendStatus).toBe('none');
    expect(toFriendStatus('self')).toBe('self');
  });
  it('maps friend requests and notifications', () => {
    expect(
      mapFriendRequests([
        {
          id: 5,
          user_id: 9,
          username: 'x',
          name: 'X Y',
          avatar_url: null,
          direction: 'incoming',
          created_at: '2026-12-09T10:00:00Z',
          status: 'pending',
        },
      ])[0],
    ).toMatchObject({ userId: 9, direction: 'incoming' });
    const feed = mapNotificationFeed({
      unread_count: 1,
      items: [
        {
          id: 1,
          group_id: 3,
          group_name: 'Team',
          actor_id: 2,
          actor_name: 'Bea',
          actor_username: 'bea',
          notification_type: 'join_request',
          resolution: null,
          message_id: null,
          read_at: null,
          created_at: '2026-12-09T10:00:00Z',
        },
        {
          id: 2,
          group_id: null,
          group_name: null,
          actor_id: 2,
          actor_name: 'Bea',
          actor_username: 'bea',
          notification_type: 'friend_accepted',
          resolution: 'accepted',
          read_at: '2026-12-09T11:00:00Z',
          created_at: '2026-12-09T10:00:00Z',
        },
      ],
    });
    expect(feed.unreadCount).toBe(1);
    expect(feed.items.map((n) => n.read)).toEqual([false, true]);
    expect(feed.items[1]?.resolution).toBe('accepted');
  });
  it('rejects an unknown notification type instead of showing garbage', () => {
    expect(() =>
      mapNotificationFeed({
        unread_count: 0,
        items: [
          {
            id: 1,
            actor_id: 1,
            actor_name: 'a',
            actor_username: 'a',
            notification_type: 'bogus',
            created_at: 'x',
          },
        ],
      }),
    ).toThrow();
  });
  it('maps settings with defaults', () => {
    expect(mapSettings({})).toEqual({
      notificationPreviews: true,
      soundEnabled: true,
      postNotificationsEnabled: true,
    });
    expect(mapSettings({ notification_previews: false }).notificationPreviews).toBe(false);
  });
});

describe('avatar presets', () => {
  it('resolves known presets and ignores everything else', () => {
    expect(getAvatarPreset('preset:fox')?.label).toBe('Fox');
    expect(getAvatarPreset('preset:nope')).toBeUndefined();
    expect(getAvatarPreset('/uploads/avatars/a.jpg')).toBeUndefined();
    expect(getAvatarPreset(null)).toBeUndefined();
    expect(AVATAR_PRESETS).toHaveLength(12);
  });
});
