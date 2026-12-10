import { z } from 'zod';

import type { Audience, Comment, Community, JoinRequest, Post, PostAuthor } from './types/feed';

const ns = z.string().nullable().optional();

const authorSchema = z.object({
  user_id: z.number(),
  name: z.string(),
  username: z.string(),
  avatar_url: ns,
});

const communitySchema = z.object({
  id: z.number(),
  name: z.string(),
  slug: z.string(),
  description: ns,
  avatar_url: ns,
  banner_url: ns,
  category: z.string().nullable().optional(),
  privacy_type: z.string().default('public'),
  join_rule: z.string().default('open'),
  member_count: z.number().default(0),
  is_member: z.boolean().default(false),
  is_admin: z.boolean().default(false),
  is_pending: z.boolean().default(false),
  can_post: z.boolean().default(true),
  can_upload_video: z.boolean().default(false),
  pending_requests_count: z.number().default(0),
});

const commentSchema = z.object({
  id: z.number(),
  post_id: z.number(),
  author: authorSchema,
  content: z.string(),
  created_at: z.string(),
});

const postSchema = z.object({
  id: z.number(),
  community: communitySchema,
  author: authorSchema,
  title: z.string(),
  content: ns,
  image_url: ns,
  video_url: ns,
  source: z.string().default('feed'),
  audience: z.string().default('public'),
  is_saved: z.boolean().default(false),
  upvote_count: z.number().default(0),
  has_upvoted: z.boolean().default(false),
  comment_count: z.number().default(0),
  views_count: z.number().default(0),
  feeling: ns,
  location: ns,
  created_at: z.string(),
  updated_at: ns,
});

const AUDIENCES: readonly Audience[] = ['public', 'friends', 'only_me'];
const empty = (v: string | null | undefined): string | null => (v ? v : null);

const toAuthor = (a: z.infer<typeof authorSchema>): PostAuthor => ({
  userId: a.user_id,
  name: a.name,
  username: a.username,
  avatarUrl: a.avatar_url ?? null,
});

function toCommunity(c: z.infer<typeof communitySchema>): Community {
  return {
    id: c.id,
    name: c.name,
    slug: c.slug,
    description: c.description ?? null,
    avatarUrl: empty(c.avatar_url),
    bannerUrl: empty(c.banner_url),
    category: c.category || 'General',
    privacy: c.privacy_type === 'private' ? 'private' : 'public',
    joinRule: c.join_rule === 'approval' ? 'approval' : 'open',
    memberCount: c.member_count,
    isMember: c.is_member,
    isAdmin: c.is_admin,
    isPending: c.is_pending,
    canPost: c.can_post,
    canUploadVideo: c.can_upload_video,
    pendingRequestsCount: c.pending_requests_count,
  };
}

export const mapCommunity = (raw: unknown): Community => toCommunity(communitySchema.parse(raw));
export const mapCommunities = (raw: unknown): Community[] =>
  z.array(communitySchema).parse(raw).map(toCommunity);

export function mapPost(raw: unknown): Post {
  const p = postSchema.parse(raw);
  return {
    id: p.id,
    community: toCommunity(p.community),
    author: toAuthor(p.author),
    title: p.title,
    content: p.content ?? null,
    imageUrl: empty(p.image_url),
    videoUrl: empty(p.video_url),
    source: p.source,
    audience: AUDIENCES.find((a) => a === p.audience) ?? 'public',
    isSaved: p.is_saved,
    likeCount: p.upvote_count,
    liked: p.has_upvoted,
    commentCount: p.comment_count,
    viewsCount: p.views_count,
    feeling: empty(p.feeling),
    location: empty(p.location),
    createdAt: p.created_at,
    updatedAt: p.updated_at ?? null,
  };
}

export const mapPosts = (raw: unknown): Post[] => z.array(z.unknown()).parse(raw).map(mapPost);

export function mapComment(raw: unknown): Comment {
  const c = commentSchema.parse(raw);
  return {
    id: c.id,
    postId: c.post_id,
    author: toAuthor(c.author),
    content: c.content,
    createdAt: c.created_at,
  };
}

export const mapComments = (raw: unknown): Comment[] =>
  z.array(z.unknown()).parse(raw).map(mapComment);

export function mapJoinRequests(raw: unknown): JoinRequest[] {
  return z
    .array(
      z.object({
        user_id: z.number(),
        name: z.string(),
        username: z.string(),
        avatar_url: ns,
        requested_at: z.string(),
      }),
    )
    .parse(raw)
    .map((r) => ({
      userId: r.user_id,
      name: r.name,
      username: r.username,
      avatarUrl: r.avatar_url ?? null,
      requestedAt: r.requested_at,
    }));
}
