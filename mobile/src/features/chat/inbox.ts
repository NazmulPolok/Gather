import type { Group, InboxLastMessage, InboxSummary } from '@/api/types/chat';
import { parseServerDate } from '@/lib/time';

import { chatTitle } from './chatTitle';

export type InboxFilter = 'all' | 'groups' | 'direct' | 'archived';

export type InboxItem = {
  group: Group;
  title: string;
  unreadCount: number;
  lastMessage: InboxLastMessage | null;
};

function sortKey(item: InboxItem): number {
  return item.lastMessage ? parseServerDate(item.lastMessage.createdAt).getTime() : 0;
}

/** Joins the group list with the inbox summary, then filters, searches and sorts (newest activity first). */
export function buildInbox(
  groups: readonly Group[],
  summaries: readonly InboxSummary[],
  filter: InboxFilter,
  search: string,
): InboxItem[] {
  const byGroup = new Map(summaries.map((s) => [s.groupId, s]));
  const needle = search.trim().toLowerCase();
  return groups
    .filter((g) => (filter === 'archived' ? g.isArchived : !g.isArchived))
    .filter((g) => filter !== 'groups' || g.groupType !== 'direct')
    .filter((g) => filter !== 'direct' || g.groupType === 'direct')
    .filter((g) => !needle || chatTitle(g).toLowerCase().includes(needle))
    .map((group) => {
      const summary = byGroup.get(group.id);
      return {
        group,
        title: chatTitle(group),
        unreadCount: summary?.unreadCount ?? 0,
        lastMessage: summary?.lastMessage ?? null,
      };
    })
    .sort((a, b) => sortKey(b) - sortKey(a) || b.group.id - a.group.id);
}

export function totalUnread(items: readonly InboxItem[]): number {
  return items.reduce((sum, i) => sum + i.unreadCount, 0);
}

/** Preview line: own messages are prefixed with "You:", group messages with the sender's name. */
export function previewLine(item: InboxItem): string {
  const last = item.lastMessage;
  if (!last) return 'No messages yet';
  if (last.isOwn) return `You: ${last.preview}`;
  return item.group.groupType === 'direct' ? last.preview : `${last.senderName}: ${last.preview}`;
}

const INVITE_CODE_LENGTH = 8;

/** Invite codes are 8 characters; users type or paste them in any case with stray spaces. */
export function normalizeInviteCode(raw: string): string {
  return raw
    .replace(/[^A-Za-z0-9]/g, '')
    .toUpperCase()
    .slice(0, INVITE_CODE_LENGTH);
}

export function isInviteCode(value: string): boolean {
  return new RegExp(`^[A-Z0-9]{${INVITE_CODE_LENGTH}}$`).test(value);
}
