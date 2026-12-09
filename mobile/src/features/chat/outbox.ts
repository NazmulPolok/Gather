import { storage } from '@/lib/storage';

// Text messages written while offline. Stored in MMKV so they survive an app kill, and flushed in order.
// Safe to retry: the backend returns the existing message when it sees the same `client_msg_id`.
export type OutboxItem = {
  clientMsgId: string;
  groupId: number;
  body: string;
  replyToId: number | null;
  isAnonymous: boolean;
  createdAt: string;
};

const KEY = 'outbox:v1';
export const OUTBOX_MAX = 200;

export function loadOutbox(): OutboxItem[] {
  const raw = storage.getString(KEY);
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter(
          (i): i is OutboxItem =>
            !!i &&
            typeof i.clientMsgId === 'string' &&
            typeof i.groupId === 'number' &&
            typeof i.body === 'string',
        )
      : [];
  } catch {
    return [];
  }
}

function save(items: OutboxItem[]): void {
  if (items.length === 0) storage.remove(KEY);
  else storage.setString(KEY, JSON.stringify(items));
}

export function enqueue(item: OutboxItem): boolean {
  const items = loadOutbox();
  if (items.some((i) => i.clientMsgId === item.clientMsgId)) return true;
  if (items.length >= OUTBOX_MAX) return false;
  save([...items, item]);
  return true;
}

export function dequeue(clientMsgId: string): void {
  save(loadOutbox().filter((i) => i.clientMsgId !== clientMsgId));
}

export function queued(groupId?: number): OutboxItem[] {
  return loadOutbox().filter((i) => groupId === undefined || i.groupId === groupId);
}

export function clearOutbox(): void {
  storage.remove(KEY);
}

export type FlushResult = {
  sent: number;
  remaining: number;
  stoppedBy: 'none' | 'network' | 'rejected';
};

/**
 * Sends queued items strictly in order. A network failure stops the run (keeping order, retried later);
 * a permanent rejection (4xx other than 429) drops that item and continues; 429 stops the run.
 */
export async function flushOutbox(
  send: (item: OutboxItem) => Promise<void>,
  classify: (e: unknown) => 'network' | 'retry-later' | 'permanent',
  onSent?: (item: OutboxItem) => void,
  onDropped?: (item: OutboxItem, error: unknown) => void,
): Promise<FlushResult> {
  let sent = 0;
  let stoppedBy: FlushResult['stoppedBy'] = 'none';
  for (const item of loadOutbox()) {
    try {
      await send(item);
      dequeue(item.clientMsgId);
      sent += 1;
      onSent?.(item);
    } catch (e) {
      const kind = classify(e);
      if (kind === 'permanent') {
        dequeue(item.clientMsgId);
        onDropped?.(item, e);
        stoppedBy = 'rejected';
        continue;
      }
      stoppedBy = 'network';
      break;
    }
  }
  return { sent, remaining: loadOutbox().length, stoppedBy };
}
