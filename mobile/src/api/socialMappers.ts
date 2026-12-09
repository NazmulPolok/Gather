import { z } from 'zod';

import type {
  AppNotification,
  FriendRequest,
  FriendStatus,
  NotificationFeed,
  Profile,
  PublicUser,
  SearchUser,
  UserSettings,
} from './types/social';

const nullableString = z.string().nullable().optional();

const publicUserSchema = z.object({
  id: z.number(),
  username: z.string(),
  first_name: z.string(),
  last_name: z.string(),
  nickname: nullableString,
  avatar_url: nullableString,
  mutual_friends_count: z.number().default(0),
});

function toPublicUser(u: z.infer<typeof publicUserSchema>): PublicUser {
  return {
    id: u.id,
    username: u.username,
    firstName: u.first_name,
    lastName: u.last_name,
    nickname: u.nickname ?? null,
    avatarUrl: u.avatar_url ?? null,
    mutualFriendsCount: u.mutual_friends_count,
  };
}

export const mapPublicUsers = (raw: unknown): PublicUser[] =>
  z.array(publicUserSchema).parse(raw).map(toPublicUser);

const STATUSES: readonly FriendStatus[] = [
  'none',
  'pending_sent',
  'pending_received',
  'friends',
  'blocked',
  'self',
];

export const toFriendStatus = (raw: unknown): FriendStatus =>
  STATUSES.find((s) => s === raw) ?? 'none';

export const mapSearchUsers = (raw: unknown): SearchUser[] =>
  z
    .array(publicUserSchema.extend({ friend_status: z.string().default('none') }))
    .parse(raw)
    .map((u) => ({ ...toPublicUser(u), friendStatus: toFriendStatus(u.friend_status) }));

export const mapFriendRequests = (raw: unknown): FriendRequest[] =>
  z
    .array(
      z.object({
        id: z.number(),
        user_id: z.number(),
        username: z.string(),
        name: z.string(),
        avatar_url: nullableString,
        direction: z.enum(['incoming', 'outgoing']),
        created_at: z.string(),
      }),
    )
    .parse(raw)
    .map((r) => ({
      id: r.id,
      userId: r.user_id,
      username: r.username,
      name: r.name,
      avatarUrl: r.avatar_url ?? null,
      direction: r.direction,
      createdAt: r.created_at,
    }));

const TYPES = ['join_request', 'message', 'mention', 'friend_request', 'friend_accepted'] as const;

export function mapNotificationFeed(raw: unknown): NotificationFeed {
  const feed = z
    .object({
      unread_count: z.number().default(0),
      items: z.array(
        z.object({
          id: z.number(),
          group_id: z.number().nullable().optional(),
          group_name: nullableString,
          actor_id: z.number(),
          actor_name: z.string(),
          actor_username: z.string(),
          notification_type: z.enum(TYPES),
          resolution: z.enum(['accepted', 'declined']).nullable().optional(),
          read_at: nullableString,
          created_at: z.string(),
        }),
      ),
    })
    .parse(raw);
  const items: AppNotification[] = feed.items.map((n) => ({
    id: n.id,
    groupId: n.group_id ?? null,
    groupName: n.group_name ?? null,
    actorId: n.actor_id,
    actorName: n.actor_name,
    actorUsername: n.actor_username,
    type: n.notification_type,
    resolution: n.resolution ?? null,
    read: !!n.read_at,
    createdAt: n.created_at,
  }));
  return { items, unreadCount: feed.unread_count };
}

export function mapProfile(raw: unknown): Profile {
  const p = z
    .object({
      id: z.number(),
      username: z.string(),
      first_name: z.string(),
      last_name: z.string(),
      nickname: nullableString,
      avatar_url: nullableString,
      created_at: z.string(),
      post_count: z.number().default(0),
      total_upvotes: z.number().default(0),
      community_count: z.number().default(0),
    })
    .parse(raw);
  return {
    id: p.id,
    username: p.username,
    firstName: p.first_name,
    lastName: p.last_name,
    nickname: p.nickname ?? null,
    avatarUrl: p.avatar_url ?? null,
    createdAt: p.created_at,
    postCount: p.post_count,
    totalUpvotes: p.total_upvotes,
    communityCount: p.community_count,
  };
}

export function mapSettings(raw: unknown): UserSettings {
  const s = z
    .object({
      notification_previews: z.boolean().default(true),
      sound_enabled: z.boolean().default(true),
      post_notifications_enabled: z.boolean().default(true),
    })
    .parse(raw);
  return {
    notificationPreviews: s.notification_previews,
    soundEnabled: s.sound_enabled,
    postNotificationsEnabled: s.post_notifications_enabled,
  };
}
