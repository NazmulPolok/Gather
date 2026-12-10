export type BellLevel = 'all' | 'personalized' | 'none';

export type WatchSubscription = {
  communityId: number;
  slug: string;
  level: BellLevel;
};

export type WatchHistoryItem = {
  postId: number;
  /** 0 to 100. The server only ever raises it. */
  progress: number;
  lastPositionSeconds: number;
  watchedAt: string;
};

export type WatchPlaylist = {
  id: number;
  name: string;
  postIds: number[];
  createdAt: string;
};

export type WatchTopVideo = {
  postId: number;
  title: string;
  channelSlug: string;
  channelName: string;
  viewsCount: number;
  likesCount: number;
  commentsCount: number;
};

export type WatchAnalytics = {
  channelsCount: number;
  totalVideos: number;
  totalViews: number;
  totalLikes: number;
  totalComments: number;
  totalSubscribers: number;
  topVideos: WatchTopVideo[];
};

export type ChannelPatch = {
  name?: string;
  description?: string;
  category?: string;
  privacy?: 'public' | 'private';
};

export type VideoInput = {
  communityId: number;
  title: string;
  description: string | null;
  videoUrl: string;
  audience: 'public' | 'friends' | 'only_me';
};
