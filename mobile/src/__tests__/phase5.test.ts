import {
  canApprove,
  canChangeChatSettings,
  canChangeRole,
  canEditGroup,
  canRemoveMember,
  isAdmin,
  roleLabel,
  type Member,
} from '@/features/chat/adminRules';
import { forwardSummary, parseForwardResult } from '@/features/chat/forward';
import {
  OUTBOX_MAX,
  clearOutbox,
  dequeue,
  enqueue,
  flushOutbox,
  loadOutbox,
  queued,
  type OutboxItem,
} from '@/features/chat/outbox';
import { classifyFlushError } from '@/features/chat/useOutboxFlush';
import {
  MAX_ATTACHMENT_BYTES,
  MAX_IMAGE_BYTES,
  extensionOf,
  formatBytes,
  validateAttachment,
} from '@/features/chat/uploadRules';
import { ApiError } from '@/api/errors';
import type { GroupType } from '@/api/types/chat';

const MB = 1024 * 1024;

describe('upload validation', () => {
  it('accepts allowed types and returns their kind', () => {
    expect(validateAttachment({ uri: 'x', name: 'a.JPG', size: MB })).toEqual({
      ok: true,
      kind: 'image',
    });
    expect(validateAttachment({ uri: 'x', name: 'a.mov', size: MB })).toEqual({
      ok: true,
      kind: 'video',
    });
    expect(validateAttachment({ uri: 'x', name: 'a.m4a', size: MB })).toEqual({
      ok: true,
      kind: 'voice',
    });
    expect(validateAttachment({ uri: 'x', name: 'a.pdf', size: MB })).toEqual({
      ok: true,
      kind: 'document',
    });
  });

  it.each(['a.html', 'a.svg', 'a.js', 'a.xml', 'a.exe', 'noextension'])(
    'rejects %s before upload',
    (name) => {
      const r = validateAttachment({ uri: 'x', name, size: 10 });
      expect(r.ok).toBe(false);
    },
  );

  it('enforces 15 MB for images and 25 MB for other files', () => {
    expect(validateAttachment({ uri: 'x', name: 'a.png', size: MAX_IMAGE_BYTES }).ok).toBe(true);
    const bigImage = validateAttachment({ uri: 'x', name: 'a.png', size: MAX_IMAGE_BYTES + 1 });
    expect(bigImage.ok).toBe(false);
    expect(validateAttachment({ uri: 'x', name: 'a.pdf', size: MAX_ATTACHMENT_BYTES }).ok).toBe(
      true,
    );
    const bigFile = validateAttachment({ uri: 'x', name: 'a.pdf', size: 30 * MB });
    expect(bigFile).toEqual({ ok: false, message: 'That file is 30 MB. The limit is 25 MB.' });
  });

  it('rejects empty files and tolerates unknown sizes', () => {
    expect(validateAttachment({ uri: 'x', name: 'a.pdf', size: 0 }).ok).toBe(false);
    expect(validateAttachment({ uri: 'x', name: 'a.pdf', size: null }).ok).toBe(true);
  });

  it('helpers', () => {
    expect(extensionOf('Photo.Final.PNG')).toBe('.png');
    expect(formatBytes(2 * MB)).toBe('2.0 MB');
  });
});

describe('outbox', () => {
  const item = (n: number, groupId = 1): OutboxItem => ({
    clientMsgId: `c${n}`,
    groupId,
    body: `m${n}`,
    replyToId: null,
    isAnonymous: false,
    createdAt: '2026-12-09T10:00:00Z',
  });
  beforeEach(() => clearOutbox());

  it('persists in order and ignores duplicates (idempotent enqueue)', () => {
    enqueue(item(1));
    enqueue(item(2));
    enqueue(item(1));
    expect(loadOutbox().map((i) => i.clientMsgId)).toEqual(['c1', 'c2']);
    expect(queued(2)).toEqual([]);
  });

  it('refuses to grow past the cap', () => {
    for (let i = 0; i < OUTBOX_MAX; i += 1) enqueue(item(i));
    expect(enqueue(item(9999))).toBe(false);
  });

  it('flushes strictly in order, exactly once', async () => {
    enqueue(item(1));
    enqueue(item(2));
    enqueue(item(3));
    const sent: string[] = [];
    const result = await flushOutbox(
      async (i) => void sent.push(i.clientMsgId),
      classifyFlushError,
    );
    expect(sent).toEqual(['c1', 'c2', 'c3']);
    expect(result).toEqual({ sent: 3, remaining: 0, stoppedBy: 'none' });
    const again = await flushOutbox(async (i) => void sent.push(i.clientMsgId), classifyFlushError);
    expect(sent).toHaveLength(3);
    expect(again.sent).toBe(0);
  });

  it('stops at the first network failure and keeps the rest in order', async () => {
    enqueue(item(1));
    enqueue(item(2));
    enqueue(item(3));
    const net = new ApiError({ status: 0, code: 'network', message: 'x' });
    const sent: string[] = [];
    const result = await flushOutbox(async (i) => {
      if (i.clientMsgId === 'c2') throw net;
      sent.push(i.clientMsgId);
    }, classifyFlushError);
    expect(sent).toEqual(['c1']);
    expect(result).toMatchObject({ sent: 1, remaining: 2, stoppedBy: 'network' });
    expect(loadOutbox().map((i) => i.clientMsgId)).toEqual(['c2', 'c3']);
  });

  it('drops a permanently rejected item and continues; 429 stops the run', async () => {
    enqueue(item(1));
    enqueue(item(2));
    const rejected = new ApiError({ status: 403, code: 'http', message: 'blocked' });
    const dropped: string[] = [];
    const sent: string[] = [];
    await flushOutbox(
      async (i) => {
        if (i.clientMsgId === 'c1') throw rejected;
        sent.push(i.clientMsgId);
      },
      classifyFlushError,
      undefined,
      (i) => dropped.push(i.clientMsgId),
    );
    expect(dropped).toEqual(['c1']);
    expect(sent).toEqual(['c2']);

    enqueue(item(5));
    const limited = new ApiError({ status: 429, code: 'http', message: 'slow' });
    const r = await flushOutbox(async () => {
      throw limited;
    }, classifyFlushError);
    expect(r.remaining).toBe(1);
  });

  it('manual cancel removes one item', () => {
    enqueue(item(1));
    enqueue(item(2));
    dequeue('c1');
    expect(loadOutbox().map((i) => i.clientMsgId)).toEqual(['c2']);
  });

  it('survives corrupt storage', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('@/lib/storage').storage.setString('outbox:v1', '{not json');
    expect(loadOutbox()).toEqual([]);
  });
});

describe('admin permission matrix', () => {
  const m = (
    userId: number,
    role: Member['role'],
    status: Member['status'] = 'active',
  ): Member => ({
    userId,
    firstName: 'U',
    lastName: `${userId}`,
    username: `u${userId}`,
    avatarUrl: null,
    role,
    status,
    nickname: null,
    isOnline: false,
  });
  const members = [
    m(1, 'admin'),
    m(2, 'admin'),
    m(3, 'member'),
    m(4, 'moderator'),
    m(5, 'member', 'pending'),
  ];
  const group: { ownerId: number; groupType: GroupType } = { ownerId: 1, groupType: 'group' };
  const as = (selfId: number, g: typeof group = group) => ({ group: g, selfId, members });

  it('owner can remove admins and members but not themselves', () => {
    expect(canRemoveMember(as(1), members[1]!).allowed).toBe(true);
    expect(canRemoveMember(as(1), members[2]!).allowed).toBe(true);
    expect(canRemoveMember(as(1), members[0]!).allowed).toBe(false);
  });
  it('a non-owner admin cannot remove the owner or another admin, but can remove members', () => {
    const r = canRemoveMember(as(2), members[0]!);
    expect(r).toEqual({ allowed: false, reason: 'The group owner cannot be removed.' });
    expect(canRemoveMember(as(1 + 1), { ...members[1]!, userId: 9 }).allowed).toBe(false);
    expect(canRemoveMember(as(2), members[2]!).allowed).toBe(true);
  });
  it('a pending admin-role row can be declined by a non-owner admin', () => {
    expect(canRemoveMember(as(2), members[4]!).allowed).toBe(true);
  });
  it('regular members and moderators cannot remove anyone; moderators can approve', () => {
    expect(canRemoveMember(as(3), members[2]!).allowed).toBe(false);
    expect(canRemoveMember(as(4), members[2]!).allowed).toBe(false);
    expect(canApprove(as(4))).toBe(true);
    expect(canApprove(as(3))).toBe(false);
  });
  it('direct chats: nobody is removable; both people change pins and the timer', () => {
    const direct: typeof group = { ownerId: 1, groupType: 'direct' };
    expect(canRemoveMember(as(1, direct), members[2]!).allowed).toBe(false);
    expect(canChangeChatSettings(as(3, direct))).toBe(true);
    expect(canEditGroup(as(1, direct))).toBe(false);
  });
  it('groups: pins and timer are admin-only', () => {
    expect(canChangeChatSettings(as(2))).toBe(true);
    expect(canChangeChatSettings(as(3))).toBe(false);
    expect(canEditGroup(as(3))).toBe(false);
  });
  it('roles', () => {
    expect(isAdmin(as(1))).toBe(true);
    expect(canChangeRole(as(1), members[0]!)).toBe(false);
    expect(canChangeRole(as(2), members[2]!)).toBe(true);
    expect(roleLabel(as(1), members[0]!)).toBe('Owner');
    expect(roleLabel(as(1), members[1]!)).toBe('Admin');
    expect(roleLabel(as(1), members[2]!)).toBeNull();
  });
});

describe('forward results', () => {
  it('parses the backend response', () => {
    expect(
      parseForwardResult({ status: 'forwarded', forwarded_count: 2, skipped_group_ids: [7] }),
    ).toEqual({
      forwardedCount: 2,
      skippedGroupIds: [7],
    });
    expect(parseForwardResult(null)).toEqual({ forwardedCount: 0, skippedGroupIds: [] });
  });
  it('reports skipped chats honestly', () => {
    expect(forwardSummary({ forwardedCount: 2, skippedGroupIds: [] }, 2)).toBe(
      'Forwarded to 2 chats.',
    );
    expect(forwardSummary({ forwardedCount: 1, skippedGroupIds: [7] }, 2)).toBe(
      'Forwarded to 1 chat. 1 chat could not receive it.',
    );
    expect(forwardSummary({ forwardedCount: 0, skippedGroupIds: [7] }, 1)).toMatch(
      /could not be forwarded/,
    );
  });
});
