import {
  useInfiniteQuery,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { FEED_PAGE_SIZE } from '@/api/endpoints/feed';
import { isApiError, userMessage } from '@/api/errors';
import { queryKeys } from '@/api/queryKeys';
import type { CommunityInput, FeedSort, Post, PostInput } from '@/api/types/feed';
import type {
  BellLevel,
  ChannelPatch,
  WatchPlaylist,
  WatchSubscription,
} from '@/api/types/watch';
import { feedApi, watchApi } from '@/auth/session';
import { useToast } from '@/components/ui/Toast';
import { hasMorePages, mergePages } from '@/features/feed/feedLogic';

import { onlyVideos, toggleId, togglePlaylistMembership } from './watchLogic';

// --- Video lists -----------------------------------------------------------

export function useWatchFeed(sort: FeedSort) {
  const q = useInfiniteQuery({
    queryKey: queryKeys.watchFeed(sort),
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      feedApi.feed({ scope: 'all', sort, source: 'watch', offset: pageParam }),
    getNextPageParam: (last, all) =>
      hasMorePages(last, FEED_PAGE_SIZE) ? all.length * FEED_PAGE_SIZE : undefined,
  });
  return { ...q, videos: onlyVideos(mergePages(q.data?.pages ?? [])) };
}

export function useChannelVideos(slug: string) {
  const q = useInfiniteQuery({
    queryKey: queryKeys.channelVideos(slug),
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      feedApi.feed({
        scope: 'all',
        sort: 'new',
        source: 'watch',
        offset: pageParam,
        communitySlug: slug,
      }),
    getNextPageParam: (last, all) =>
      hasMorePages(last, FEED_PAGE_SIZE) ? all.length * FEED_PAGE_SIZE : undefined,
  });
  return { ...q, videos: onlyVideos(mergePages(q.data?.pages ?? [])) };
}

/** There is no recommendation endpoint, so "related" means more from the same channel. */
export function useRelatedVideos(slug: string | undefined, excludeId: number) {
  const q = useQuery({
    queryKey: queryKeys.relatedVideos(slug ?? ''),
    queryFn: () =>
      feedApi.feed({ scope: 'all', sort: 'new', source: 'watch', offset: 0, communitySlug: slug }),
    enabled: !!slug,
  });
  return { ...q, videos: onlyVideos(q.data ?? []).filter((p) => p.id !== excludeId) };
}

const VIDEO_BATCH_LIMIT = 60;

/**
 * Loads videos by id (history, Watch Later, playlists have no list endpoint with details).
 * A video that was deleted or is no longer visible (404) is dropped silently.
 */
export function useVideosById(ids: readonly number[]) {
  const limited = ids.slice(0, VIDEO_BATCH_LIMIT);
  const results = useQueries({
    queries: limited.map((id) => ({
      queryKey: queryKeys.post(id),
      queryFn: () => feedApi.post(id),
      staleTime: 60_000,
      retry: (count: number, e: unknown) => !(isApiError(e) && e.status === 404) && count < 2,
    })),
  });
  const videos: Post[] = [];
  results.forEach((r) => {
    if (r.data?.videoUrl) videos.push(r.data);
  });
  return {
    videos,
    loading: results.some((r) => r.isPending),
    truncated: ids.length > VIDEO_BATCH_LIMIT,
  };
}

export const useVideo = (id: number) =>
  useQuery({ queryKey: queryKeys.post(id), queryFn: () => feedApi.post(id) });

// --- Subscriptions ---------------------------------------------------------

export const useSubscriptions = () =>
  useQuery({ queryKey: queryKeys.watchSubscriptions, queryFn: watchApi.subscriptions });

export function useSubscription(slug: string | undefined): WatchSubscription | undefined {
  const { data } = useSubscriptions();
  return slug ? data?.find((s) => s.slug === slug) : undefined;
}

export function useToggleSubscribe() {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (slug: string) => watchApi.toggleSubscription(slug),
    onMutate: async (slug) => {
      await qc.cancelQueries({ queryKey: queryKeys.watchSubscriptions });
      const previous = qc.getQueryData<WatchSubscription[]>(queryKeys.watchSubscriptions);
      const has = previous?.some((s) => s.slug === slug) ?? false;
      qc.setQueryData<WatchSubscription[]>(queryKeys.watchSubscriptions, (old = []) =>
        has
          ? old.filter((s) => s.slug !== slug)
          : [{ communityId: 0, slug, level: 'all' }, ...old],
      );
      return { previous };
    },
    onError: (e, _slug, ctx) => {
      qc.setQueryData(queryKeys.watchSubscriptions, ctx?.previous);
      toast.show(userMessage(e), 'error');
    },
    onSettled: (_r, _e, slug) => {
      void qc.invalidateQueries({ queryKey: queryKeys.watchSubscriptions });
      void qc.invalidateQueries({ queryKey: queryKeys.community(slug) });
      void qc.invalidateQueries({ queryKey: queryKeys.communities });
    },
  });
}

export function useSetBell() {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: ({ slug, level }: { slug: string; level: BellLevel }) =>
      watchApi.setBell(slug, level),
    onSuccess: (sub) => {
      qc.setQueryData<WatchSubscription[]>(queryKeys.watchSubscriptions, (old = []) =>
        old.some((s) => s.slug === sub.slug)
          ? old.map((s) => (s.slug === sub.slug ? sub : s))
          : [sub, ...old],
      );
    },
    onError: (e) => toast.show(userMessage(e), 'error'),
  });
}

// --- History ---------------------------------------------------------------

export const useHistory = () =>
  useQuery({ queryKey: queryKeys.watchHistory, queryFn: watchApi.history });

export function useClearHistory() {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: () => watchApi.clearHistory(),
    onSuccess: () => {
      qc.setQueryData(queryKeys.watchHistory, []);
      toast.show('Watch history cleared', 'success');
    },
    onError: (e) => toast.show(userMessage(e), 'error'),
  });
}

// --- Watch Later -----------------------------------------------------------

export const useWatchLater = () =>
  useQuery({ queryKey: queryKeys.watchLater, queryFn: watchApi.later });

export function useToggleLater() {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (postId: number) => watchApi.toggleLater(postId),
    onMutate: async (postId) => {
      await qc.cancelQueries({ queryKey: queryKeys.watchLater });
      const previous = qc.getQueryData<number[]>(queryKeys.watchLater);
      qc.setQueryData<number[]>(queryKeys.watchLater, (old = []) => toggleId(old, postId));
      return { previous };
    },
    onSuccess: (res) => toast.show(res.saved ? 'Saved to Watch Later' : 'Removed from Watch Later', 'success'),
    onError: (e, _id, ctx) => {
      qc.setQueryData(queryKeys.watchLater, ctx?.previous);
      toast.show(userMessage(e), 'error');
    },
    onSettled: () => void qc.invalidateQueries({ queryKey: queryKeys.watchLater }),
  });
}

// --- Playlists -------------------------------------------------------------

export const usePlaylists = () =>
  useQuery({ queryKey: queryKeys.watchPlaylists, queryFn: watchApi.playlists });

export function useCreatePlaylist() {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (name: string) => watchApi.createPlaylist(name.trim()),
    onSuccess: (created) => {
      qc.setQueryData<WatchPlaylist[]>(queryKeys.watchPlaylists, (old = []) => [created, ...old]);
    },
    onError: (e) => toast.show(userMessage(e), 'error'),
  });
}

export function useDeletePlaylist() {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (id: number) => watchApi.deletePlaylist(id),
    onSuccess: (_r, id) => {
      qc.setQueryData<WatchPlaylist[]>(queryKeys.watchPlaylists, (old = []) =>
        old.filter((p) => p.id !== id),
      );
      toast.show('Playlist deleted', 'success');
    },
    onError: (e) => toast.show(userMessage(e), 'error'),
  });
}

export function useTogglePlaylistItem() {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: ({ playlistId, postId }: { playlistId: number; postId: number }) =>
      watchApi.togglePlaylistItem(playlistId, postId),
    onMutate: async ({ playlistId, postId }) => {
      await qc.cancelQueries({ queryKey: queryKeys.watchPlaylists });
      const previous = qc.getQueryData<WatchPlaylist[]>(queryKeys.watchPlaylists);
      qc.setQueryData<WatchPlaylist[]>(queryKeys.watchPlaylists, (old = []) =>
        togglePlaylistMembership(old, playlistId, postId),
      );
      return { previous };
    },
    onError: (e, _v, ctx) => {
      qc.setQueryData(queryKeys.watchPlaylists, ctx?.previous);
      toast.show(userMessage(e), 'error');
    },
    onSettled: () => void qc.invalidateQueries({ queryKey: queryKeys.watchPlaylists }),
  });
}

// --- Channels and videos ---------------------------------------------------

export function useCreateChannel() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CommunityInput) => feedApi.createCommunity(input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.communities });
    },
  });
}

export function useUpdateChannel(slug: string) {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (patch: ChannelPatch) => watchApi.updateChannel(slug, patch),
    onSuccess: (community) => {
      qc.setQueryData(queryKeys.community(slug), community);
      void qc.invalidateQueries({ queryKey: queryKeys.communities });
      toast.show('Channel updated', 'success');
    },
    onError: (e) => toast.show(userMessage(e), 'error'),
  });
}

export function useDeleteChannel() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (slug: string) => feedApi.deleteCommunity(slug),
    onSuccess: (_r, slug) => {
      qc.removeQueries({ queryKey: queryKeys.community(slug) });
      qc.removeQueries({ queryKey: queryKeys.channelVideos(slug) });
      void qc.invalidateQueries({ queryKey: queryKeys.communities });
      void qc.invalidateQueries({ queryKey: ['watch-feed'] });
      void qc.invalidateQueries({ queryKey: queryKeys.watchSubscriptions });
      void qc.invalidateQueries({ queryKey: queryKeys.watchAnalytics });
    },
  });
}

export function usePublishVideo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: PostInput) => feedApi.createPost({ ...input, source: 'watch' }),
    onSuccess: (post) => {
      void qc.invalidateQueries({ queryKey: ['watch-feed'] });
      void qc.invalidateQueries({ queryKey: queryKeys.channelVideos(post.community.slug) });
      void qc.invalidateQueries({ queryKey: queryKeys.watchAnalytics });
    },
  });
}

export function useDeleteVideo() {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (post: Post) => feedApi.deletePost(post.id),
    onSuccess: (_r, post) => {
      qc.removeQueries({ queryKey: queryKeys.post(post.id) });
      void qc.invalidateQueries({ queryKey: ['watch-feed'] });
      void qc.invalidateQueries({ queryKey: queryKeys.channelVideos(post.community.slug) });
      void qc.invalidateQueries({ queryKey: queryKeys.watchAnalytics });
      toast.show('Video deleted', 'success');
    },
    onError: (e) => toast.show(userMessage(e), 'error'),
  });
}

export function useEditVideo() {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: ({ id, title, content }: { id: number; title: string; content: string }) =>
      feedApi.updatePost(id, { title, content }),
    onSuccess: (post) => {
      qc.setQueryData(queryKeys.post(post.id), post);
      void qc.invalidateQueries({ queryKey: ['watch-feed'] });
      void qc.invalidateQueries({ queryKey: queryKeys.channelVideos(post.community.slug) });
      toast.show('Video updated', 'success');
    },
    onError: (e) => toast.show(userMessage(e), 'error'),
  });
}

export const useAnalytics = (enabled: boolean) =>
  useQuery({ queryKey: queryKeys.watchAnalytics, queryFn: watchApi.analytics, enabled });
