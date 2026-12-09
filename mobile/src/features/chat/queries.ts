import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { MESSAGE_PAGE_SIZE } from '@/api/endpoints/chat';
import { queryKeys } from '@/api/queryKeys';
import type { Message } from '@/api/types/chat';
import { chatApi } from '@/auth/session';

import { addOlderPage, mergeLatestPage } from './messageMerge';

export type ConversationData = { messages: Message[]; hasMore: boolean };

// Inbox data is safe and useful offline, so it is persisted (`meta.persist`) and cleared on sign-out.
export function useGroups() {
  return useQuery({ queryKey: queryKeys.groups, queryFn: chatApi.groups, meta: { persist: true } });
}

export function useInboxSummary() {
  return useQuery({
    queryKey: queryKeys.inbox,
    queryFn: chatApi.inboxSummary,
    meta: { persist: true },
  });
}

/** Applies `update` to a conversation's cached messages, creating the entry if an event arrives first. */
export function updateConversation(
  queryClient: QueryClient,
  groupId: number,
  update: (messages: Message[]) => Message[],
): void {
  queryClient.setQueryData<ConversationData>(queryKeys.messages(groupId), (prev) => ({
    messages: update(prev?.messages ?? []),
    hasMore: prev?.hasMore ?? true,
  }));
}

export function useConversation(groupId: number) {
  const queryClient = useQueryClient();
  const key = queryKeys.messages(groupId);

  const query = useQuery<ConversationData>({
    queryKey: key,
    staleTime: 0,
    queryFn: async () => {
      const page = await chatApi.messages(groupId);
      const previous = queryClient.getQueryData<ConversationData>(key);
      return {
        // Merge by id: a stale or partial response must never replace what we already hold.
        messages: mergeLatestPage(previous?.messages ?? [], page),
        hasMore: previous ? previous.hasMore : page.length >= MESSAGE_PAGE_SIZE,
      };
    },
  });

  const loadOlder = useCallback(async () => {
    const current = queryClient.getQueryData<ConversationData>(key);
    if (!current?.hasMore) return;
    const oldest = current.messages.find((m) => m.id > 0);
    if (!oldest) return;
    const page = await chatApi.messages(groupId, oldest.id);
    queryClient.setQueryData<ConversationData>(key, (prev) => ({
      messages: addOlderPage(prev?.messages ?? [], page),
      hasMore: page.length >= MESSAGE_PAGE_SIZE,
    }));
  }, [queryClient, key, groupId]);

  return { ...query, loadOlder };
}

export function useMembers(groupId: number, enabled = true) {
  return useQuery({
    queryKey: queryKeys.members(groupId),
    queryFn: () => chatApi.members(groupId),
    enabled,
  });
}

export function useFriendStatus(userId: number | null) {
  return useQuery({
    queryKey: queryKeys.friendStatus(userId ?? 0),
    queryFn: () => chatApi.friendStatus(userId ?? 0),
    enabled: userId !== null,
  });
}
