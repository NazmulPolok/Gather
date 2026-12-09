import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { userMessage } from '@/api/errors';
import { queryKeys } from '@/api/queryKeys';
import type { FriendStatus, PublicUser } from '@/api/types/social';
import { socialApi } from '@/auth/session';
import { useToast } from '@/components/ui/Toast';

export const useFriends = () =>
  useQuery({ queryKey: queryKeys.friends, queryFn: socialApi.friends, meta: { persist: true } });

export const useFriendRequests = () =>
  useQuery({ queryKey: queryKeys.friendRequests, queryFn: socialApi.requests });

export const useRecommendations = () =>
  useQuery({ queryKey: queryKeys.recommendations, queryFn: () => socialApi.recommendations(10) });

export const useBlocked = () =>
  useQuery({ queryKey: queryKeys.blocked, queryFn: socialApi.blocked });

export const useNotifications = () =>
  useQuery({
    queryKey: queryKeys.notifications,
    queryFn: () => socialApi.notifications(50),
    refetchInterval: 60_000,
  });

export const useUnreadCount = (): number => useNotifications().data?.unreadCount ?? 0;

export const useSettings = () =>
  useQuery({ queryKey: queryKeys.settings, queryFn: socialApi.settings });

export const useProfile = (username: string) =>
  useQuery({ queryKey: queryKeys.profile(username), queryFn: () => socialApi.profile(username) });

export const useUserFriends = (username: string) =>
  useQuery({
    queryKey: queryKeys.userFriends(username),
    queryFn: () => socialApi.userFriends(username),
  });

export type FriendAction =
  'add' | 'accept' | 'decline' | 'cancel' | 'unfriend' | 'block' | 'unblock';

const RUN: Record<FriendAction, (id: number) => Promise<FriendStatus>> = {
  add: socialApi.sendRequest,
  accept: socialApi.accept,
  decline: socialApi.decline,
  cancel: socialApi.cancel,
  unfriend: socialApi.unfriend,
  block: socialApi.block,
  unblock: socialApi.unblock,
};

const DONE: Record<FriendAction, string | null> = {
  add: 'Friend request sent',
  accept: 'You are now friends',
  decline: null,
  cancel: null,
  unfriend: 'Removed from your friends',
  block: 'Blocked',
  unblock: 'Unblocked',
};

/** Runs a friend action, refreshes everything that shows friendship state, and reports errors in a toast. */
export function useFriendAction() {
  const queryClient = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: ({ action, userId }: { action: FriendAction; userId: number }) =>
      RUN[action](userId),
    onSuccess: (_status, { action }) => {
      const message = DONE[action];
      if (message) toast.show(message, 'success');
      for (const key of [
        queryKeys.friends,
        queryKeys.friendRequests,
        queryKeys.recommendations,
        queryKeys.blocked,
        queryKeys.notifications,
      ]) {
        void queryClient.invalidateQueries({ queryKey: key });
      }
      void queryClient.invalidateQueries({ queryKey: ['profile'] });
      void queryClient.invalidateQueries({ queryKey: ['friend-status'] });
      void queryClient.invalidateQueries({ queryKey: ['user-search'] });
    },
    onError: (e) => toast.show(userMessage(e), 'error'),
  });
}

/** Local-first search over the cached friends list: matches name, username and nickname. */
export function filterPeople(people: readonly PublicUser[], query: string): PublicUser[] {
  const needle = query.trim().replace(/^@/, '').toLowerCase();
  if (!needle) return [];
  return people.filter((p) =>
    [p.username, `${p.firstName} ${p.lastName}`, `${p.lastName} ${p.firstName}`, p.nickname ?? '']
      .join('|')
      .toLowerCase()
      .includes(needle),
  );
}

/** Local friends first, then server results that are not already shown. */
export function mergeSearch<T extends { id: number }>(
  local: readonly T[],
  remote: readonly T[],
): T[] {
  const seen = new Set(local.map((p) => p.id));
  return [...local, ...remote.filter((p) => !seen.has(p.id))];
}
