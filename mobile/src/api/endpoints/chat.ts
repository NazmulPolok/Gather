import {
  mapGroup,
  mapGroups,
  mapInboxSummaries,
  mapMessage,
  mapMembers,
  mapMessages,
  mapUserSearch,
} from '../chatMappers';
import { parseForwardResult } from '@/features/chat/forward';
import type { Member, Role } from '@/features/chat/adminRules';
import type { HttpClient } from '../http';
import type {
  Group,
  InboxSummary,
  JoinPolicy,
  Message,
  SendAttachmentInput,
  SendMessageInput,
  UserSearchResult,
} from '../types/chat';

export const MESSAGE_PAGE_SIZE = 60;

export function createChatApi(http: HttpClient, selfId: () => number) {
  return {
    groups: async (): Promise<Group[]> => mapGroups(await http.request('/api/groups')),

    inboxSummary: async (): Promise<InboxSummary[]> =>
      mapInboxSummaries(await http.request('/api/groups/inbox-summary')),

    createGroup: async (name: string, joinPolicy: JoinPolicy): Promise<Group> =>
      mapGroup(
        await http.request('/api/groups', {
          method: 'POST',
          body: { name, join_policy: joinPolicy, group_type: 'group' },
        }),
      ),

    joinByCode: (code: string) =>
      http.request<{ status: 'active' | 'pending' }>(
        `/api/groups/join/${encodeURIComponent(code)}`,
        { method: 'POST' },
      ),

    openDirect: async (peerId: number): Promise<Group> =>
      mapGroup(await http.request(`/api/groups/direct/${peerId}`, { method: 'POST' })),

    messages: async (groupId: number, beforeId?: number): Promise<Message[]> => {
      const query = `limit=${MESSAGE_PAGE_SIZE}${beforeId ? `&before_id=${beforeId}` : ''}`;
      return mapMessages(await http.request(`/api/groups/${groupId}/messages?${query}`), selfId());
    },

    sendMessage: async (groupId: number, input: SendMessageInput): Promise<Message> =>
      mapMessage(
        await http.request(`/api/groups/${groupId}/messages`, {
          method: 'POST',
          body: {
            message_type: 'text',
            client_msg_id: input.clientMsgId,
            body: input.body,
            reply_to_id: input.replyToId ?? null,
            is_anonymous: input.isAnonymous ?? false,
          },
        }),
        selfId(),
      ),

    sendAttachment: async (groupId: number, input: SendAttachmentInput): Promise<Message> =>
      mapMessage(
        await http.request(`/api/groups/${groupId}/messages`, {
          method: 'POST',
          body: {
            message_type: input.messageType,
            client_msg_id: input.clientMsgId,
            body: input.body ?? null,
            image_url: input.imageUrl ?? null,
            file_url: input.fileUrl ?? null,
            file_name: input.fileName ?? null,
            file_size: input.fileSize ?? null,
            file_type: input.fileType ?? null,
            voice_duration: input.voiceDuration ?? null,
            reply_to_id: input.replyToId ?? null,
          },
        }),
        selfId(),
      ),

    forward: async (groupId: number, messageId: number, targetGroupIds: number[]) =>
      parseForwardResult(
        await http.request(`/api/groups/${groupId}/messages/${messageId}/forward`, {
          method: 'POST',
          body: { target_group_ids: targetGroupIds },
        }),
      ),

    pin: (groupId: number, messageId: number) =>
      http.request<unknown>(`/api/groups/${groupId}/messages/${messageId}/pin`, { method: 'POST' }),

    unpin: (groupId: number, messageId: number) =>
      http.request<unknown>(`/api/groups/${groupId}/messages/${messageId}/pin`, {
        method: 'DELETE',
      }),

    setDisappearing: (groupId: number, seconds: number) =>
      http.request<unknown>(`/api/groups/${groupId}/disappearing?timer_seconds=${seconds}`, {
        method: 'PATCH',
      }),

    updateGroup: async (
      groupId: number,
      patch: { name?: string; joinPolicy?: JoinPolicy },
    ): Promise<Group> =>
      mapGroup(
        await http.request(`/api/groups/${groupId}`, {
          method: 'PATCH',
          body: { name: patch.name, join_policy: patch.joinPolicy },
        }),
      ),

    removeGroupAvatar: async (groupId: number): Promise<Group> =>
      mapGroup(await http.request(`/api/groups/${groupId}/avatar`, { method: 'DELETE' })),

    members: async (groupId: number): Promise<Member[]> =>
      mapMembers(await http.request(`/api/groups/${groupId}/members`)),

    approveMember: (groupId: number, userId: number) =>
      http.request<unknown>(`/api/groups/${groupId}/members/${userId}/approve`, { method: 'POST' }),

    removeMember: (groupId: number, userId: number) =>
      http.request<unknown>(`/api/groups/${groupId}/members/${userId}`, { method: 'DELETE' }),

    setRole: (groupId: number, userId: number, role: Role) =>
      http.request<unknown>(`/api/groups/${groupId}/members/${userId}/role`, {
        method: 'PATCH',
        body: { role },
      }),

    leave: (groupId: number) =>
      http.request<{ status: string }>(`/api/groups/${groupId}/leave`, { method: 'DELETE' }),

    friendStatus: (userId: number) =>
      http.request<{ status: string }>(`/api/friends/status/${userId}`),

    block: (userId: number) =>
      http.request<unknown>(`/api/friends/block/${userId}`, { method: 'POST' }),

    unblock: (userId: number) =>
      http.request<unknown>(`/api/friends/unblock/${userId}`, { method: 'POST' }),

    editMessage: async (groupId: number, messageId: number, body: string): Promise<Message> =>
      mapMessage(
        await http.request(`/api/groups/${groupId}/messages/${messageId}`, {
          method: 'PATCH',
          body: { body },
        }),
        selfId(),
      ),

    deleteMessage: (groupId: number, messageId: number) =>
      http.request<{ status: string }>(`/api/groups/${groupId}/messages/${messageId}`, {
        method: 'DELETE',
      }),

    react: (groupId: number, messageId: number, emoji: string) =>
      http.request<unknown>(`/api/groups/${groupId}/messages/${messageId}/react`, {
        method: 'POST',
        body: { emoji },
      }),

    markRead: (groupId: number) =>
      http.request<unknown>(`/api/notifications/groups/${groupId}/read`, { method: 'PATCH' }),

    toggleArchive: (groupId: number) =>
      http.request<{ is_archived: boolean }>(`/api/groups/${groupId}/archive`, { method: 'POST' }),

    toggleMute: (groupId: number) =>
      http.request<unknown>(`/api/groups/${groupId}/mute`, { method: 'POST' }),

    searchUsers: async (query: string): Promise<UserSearchResult[]> =>
      mapUserSearch(
        await http.request(`/api/friends/search-users?q=${encodeURIComponent(query)}&limit=20`),
      ),
  };
}

export type ChatApi = ReturnType<typeof createChatApi>;
