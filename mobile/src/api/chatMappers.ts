import { z } from 'zod';

import type { Member, Role } from '@/features/chat/adminRules';

import type { DeliveryStatus, Group, InboxSummary, Message, UserSearchResult } from './types/chat';

const nullableString = z.string().nullable().optional();

const peerSchema = z.object({
  id: z.number(),
  username: z.string(),
  first_name: z.string(),
  last_name: z.string(),
  avatar_url: nullableString,
});

const groupSchema = z.object({
  id: z.number(),
  name: z.string(),
  invite_code: z.string(),
  owner_id: z.number(),
  join_policy: z.enum(['open', 'approval']),
  avatar_url: nullableString,
  group_type: z.enum(['group', 'direct', 'channel', 'community']).default('group'),
  disappearing_timer: z.number().default(0),
  is_archived: z.boolean().default(false),
  is_muted: z.boolean().default(false),
  pinned_message_id: z.number().nullable().optional(),
  direct_peer: peerSchema.nullable().optional(),
});

export function mapGroup(raw: unknown): Group {
  const g = groupSchema.parse(raw);
  return {
    id: g.id,
    name: g.name,
    inviteCode: g.invite_code,
    ownerId: g.owner_id,
    joinPolicy: g.join_policy,
    avatarUrl: g.avatar_url ?? null,
    groupType: g.group_type,
    disappearingTimer: g.disappearing_timer,
    isArchived: g.is_archived,
    isMuted: g.is_muted,
    pinnedMessageId: g.pinned_message_id ?? null,
    directPeer: g.direct_peer
      ? {
          id: g.direct_peer.id,
          username: g.direct_peer.username,
          firstName: g.direct_peer.first_name,
          lastName: g.direct_peer.last_name,
          avatarUrl: g.direct_peer.avatar_url ?? null,
        }
      : null,
  };
}

export function mapGroups(raw: unknown): Group[] {
  return z.array(z.unknown()).parse(raw).map(mapGroup);
}

const summarySchema = z.object({
  group_id: z.number(),
  unread_count: z.number().default(0),
  last_message: z
    .object({
      id: z.number(),
      preview: z.string(),
      sender_name: z.string(),
      is_own: z.boolean().default(false),
      created_at: z.string(),
    })
    .nullable()
    .optional(),
});

export function mapInboxSummaries(raw: unknown): InboxSummary[] {
  return z
    .array(summarySchema)
    .parse(raw)
    .map((s) => ({
      groupId: s.group_id,
      unreadCount: s.unread_count,
      lastMessage: s.last_message
        ? {
            id: s.last_message.id,
            preview: s.last_message.preview,
            senderName: s.last_message.sender_name,
            isOwn: s.last_message.is_own,
            createdAt: s.last_message.created_at,
          }
        : null,
    }));
}

const DELIVERY: readonly DeliveryStatus[] = ['sending', 'failed', 'sent', 'delivered', 'seen'];

const messageSchema = z.object({
  id: z.number(),
  group_id: z.number(),
  sender_id: z.number(),
  sender_name: z.string(),
  sender_username: z.string(),
  sender_avatar_url: nullableString,
  client_msg_id: nullableString,
  reply_to_id: z.number().nullable().optional(),
  reply_to: z
    .object({
      id: z.number(),
      sender_name: z.string(),
      sender_username: z.string(),
      body: nullableString,
      message_type: z.string().default('text'),
      image_url: nullableString,
    })
    .nullable()
    .optional(),
  message_type: z.string().default('text'),
  body: nullableString,
  image_url: nullableString,
  file_url: nullableString,
  file_name: nullableString,
  file_size: z.number().nullable().optional(),
  voice_duration: z.number().nullable().optional(),
  is_anonymous: z.boolean().default(false),
  is_edited: z.boolean().default(false),
  is_pinned: z.boolean().default(false),
  is_forwarded: z.boolean().default(false),
  is_e2ee: z.boolean().default(false),
  reactions: z.record(z.string(), z.string()).default({}),
  created_at: z.string(),
  status: z.string().default('sent'),
});

function toStatus(raw: string): DeliveryStatus {
  return DELIVERY.find((d) => d === raw) ?? 'sent';
}

/**
 * `selfId` decides ownership. Anonymous messages from other people arrive with sender id 0, so a
 * message is "mine" only when the ids match; own anonymous messages are matched by `clientMsgId` in
 * `messageMerge` when they come back over the socket.
 */
export function mapMessage(raw: unknown, selfId: number): Message {
  const m = messageSchema.parse(raw);
  return {
    id: m.id,
    groupId: m.group_id,
    senderId: m.sender_id,
    senderName: m.sender_name,
    senderUsername: m.sender_username,
    senderAvatarUrl: m.sender_avatar_url ?? null,
    clientMsgId: m.client_msg_id ?? null,
    replyToId: m.reply_to_id ?? null,
    replyTo: m.reply_to
      ? {
          id: m.reply_to.id,
          senderName: m.reply_to.sender_name,
          senderUsername: m.reply_to.sender_username,
          body: m.reply_to.body ?? null,
          messageType: m.reply_to.message_type,
          imageUrl: m.reply_to.image_url ?? null,
        }
      : null,
    messageType: m.message_type,
    body: m.body ?? null,
    imageUrl: m.image_url ?? null,
    fileUrl: m.file_url ?? null,
    fileName: m.file_name ?? null,
    fileSize: m.file_size ?? null,
    voiceDuration: m.voice_duration ?? null,
    isAnonymous: m.is_anonymous,
    isEdited: m.is_edited,
    isPinned: m.is_pinned,
    isForwarded: m.is_forwarded,
    isE2ee: m.is_e2ee,
    reactions: m.reactions,
    createdAt: m.created_at,
    status: toStatus(m.status),
    mine: m.sender_id === selfId,
  };
}

export function mapMessages(raw: unknown, selfId: number): Message[] {
  return z
    .array(z.unknown())
    .parse(raw)
    .map((m) => mapMessage(m, selfId));
}

const searchSchema = z.object({
  id: z.number(),
  username: z.string(),
  first_name: z.string(),
  last_name: z.string(),
  avatar_url: nullableString,
  friend_status: z.string().default('none'),
});

export function mapUserSearch(raw: unknown): UserSearchResult[] {
  return z
    .array(searchSchema)
    .parse(raw)
    .map((u) => ({
      id: u.id,
      username: u.username,
      firstName: u.first_name,
      lastName: u.last_name,
      avatarUrl: u.avatar_url ?? null,
      friendStatus: u.friend_status,
    }));
}

const memberSchema = z.object({
  user_id: z.number(),
  first_name: z.string(),
  last_name: z.string(),
  username: z.string(),
  avatar_url: nullableString,
  role: z.string().default('member'),
  status: z.string().default('active'),
  nickname: nullableString,
  is_online: z.boolean().default(false),
});

const ROLES: readonly Role[] = ['admin', 'moderator', 'contributor', 'member'];

export function mapMembers(raw: unknown): Member[] {
  return z
    .array(memberSchema)
    .parse(raw)
    .map((m) => ({
      userId: m.user_id,
      firstName: m.first_name,
      lastName: m.last_name,
      username: m.username,
      avatarUrl: m.avatar_url ?? null,
      role: ROLES.find((r) => r === m.role) ?? 'member',
      status: m.status === 'pending' ? 'pending' : 'active',
      nickname: m.nickname ?? null,
      isOnline: m.is_online,
    }));
}
