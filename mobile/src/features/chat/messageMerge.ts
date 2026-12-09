// Pure message-list logic. The server list is merged into local state by id (never replaced), so a
// stale response can never drop a message the user just sent or received.
import type { DeliveryStatus, Message } from '@/api/types/chat';

const STATUS_RANK: Record<DeliveryStatus, number> = {
  sending: 0,
  failed: 0,
  sent: 1,
  delivered: 2,
  seen: 3,
};

export function isPending(m: Message): boolean {
  return m.id < 0;
}

/** Server messages by id, then pending ones (oldest first) at the bottom. */
export function sortMessages(list: readonly Message[]): Message[] {
  const server = list.filter((m) => !isPending(m)).sort((a, b) => a.id - b.id);
  const pending = list
    .filter(isPending)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || b.id - a.id);
  return [...server, ...pending];
}

function furtherStatus(a: DeliveryStatus, b: DeliveryStatus): DeliveryStatus {
  return STATUS_RANK[b] > STATUS_RANK[a] ? b : a;
}

/** Combines what we already had for the same message with a fresh copy from the server. */
function reconcile(previous: Message | undefined, incoming: Message): Message {
  if (!previous) return incoming;
  return {
    ...incoming,
    // Ownership is sticky: an anonymous message we sent comes back from the socket without our id.
    mine: previous.mine || incoming.mine,
    // Status only moves forward; a late "sent" must not undo "seen".
    status:
      previous.mine || incoming.mine
        ? furtherStatus(previous.status, incoming.status)
        : incoming.status,
  };
}

/**
 * Adds or updates messages by id. A server copy of a pending message (same `clientMsgId`) replaces the
 * pending one, which is how an optimistic send is confirmed.
 */
export function mergeMessages(
  existing: readonly Message[],
  incoming: readonly Message[],
): Message[] {
  const byId = new Map<number, Message>();
  for (const m of existing) byId.set(m.id, m);

  for (const next of incoming) {
    let previous = byId.get(next.id);
    if (next.clientMsgId && !previous) {
      const pending = [...byId.values()].find(
        (m) => isPending(m) && m.clientMsgId === next.clientMsgId,
      );
      if (pending) {
        byId.delete(pending.id);
        previous = { ...pending, mine: true };
      }
    }
    byId.set(next.id, reconcile(previous, next));
  }
  return sortMessages([...byId.values()]);
}

/**
 * Merges a freshly fetched latest page. Besides adding and updating, it removes messages that sit inside
 * the page's id range but are missing from it (deleted or expired elsewhere). It never removes anything
 * when the page is empty or for messages newer than the page, so a stale response cannot drop a message.
 */
export function mergeLatestPage(existing: readonly Message[], page: readonly Message[]): Message[] {
  const first = page[0];
  const last = page[page.length - 1];
  if (!first || !last) return sortMessages(existing);
  const ids = new Set(page.map((m) => m.id));
  const kept = existing.filter(
    (m) => isPending(m) || ids.has(m.id) || m.id < first.id || m.id > last.id,
  );
  return mergeMessages(kept, page);
}

export function addOlderPage(existing: readonly Message[], page: readonly Message[]): Message[] {
  return mergeMessages(existing, page);
}

export function removeMessage(list: readonly Message[], id: number): Message[] {
  return list.filter((m) => m.id !== id);
}

export function updateMessage(
  list: readonly Message[],
  id: number,
  patch: Partial<Message>,
): Message[] {
  return list.map((m) => (m.id === id ? { ...m, ...patch } : m));
}

let tempCounter = 0;

/** Temporary negative ids stay unique for the life of the process. */
export function nextTempId(): number {
  tempCounter += 1;
  return -tempCounter;
}

export function createPendingMessage(input: {
  groupId: number;
  clientMsgId: string;
  body: string;
  replyTo: Message | null;
  isAnonymous: boolean;
  sender: { id: number; name: string; username: string; avatarUrl: string | null };
  now?: Date;
}): Message {
  const { sender, replyTo } = input;
  return {
    id: nextTempId(),
    groupId: input.groupId,
    senderId: sender.id,
    senderName: input.isAnonymous ? 'Anonymous' : sender.name,
    senderUsername: input.isAnonymous ? 'anonymous' : sender.username,
    senderAvatarUrl: input.isAnonymous ? null : sender.avatarUrl,
    clientMsgId: input.clientMsgId,
    replyToId: replyTo?.id ?? null,
    replyTo: replyTo
      ? {
          id: replyTo.id,
          senderName: replyTo.senderName,
          senderUsername: replyTo.senderUsername,
          body: replyTo.body,
          messageType: replyTo.messageType,
          imageUrl: replyTo.imageUrl,
        }
      : null,
    messageType: 'text',
    body: input.body,
    imageUrl: null,
    fileUrl: null,
    fileName: null,
    fileSize: null,
    voiceDuration: null,
    isAnonymous: input.isAnonymous,
    isEdited: false,
    isPinned: false,
    isForwarded: false,
    isE2ee: false,
    reactions: {},
    createdAt: (input.now ?? new Date()).toISOString(),
    status: 'sending',
    mine: true,
  };
}

export function markByClientId(
  list: readonly Message[],
  clientMsgId: string,
  status: DeliveryStatus,
): Message[] {
  return list.map((m) => (m.clientMsgId === clientMsgId && isPending(m) ? { ...m, status } : m));
}

/** Replaces a pending message with the server's copy (the reply to our own POST). */
export function confirmSent(
  list: readonly Message[],
  clientMsgId: string,
  saved: Message,
): Message[] {
  return mergeMessages(list, [
    { ...saved, clientMsgId: saved.clientMsgId ?? clientMsgId, mine: true },
  ]);
}

type MessageEvent =
  | { type: 'new_message'; message: Message }
  | { type: 'message_ack'; messageId: number; status: DeliveryStatus }
  | { type: 'messages_delivered' }
  | { type: 'messages_read'; byUserId: number }
  | { type: 'message_reaction'; messageId: number; reactions: Record<string, string> }
  | { type: 'delete_message'; messageId: number }
  | { type: 'edit_message'; messageId: number; body: string | null; editedAt: string | null }
  | { type: 'message_pinned'; messageId: number }
  | { type: 'message_unpinned'; messageId: number };

export type { MessageEvent };

/**
 * Applies a live event to the list. `selfId` is the signed-in user; `direct` limits "seen" to
 * one-to-one chats, because in groups a read by one person does not mean everyone saw it.
 */
export function applyMessageEvent(
  list: readonly Message[],
  event: MessageEvent,
  ctx: { selfId: number; direct: boolean },
): Message[] {
  switch (event.type) {
    case 'new_message':
      return mergeMessages(list, [event.message]);
    case 'message_ack': {
      const status = event.status === 'seen' || event.status === 'delivered' ? event.status : null;
      if (!status) return [...list];
      return list.map((m) =>
        m.id === event.messageId && m.mine ? { ...m, status: furtherStatus(m.status, status) } : m,
      );
    }
    case 'messages_delivered':
      return list.map((m) => (m.mine && m.status === 'sent' ? { ...m, status: 'delivered' } : m));
    case 'messages_read':
      if (event.byUserId === ctx.selfId) return [...list];
      return list.map((m) => {
        if (!m.mine || isPending(m)) return m;
        return { ...m, status: furtherStatus(m.status, ctx.direct ? 'seen' : 'delivered') };
      });
    case 'message_reaction':
      return updateMessage(list, event.messageId, { reactions: event.reactions });
    case 'delete_message':
      return removeMessage(list, event.messageId);
    case 'edit_message':
      return updateMessage(list, event.messageId, { body: event.body, isEdited: true });
    case 'message_pinned':
      return list.map((m) => ({ ...m, isPinned: m.id === event.messageId }));
    case 'message_unpinned':
      return updateMessage(list, event.messageId, { isPinned: false });
  }
}

/** Same toggle rule as the server: tapping your current emoji removes it, another emoji replaces it. */
export function toggleReaction(
  reactions: Readonly<Record<string, string>>,
  userId: number,
  emoji: string,
) {
  const next = { ...reactions };
  const key = String(userId);
  if (next[key] === emoji) delete next[key];
  else next[key] = emoji;
  return next;
}

/** Emoji with their counts, most used first (ties keep first-seen order). */
export function summarizeReactions(
  reactions: Readonly<Record<string, string>>,
): { emoji: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const emoji of Object.values(reactions)) counts.set(emoji, (counts.get(emoji) ?? 0) + 1);
  return [...counts.entries()]
    .map(([emoji, count]) => ({ emoji, count }))
    .sort((a, b) => b.count - a.count);
}
