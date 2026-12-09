import {
  mapGroup,
  mapGroups,
  mapInboxSummaries,
  mapMessage,
  mapMessages,
  mapUserSearch,
} from '../chatMappers';
import type { HttpClient } from '../http';
import type {
  Group,
  InboxSummary,
  JoinPolicy,
  Message,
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
