export type Audience = 'public' | 'friends' | 'only_me';
export type FeedSort = 'new' | 'top';
export type FeedScope = 'all' | 'following' | 'favorites';

export type PostAuthor = {
  userId: number;
  name: string;
  username: string;
  avatarUrl: string | null;
};

export type Community = {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  avatarUrl: string | null;
  bannerUrl: string | null;
  privacy: 'public' | 'private';
  joinRule: 'open' | 'approval';
  category: string;
  memberCount: number;
  isMember: boolean;
  isAdmin: boolean;
  isPending: boolean;
  canPost: boolean;
  canUploadVideo: boolean;
  pendingRequestsCount: number;
};

export type Post = {
  id: number;
  community: Community;
  author: PostAuthor;
  title: string;
  content: string | null;
  imageUrl: string | null;
  videoUrl: string | null;
  source: string;
  audience: Audience;
  isSaved: boolean;
  likeCount: number;
  liked: boolean;
  commentCount: number;
  viewsCount: number;
  feeling: string | null;
  location: string | null;
  createdAt: string;
  updatedAt: string | null;
};

export type Comment = {
  id: number;
  postId: number;
  author: PostAuthor;
  content: string;
  createdAt: string;
  /** Device-only: still being sent. */
  pending?: boolean;
};

export type JoinRequest = {
  userId: number;
  name: string;
  username: string;
  avatarUrl: string | null;
  requestedAt: string;
};

export type PostInput = {
  communityId: number;
  title: string;
  content: string | null;
  imageUrl: string | null;
  videoUrl: string | null;
  audience: Audience;
  feeling: string | null;
  location: string | null;
  /** `watch` publishes the post as a Watch video; default is the news feed. */
  source?: 'feed' | 'watch';
};

export type CommunityInput = {
  name: string;
  slug: string;
  description: string | null;
  privacy: 'public' | 'private';
  joinRule: 'open' | 'approval';
  category?: string;
};
