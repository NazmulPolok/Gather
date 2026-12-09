import {
  type InfiniteData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { FEED_PAGE_SIZE } from '@/api/endpoints/feed';
import { userMessage } from '@/api/errors';
import { queryKeys } from '@/api/queryKeys';
import type { Comment, FeedScope, FeedSort, Post } from '@/api/types/feed';
import { feedApi } from '@/auth/session';
import { useSessionStore } from '@/auth/sessionStore';
import { useToast } from '@/components/ui/Toast';

import { applyLike, hasMorePages, mergePages, patchPost, removePost } from './feedLogic';

type Pages = InfiniteData<Post[], number>;

export function useFeed(scope: FeedScope, sort: FeedSort) {
  const q = useInfiniteQuery({
    queryKey: queryKeys.feed(scope, sort),
    initialPageParam: 0,
    queryFn: ({ pageParam }) => feedApi.feed({ scope, sort, offset: pageParam }),
    getNextPageParam: (last, all) =>
      hasMorePages(last, FEED_PAGE_SIZE) ? all.length * FEED_PAGE_SIZE : undefined,
    meta: { persist: scope === 'all' && sort === 'new' },
  });
  return { ...q, posts: mergePages(q.data?.pages ?? []) };
}

export function useCommunityFeed(slug: string) {
  const q = useInfiniteQuery({
    queryKey: queryKeys.communityFeed(slug),
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      feedApi.feed({ scope: 'all', sort: 'new', offset: pageParam, communitySlug: slug }),
    getNextPageParam: (last, all) =>
      hasMorePages(last, FEED_PAGE_SIZE) ? all.length * FEED_PAGE_SIZE : undefined,
  });
  return { ...q, posts: mergePages(q.data?.pages ?? []) };
}

export const usePost = (id: number) =>
  useQuery({ queryKey: queryKeys.post(id), queryFn: () => feedApi.post(id) });
export const useComments = (id: number) =>
  useQuery({ queryKey: queryKeys.comments(id), queryFn: () => feedApi.comments(id) });
export const useCommunities = () =>
  useQuery({ queryKey: queryKeys.communities, queryFn: feedApi.communities });
export const useCommunity = (slug: string) =>
  useQuery({ queryKey: queryKeys.community(slug), queryFn: () => feedApi.community(slug) });
export const useSavedPosts = () =>
  useQuery({ queryKey: queryKeys.savedPosts, queryFn: feedApi.saved });
export const useUserPosts = (username: string) =>
  useQuery({ queryKey: queryKeys.userPosts(username), queryFn: () => feedApi.userPosts(username) });
export const useJoinRequests = (slug: string, enabled: boolean) =>
  useQuery({
    queryKey: queryKeys.communityRequests(slug),
    queryFn: () => feedApi.requests(slug),
    enabled,
  });

/** Applies a change to a post in the feed caches and the detail cache. Returns a rollback. */
function usePatchEverywhere() {
  const qc = useQueryClient();
  return (id: number, patch: (p: Post) => Post) => {
    const snapshots = qc.getQueriesData<Pages>({ queryKey: ['feed'] });
    const community = qc.getQueriesData<Pages>({ queryKey: ['community-feed'] });
    const detail = qc.getQueryData<Post>(queryKeys.post(id));
    for (const [key, data] of [...snapshots, ...community]) {
      if (data) qc.setQueryData<Pages>(key, { ...data, pages: patchPost(data.pages, id, patch) });
    }
    if (detail) qc.setQueryData(queryKeys.post(id), patch(detail));
    return () => {
      for (const [key, data] of [...snapshots, ...community]) qc.setQueryData(key, data);
      if (detail) qc.setQueryData(queryKeys.post(id), detail);
    };
  };
}

export function useLike() {
  const toast = useToast();
  const patch = usePatchEverywhere();
  return useMutation({
    mutationFn: (post: Post) => feedApi.toggleLike(post.id),
    onMutate: (post) => ({ rollback: patch(post.id, applyLike) }),
    onSuccess: (res, post) => {
      patch(post.id, (p) => ({ ...p, liked: res.has_upvoted, likeCount: res.upvote_count }));
    },
    onError: (e, _post, ctx) => {
      ctx?.rollback();
      toast.show(userMessage(e), 'error');
    },
  });
}

export function useSaveToggle() {
  const toast = useToast();
  const qc = useQueryClient();
  const patch = usePatchEverywhere();
  return useMutation({
    mutationFn: (post: Post) => (post.isSaved ? feedApi.unsave(post.id) : feedApi.save(post.id)),
    onMutate: (post) => ({ rollback: patch(post.id, (p) => ({ ...p, isSaved: !p.isSaved })) }),
    onSuccess: (_r, post) => {
      toast.show(post.isSaved ? 'Removed from saved' : 'Saved', 'success');
      void qc.invalidateQueries({ queryKey: queryKeys.savedPosts });
    },
    onError: (e, _p, ctx) => {
      ctx?.rollback();
      toast.show(userMessage(e), 'error');
    },
  });
}

/** Hide / snooze remove the post from the lists right away. */
export function useDropPost() {
  const toast = useToast();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ post, kind }: { post: Post; kind: 'hide' | 'snooze' | 'delete' }) =>
      kind === 'hide'
        ? feedApi.hide(post.id)
        : kind === 'snooze'
          ? feedApi.snooze(post.id, 30)
          : feedApi.deletePost(post.id),
    onSuccess: (_r, { post, kind }) => {
      for (const key of [['feed'], ['community-feed'], ['saved-posts'], ['user-posts']]) {
        for (const [k, data] of qc.getQueriesData<Pages | Post[]>({ queryKey: key })) {
          if (!data) continue;
          if (Array.isArray(data))
            qc.setQueryData(
              k,
              data.filter((p) => p.id !== post.id),
            );
          else qc.setQueryData(k, { ...data, pages: removePost(data.pages, post.id) });
        }
      }
      toast.show(
        kind === 'hide'
          ? 'Post hidden'
          : kind === 'snooze'
            ? `Snoozed ${post.author.name} for 30 days`
            : 'Post deleted',
        'success',
      );
    },
    onError: (e) => toast.show(userMessage(e), 'error'),
  });
}

export function useReport() {
  const toast = useToast();
  return useMutation({
    mutationFn: ({ id, reason }: { id: number; reason: string }) => feedApi.report(id, reason),
    onSuccess: () => toast.show('Thanks. We will review this post.', 'success'),
    onError: (e) => toast.show(userMessage(e), 'error'),
  });
}

/** Optimistic comment with rollback; the real row replaces the temporary one. */
export function useAddComment(postId: number) {
  const qc = useQueryClient();
  const toast = useToast();
  const patch = usePatchEverywhere();
  return useMutation({
    mutationFn: (content: string) => feedApi.addComment(postId, content),
    onMutate: async (content) => {
      await qc.cancelQueries({ queryKey: queryKeys.comments(postId) });
      const prev = qc.getQueryData<Comment[]>(queryKeys.comments(postId));
      const me = useSessionStore.getState().user;
      const temp: Comment = {
        id: -Date.now(),
        postId,
        content,
        createdAt: new Date().toISOString(),
        pending: true,
        author: {
          userId: me?.id ?? 0,
          name: `${me?.firstName ?? ''} ${me?.lastName ?? ''}`.trim(),
          username: me?.username ?? '',
          avatarUrl: me?.avatarUrl ?? null,
        },
      };
      qc.setQueryData<Comment[]>(queryKeys.comments(postId), [...(prev ?? []), temp]);
      const rollbackCount = patch(postId, (p) => ({ ...p, commentCount: p.commentCount + 1 }));
      return { prev, temp, rollbackCount };
    },
    onSuccess: (real, _c, ctx) => {
      qc.setQueryData<Comment[]>(queryKeys.comments(postId), (list) =>
        (list ?? []).map((c) => (c.id === ctx.temp.id ? real : c)),
      );
    },
    onError: (e, _c, ctx) => {
      qc.setQueryData(queryKeys.comments(postId), ctx?.prev);
      ctx?.rollbackCount();
      toast.show(userMessage(e), 'error');
    },
  });
}

export function useDeleteComment(postId: number) {
  const qc = useQueryClient();
  const toast = useToast();
  const patch = usePatchEverywhere();
  return useMutation({
    mutationFn: (id: number) => feedApi.deleteComment(id),
    onSuccess: (_r, id) => {
      qc.setQueryData<Comment[]>(queryKeys.comments(postId), (l) =>
        (l ?? []).filter((c) => c.id !== id),
      );
      patch(postId, (p) => ({ ...p, commentCount: Math.max(0, p.commentCount - 1) }));
    },
    onError: (e) => toast.show(userMessage(e), 'error'),
  });
}

export function useCommunityActions(slug: string) {
  const qc = useQueryClient();
  const toast = useToast();
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: queryKeys.community(slug) });
    void qc.invalidateQueries({ queryKey: queryKeys.communities });
    void qc.invalidateQueries({ queryKey: ['feed'] });
  };
  const opts = { onSuccess: refresh, onError: (e: unknown) => toast.show(userMessage(e), 'error') };
  return {
    join: useMutation({ mutationFn: () => feedApi.join(slug), ...opts }),
    leave: useMutation({ mutationFn: () => feedApi.leave(slug), ...opts }),
    approve: useMutation({
      mutationFn: (uid: number) => feedApi.approve(slug, uid),
      onSuccess: () => {
        refresh();
        void qc.invalidateQueries({ queryKey: queryKeys.communityRequests(slug) });
      },
      onError: opts.onError,
    }),
    reject: useMutation({
      mutationFn: (uid: number) => feedApi.reject(slug, uid),
      onSuccess: () => {
        refresh();
        void qc.invalidateQueries({ queryKey: queryKeys.communityRequests(slug) });
      },
      onError: opts.onError,
    }),
  };
}
