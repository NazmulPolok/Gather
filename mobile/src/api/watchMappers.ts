import { z } from 'zod';

import type {
  BellLevel,
  WatchAnalytics,
  WatchHistoryItem,
  WatchPlaylist,
  WatchSubscription,
} from './types/watch';

const LEVELS: readonly BellLevel[] = ['all', 'personalized', 'none'];
const level = (v: string): BellLevel => LEVELS.find((l) => l === v) ?? 'all';

const subscriptionSchema = z.object({
  community_id: z.number(),
  slug: z.string(),
  notification_level: z.string(),
});

export const mapSubscription = (raw: unknown): WatchSubscription => {
  const s = subscriptionSchema.parse(raw);
  return { communityId: s.community_id, slug: s.slug, level: level(s.notification_level) };
};

export const mapSubscriptions = (raw: unknown): WatchSubscription[] =>
  z.array(z.unknown()).parse(raw).map(mapSubscription);

const historySchema = z.object({
  post_id: z.number(),
  progress: z.number(),
  last_position_seconds: z.number(),
  watched_at: z.string(),
});

export const mapHistoryItem = (raw: unknown): WatchHistoryItem => {
  const h = historySchema.parse(raw);
  return {
    postId: h.post_id,
    progress: h.progress,
    lastPositionSeconds: h.last_position_seconds,
    watchedAt: h.watched_at,
  };
};

export const mapHistory = (raw: unknown): WatchHistoryItem[] =>
  z.array(z.unknown()).parse(raw).map(mapHistoryItem);

const playlistSchema = z.object({
  id: z.number(),
  name: z.string(),
  post_ids: z.array(z.number()),
  created_at: z.string(),
});

export const mapPlaylist = (raw: unknown): WatchPlaylist => {
  const p = playlistSchema.parse(raw);
  return { id: p.id, name: p.name, postIds: p.post_ids, createdAt: p.created_at };
};

export const mapPlaylists = (raw: unknown): WatchPlaylist[] =>
  z.array(z.unknown()).parse(raw).map(mapPlaylist);

export const mapIds = (raw: unknown): number[] => z.array(z.number()).parse(raw);

const analyticsSchema = z.object({
  channels_count: z.number(),
  total_videos: z.number(),
  total_views: z.number(),
  total_likes: z.number(),
  total_comments: z.number(),
  total_subscribers: z.number(),
  top_videos: z.array(
    z.object({
      post_id: z.number(),
      title: z.string(),
      channel_slug: z.string(),
      channel_name: z.string(),
      views_count: z.number(),
      likes_count: z.number(),
      comments_count: z.number(),
    }),
  ),
});

export function mapAnalytics(raw: unknown): WatchAnalytics {
  const a = analyticsSchema.parse(raw);
  return {
    channelsCount: a.channels_count,
    totalVideos: a.total_videos,
    totalViews: a.total_views,
    totalLikes: a.total_likes,
    totalComments: a.total_comments,
    totalSubscribers: a.total_subscribers,
    topVideos: a.top_videos.map((v) => ({
      postId: v.post_id,
      title: v.title,
      channelSlug: v.channel_slug,
      channelName: v.channel_name,
      viewsCount: v.views_count,
      likesCount: v.likes_count,
      commentsCount: v.comments_count,
    })),
  };
}
