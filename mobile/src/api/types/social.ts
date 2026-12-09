export type FriendStatus =
  'none' | 'pending_sent' | 'pending_received' | 'friends' | 'blocked' | 'self';

export type PublicUser = {
  id: number;
  username: string;
  firstName: string;
  lastName: string;
  nickname: string | null;
  avatarUrl: string | null;
  mutualFriendsCount: number;
};

export type FriendRequest = {
  id: number;
  userId: number;
  username: string;
  name: string;
  avatarUrl: string | null;
  direction: 'incoming' | 'outgoing';
  createdAt: string;
};

export type SearchUser = PublicUser & { friendStatus: FriendStatus };

export type NotificationType =
  'join_request' | 'message' | 'mention' | 'friend_request' | 'friend_accepted';

export type AppNotification = {
  id: number;
  groupId: number | null;
  groupName: string | null;
  actorId: number;
  actorName: string;
  actorUsername: string;
  type: NotificationType;
  resolution: 'accepted' | 'declined' | null;
  read: boolean;
  createdAt: string;
};

export type NotificationFeed = { items: AppNotification[]; unreadCount: number };

export type Profile = {
  id: number;
  username: string;
  firstName: string;
  lastName: string;
  nickname: string | null;
  avatarUrl: string | null;
  createdAt: string;
  postCount: number;
  totalUpvotes: number;
  communityCount: number;
};

export type UserSettings = {
  notificationPreviews: boolean;
  soundEnabled: boolean;
  postNotificationsEnabled: boolean;
};
