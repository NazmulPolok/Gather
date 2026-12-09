// Query-key factory: the only place query keys are spelled out.
export const queryKeys = {
  me: ['me'] as const,
  groups: ['groups'] as const,
  inbox: ['inbox'] as const,
  messages: (groupId: number) => ['messages', groupId] as const,
  members: (groupId: number) => ['members', groupId] as const,
  friendStatus: (userId: number) => ['friend-status', userId] as const,
  userSearch: (query: string) => ['user-search', query] as const,
};
