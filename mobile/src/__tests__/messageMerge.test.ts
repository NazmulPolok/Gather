import {
  addOlderPage,
  applyMessageEvent,
  confirmSent,
  createPendingMessage,
  markByClientId,
  mergeLatestPage,
  mergeMessages,
  removeMessage,
  summarizeReactions,
  toggleReaction,
} from '@/features/chat/messageMerge';

import { msg } from './chatFixtures';

const me = { id: 1, name: 'Me Myself', username: 'me', avatarUrl: null };

describe('mergeMessages', () => {
  it('merges by id, sorts, and never duplicates', () => {
    const out = mergeMessages([msg({ id: 3 }), msg({ id: 1 })], [msg({ id: 2 }), msg({ id: 3 })]);
    expect(out.map((m) => m.id)).toEqual([1, 2, 3]);
  });

  it('keeps pending messages at the bottom', () => {
    const pending = createPendingMessage({
      groupId: 1,
      clientMsgId: 'c1',
      body: 'hi',
      replyTo: null,
      isAnonymous: false,
      sender: me,
    });
    const out = mergeMessages([pending], [msg({ id: 5 })]);
    expect(out.map((m) => m.id)).toEqual([5, pending.id]);
  });

  it('server copy with the same clientMsgId replaces the pending one', () => {
    const pending = createPendingMessage({
      groupId: 1,
      clientMsgId: 'c1',
      body: 'hi',
      replyTo: null,
      isAnonymous: false,
      sender: me,
    });
    const out = mergeMessages([pending], [msg({ id: 9, clientMsgId: 'c1', body: 'hi' })]);
    expect(out).toHaveLength(1);
    expect(out[0]?.id).toBe(9);
    expect(out[0]?.mine).toBe(true);
  });

  it('status only moves forward', () => {
    const seen = msg({ id: 1, mine: true, status: 'seen' });
    const out = mergeMessages([seen], [msg({ id: 1, mine: true, status: 'sent' })]);
    expect(out[0]?.status).toBe('seen');
  });

  it('ownership is sticky for anonymous messages', () => {
    const own = msg({ id: 1, mine: true, isAnonymous: true });
    const out = mergeMessages([own], [msg({ id: 1, mine: false, isAnonymous: true })]);
    expect(out[0]?.mine).toBe(true);
  });
});

describe('regression: stale empty list', () => {
  it('empty cache, first message sent, poll returns a stale empty list: message remains', () => {
    const pending = createPendingMessage({
      groupId: 1,
      clientMsgId: 'first',
      body: 'hello',
      replyTo: null,
      isAnonymous: false,
      sender: me,
    });
    let list = mergeLatestPage([], []);
    list = [...list, pending];
    list = confirmSent(
      list,
      'first',
      msg({ id: 1, clientMsgId: 'first', mine: true, body: 'hello' }),
    );
    list = mergeLatestPage(list, []); // stale poll
    expect(list.map((m) => m.body)).toEqual(['hello']);
  });

  it('a stale page does not drop messages newer than the page', () => {
    const list = mergeLatestPage(
      [msg({ id: 1 }), msg({ id: 2 }), msg({ id: 3 })],
      [msg({ id: 1 }), msg({ id: 2 })],
    );
    expect(list.map((m) => m.id)).toEqual([1, 2, 3]);
  });

  it('removes messages inside the page range that the server no longer has', () => {
    const list = mergeLatestPage(
      [msg({ id: 1 }), msg({ id: 2 }), msg({ id: 3 })],
      [msg({ id: 1 }), msg({ id: 3 })],
    );
    expect(list.map((m) => m.id)).toEqual([1, 3]);
  });

  it('addOlderPage prepends without touching newer messages', () => {
    const list = addOlderPage([msg({ id: 10 })], [msg({ id: 8 }), msg({ id: 9 })]);
    expect(list.map((m) => m.id)).toEqual([8, 9, 10]);
  });
});

describe('optimistic send', () => {
  const pending = createPendingMessage({
    groupId: 1,
    clientMsgId: 'c9',
    body: 'x',
    replyTo: null,
    isAnonymous: false,
    sender: me,
  });

  it('starts sending with a negative id, then fails and can be retried', () => {
    expect(pending.id).toBeLessThan(0);
    expect(pending.status).toBe('sending');
    const failed = markByClientId([pending], 'c9', 'failed');
    expect(failed[0]?.status).toBe('failed');
    expect(markByClientId(failed, 'c9', 'sending')[0]?.status).toBe('sending');
  });

  it('confirmation resolves the pending message to sent', () => {
    const out = confirmSent([pending], 'c9', msg({ id: 4, clientMsgId: 'c9', body: 'x' }));
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ id: 4, mine: true, status: 'sent' });
  });

  it('rollback removes the optimistic message', () => {
    expect(removeMessage([pending], pending.id)).toEqual([]);
  });

  it('anonymous sends hide the sender but stay owned', () => {
    const anon = createPendingMessage({
      groupId: 1,
      clientMsgId: 'a1',
      body: 'x',
      replyTo: null,
      isAnonymous: true,
      sender: me,
    });
    expect(anon.senderName).toBe('Anonymous');
    expect(anon.mine).toBe(true);
  });

  it('temporary ids are unique', () => {
    const other = createPendingMessage({
      groupId: 1,
      clientMsgId: 'c10',
      body: 'y',
      replyTo: null,
      isAnonymous: false,
      sender: me,
    });
    expect(other.id).not.toBe(pending.id);
  });
});

describe('applyMessageEvent', () => {
  const ctx = { selfId: 1, direct: true };
  const mine = msg({ id: 1, mine: true, senderId: 1, status: 'sent' });

  it('new_message adds once even if delivered twice', () => {
    const e = { type: 'new_message', message: msg({ id: 2 }) } as const;
    expect(applyMessageEvent(applyMessageEvent([mine], e, ctx), e, ctx)).toHaveLength(2);
  });

  it('ack moves status forward only for own messages', () => {
    const out = applyMessageEvent(
      [mine, msg({ id: 2 })],
      { type: 'message_ack', messageId: 1, status: 'delivered' },
      ctx,
    );
    expect(out[0]?.status).toBe('delivered');
    const other = applyMessageEvent(
      [msg({ id: 2 })],
      { type: 'message_ack', messageId: 2, status: 'seen' },
      ctx,
    );
    expect(other[0]?.status).toBe('sent');
  });

  it('read by the other person marks direct messages seen but groups only delivered', () => {
    const e = { type: 'messages_read', byUserId: 2 } as const;
    expect(applyMessageEvent([mine], e, ctx)[0]?.status).toBe('seen');
    expect(applyMessageEvent([mine], e, { selfId: 1, direct: false })[0]?.status).toBe('delivered');
  });

  it('own read event changes nothing', () => {
    expect(applyMessageEvent([mine], { type: 'messages_read', byUserId: 1 }, ctx)[0]?.status).toBe(
      'sent',
    );
  });

  it('reaction, edit, delete, pin events update the list', () => {
    let list = [msg({ id: 5 }), msg({ id: 6 })];
    list = applyMessageEvent(
      list,
      { type: 'message_reaction', messageId: 5, reactions: { '2': '👍' } },
      ctx,
    );
    expect(list[0]?.reactions).toEqual({ '2': '👍' });
    list = applyMessageEvent(
      list,
      { type: 'edit_message', messageId: 5, body: 'new', editedAt: null },
      ctx,
    );
    expect(list[0]).toMatchObject({ body: 'new', isEdited: true });
    list = applyMessageEvent(list, { type: 'message_pinned', messageId: 6 }, ctx);
    expect(list.map((m) => m.isPinned)).toEqual([false, true]);
    list = applyMessageEvent(list, { type: 'delete_message', messageId: 5 }, ctx);
    expect(list.map((m) => m.id)).toEqual([6]);
  });
});

describe('reactions', () => {
  it('toggles on, switches, and off', () => {
    let r = toggleReaction({}, 1, '👍');
    expect(r).toEqual({ '1': '👍' });
    r = toggleReaction(r, 1, '❤️');
    expect(r).toEqual({ '1': '❤️' });
    expect(toggleReaction(r, 1, '❤️')).toEqual({});
  });

  it('summarizes by count', () => {
    expect(summarizeReactions({ '1': 'a', '2': 'b', '3': 'b' })).toEqual([
      { emoji: 'b', count: 2 },
      { emoji: 'a', count: 1 },
    ]);
  });
});
