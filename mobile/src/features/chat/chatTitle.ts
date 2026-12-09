import type { Group } from '@/api/types/chat';

/** Direct chats are titled with the other person's name; everything else uses the group name. */
export function chatTitle(group: Pick<Group, 'name' | 'groupType' | 'directPeer'>): string {
  const peer = group.directPeer;
  if (group.groupType === 'direct' && peer) {
    const full = `${peer.firstName} ${peer.lastName}`.trim();
    return full || peer.username;
  }
  return group.name;
}

export function chatAvatarUri(group: Pick<Group, 'avatarUrl' | 'directPeer' | 'groupType'>) {
  return group.groupType === 'direct' ? (group.directPeer?.avatarUrl ?? null) : group.avatarUrl;
}
