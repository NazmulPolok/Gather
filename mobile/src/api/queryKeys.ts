// Query-key factory: the only place query keys are spelled out.
export const queryKeys = {
  me: ['me'] as const,
  groups: ['groups'] as const,
  inbox: ['inbox'] as const,
  messages: (groupId: number) => ['messages', groupId] as const,
  members: (groupId: number) => ['members', groupId] as const,
  friendStatus: (userId: number) => ['friend-status', userId] as const,
  friends: ['friends'] as const,
  friendRequests: ['friend-requests'] as const,
  recommendations: ['recommendations'] as const,
  blocked: ['blocked'] as const,
  notifications: ['notifications'] as const,
  settings: ['settings'] as const,
  profile: (username: string) => ['profile', username.toLowerCase()] as const,
  userFriends: (username: string) => ['user-friends', username.toLowerCase()] as const,
  userSearch: (query: string) => ['user-search', query] as const,
};
