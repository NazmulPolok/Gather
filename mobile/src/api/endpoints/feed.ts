import {
  mapComment,
  mapComments,
  mapCommunities,
  mapCommunity,
  mapJoinRequests,
  mapPost,
  mapPosts,
} from '../feedMappers';
import type { HttpClient } from '../http';
import type { CommunityInput, FeedScope, FeedSort, PostInput } from '../types/feed';

export const FEED_PAGE_SIZE = 20;

const slugPath = (slug: string) => encodeURIComponent(slug);

const FEED_TYPE: Record<FeedScope, string> = {
  all: 'all',
  following: 'following',
  favorites: 'favorites',
};

export function createFeedApi(http: HttpClient) {
  return {
    /** Offset pagination (the backend has no cursors). `source=feed` keeps Watch videos out of the feed. */
    feed: async (opts: {
      scope: FeedScope;
      sort: FeedSort;
      /** Defaults to the news feed; `watch` returns Watch videos only. */
      source?: 'feed' | 'watch';
      offset: number;
      communitySlug?: string;
      authorUsername?: string;
    }) => {
      const q = new URLSearchParams({
        feed_type: FEED_TYPE[opts.scope],
        sort: opts.sort,
        source: opts.source ?? 'feed',
        limit: String(FEED_PAGE_SIZE),
        offset: String(opts.offset),
      });
      if (opts.communitySlug) q.set('community_slug', opts.communitySlug);
      if (opts.authorUsername) q.set('author_username', opts.authorUsername);
      return mapPosts(await http.request(`/api/feed?${q.toString()}`));
    },
    userPosts: async (username: string) =>
      mapPosts(
        await http.request(`/api/feed/users/${encodeURIComponent(username)}/posts?limit=50`),
      ),
    saved: async () => mapPosts(await http.request('/api/feed/saved')),
    post: async (id: number) => mapPost(await http.request(`/api/feed/posts/${id}`)),

    createPost: async (input: PostInput) =>
      mapPost(
        await http.request('/api/feed/posts', {
          method: 'POST',
          body: {
            community_id: input.communityId,
            title: input.title,
            content: input.content,
            image_url: input.imageUrl,
            video_url: input.videoUrl,
            audience: input.audience,
            feeling: input.feeling,
            location: input.location,
            source: input.source ?? 'feed',
          },
        }),
      ),
    updatePost: async (
      id: number,
      patch: { title?: string; content?: string; audience?: string },
    ) => mapPost(await http.request(`/api/feed/posts/${id}`, { method: 'PATCH', body: patch })),
    deletePost: (id: number) =>
      http.request<unknown>(`/api/feed/posts/${id}`, { method: 'DELETE' }),

    /** Toggles the like. The server answers with the new state and count. */
    toggleLike: (id: number) =>
      http.request<{ has_upvoted: boolean; upvote_count: number }>(`/api/feed/posts/${id}/react`, {
        method: 'POST',
      }),
    save: (id: number) => http.request<unknown>(`/api/feed/posts/${id}/save`, { method: 'POST' }),
    unsave: (id: number) =>
      http.request<unknown>(`/api/feed/posts/${id}/save`, { method: 'DELETE' }),
    hide: (id: number) => http.request<unknown>(`/api/feed/posts/${id}/hide`, { method: 'POST' }),
    snooze: (id: number, days = 30) =>
      http.request<unknown>(`/api/feed/posts/${id}/snooze?days=${days}`, { method: 'POST' }),
    report: (id: number, reason: string) =>
      http.request<unknown>(`/api/feed/posts/${id}/report?reason=${encodeURIComponent(reason)}`, {
        method: 'POST',
      }),
    view: (id: number) => http.request<unknown>(`/api/feed/posts/${id}/view`, { method: 'POST' }),

    comments: async (postId: number) =>
      mapComments(await http.request(`/api/feed/posts/${postId}/comments?limit=100&offset=0`)),
    addComment: async (postId: number, content: string) =>
      mapComment(
        await http.request(`/api/feed/posts/${postId}/comments`, {
          method: 'POST',
          body: { content },
        }),
      ),
    deleteComment: (id: number) =>
      http.request<unknown>(`/api/feed/comments/${id}`, { method: 'DELETE' }),

    communities: async () => mapCommunities(await http.request('/api/feed/communities')),
    community: async (slug: string) =>
      mapCommunity(await http.request(`/api/feed/communities/${slugPath(slug)}`)),
    createCommunity: async (input: CommunityInput) =>
      mapCommunity(
        await http.request('/api/feed/communities', {
          method: 'POST',
          body: {
            name: input.name,
            slug: input.slug,
            description: input.description,
            privacy_type: input.privacy,
            join_rule: input.joinRule,
            category: input.category ?? 'General',
          },
        }),
      ),
    join: (slug: string) =>
      http.request<{ status: string }>(`/api/feed/communities/${slugPath(slug)}/join`, {
        method: 'POST',
      }),
    leave: (slug: string) =>
      http.request<unknown>(`/api/feed/communities/${slugPath(slug)}/leave`, { method: 'POST' }),
    deleteCommunity: (slug: string) =>
      http.request<unknown>(`/api/feed/communities/${slugPath(slug)}`, { method: 'DELETE' }),
    requests: async (slug: string) =>
      mapJoinRequests(await http.request(`/api/feed/communities/${slugPath(slug)}/requests`)),
    approve: (slug: string, userId: number) =>
      http.request<unknown>(`/api/feed/communities/${slugPath(slug)}/requests/${userId}/approve`, {
        method: 'POST',
      }),
    reject: (slug: string, userId: number) =>
      http.request<unknown>(`/api/feed/communities/${slugPath(slug)}/requests/${userId}/reject`, {
        method: 'POST',
      }),
  };
}

export type FeedApi = ReturnType<typeof createFeedApi>;
