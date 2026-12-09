import type { Group, InboxSummary } from '@/api/types/chat';
import {
  buildInbox,
  isInviteCode,
  normalizeInviteCode,
  previewLine,
  totalUnread,
} from '@/features/chat/inbox';
import { parseProductShare } from '@/features/chat/productMarker';
import { buildTimeline } from '@/features/chat/timeline';

import { msg } from './chatFixtures';

function group(over: Partial<Group> & { id: number }): Group {
  return {
    name: `G${over.id}`,
    inviteCode: 'ABCD1234',
    ownerId: 1,
    joinPolicy: 'open',
    avatarUrl: null,
    groupType: 'group',
    disappearingTimer: 0,
    isArchived: false,
    isMuted: false,
    pinnedMessageId: null,
    directPeer: null,
    ...over,
  };
}
const summary = (groupId: number, unread: number, at: string): InboxSummary => ({
  groupId,
  unreadCount: unread,
  lastMessage: { id: groupId, preview: 'hey', senderName: 'Sam', isOwn: false, createdAt: at },
});

describe('inbox', () => {
  const groups = [
    group({ id: 1, name: 'Alpha' }),
    group({
      id: 2,
      name: 'Beta',
      groupType: 'direct',
      directPeer: { id: 9, username: 'bea', firstName: 'Bea', lastName: 'Ray', avatarUrl: null },
    }),
    group({ id: 3, name: 'Old', isArchived: true }),
  ];
  const sums = [summary(1, 2, '2026-12-09T09:00:00Z'), summary(2, 1, '2026-12-09T11:00:00Z')];

  it('sorts newest first and hides archived from All', () => {
    expect(buildInbox(groups, sums, 'all', '').map((i) => i.group.id)).toEqual([2, 1]);
  });
  it('filters Groups, Direct and Archived', () => {
    expect(buildInbox(groups, sums, 'groups', '').map((i) => i.group.id)).toEqual([1]);
    expect(buildInbox(groups, sums, 'direct', '').map((i) => i.group.id)).toEqual([2]);
    expect(buildInbox(groups, sums, 'archived', '').map((i) => i.group.id)).toEqual([3]);
  });
  it('searches by the displayed title (peer name for direct chats)', () => {
    expect(buildInbox(groups, sums, 'all', 'bea ray').map((i) => i.group.id)).toEqual([2]);
  });
  it('sums unread and builds preview lines', () => {
    const items = buildInbox(groups, sums, 'all', '');
    expect(totalUnread(items)).toBe(3);
    expect(previewLine(items[0]!)).toBe('hey');
    expect(previewLine(items[1]!)).toBe('Sam: hey');
  });
});

describe('invite codes', () => {
  it('normalizes case, spaces and length', () => {
    expect(normalizeInviteCode(' ab-cd 1234xyz ')).toBe('ABCD1234');
    expect(isInviteCode('ABCD1234')).toBe(true);
    expect(isInviteCode('ABC')).toBe(false);
  });
});

describe('timeline', () => {
  it('adds day separators and groups runs', () => {
    const now = new Date('2026-12-09T12:00:00Z');
    const items = buildTimeline(
      [
        msg({ id: 1, createdAt: '2026-12-08T10:00:00Z' }),
        msg({ id: 2, createdAt: '2026-12-09T10:00:00Z' }),
        msg({ id: 3, createdAt: '2026-12-09T10:01:00Z' }),
        msg({ id: 4, createdAt: '2026-12-09T10:02:00Z', senderId: 5, senderName: 'Other' }),
      ],
      now,
    );
    expect(items.map((i) => i.kind)).toEqual([
      'day',
      'message',
      'day',
      'message',
      'message',
      'message',
    ]);
    const m = items.filter((i) => i.kind === 'message');
    expect(m.map((i) => i.kind === 'message' && [i.startsRun, i.endsRun])).toEqual([
      [true, true],
      [true, false],
      [false, true],
      [true, true],
    ]);
  });
});

describe('product marker', () => {
  it('parses the legacy marker and ignores normal text', () => {
    const body = '\u{1F6CD}\u{FE0F} [Product: Mug | $12.50] - https://x.test/a.png';
    expect(parseProductShare(body)).toEqual({
      name: 'Mug',
      price: '$12.50',
      imageUrl: 'https://x.test/a.png',
    });
    expect(parseProductShare('hello')).toBeNull();
  });
});
