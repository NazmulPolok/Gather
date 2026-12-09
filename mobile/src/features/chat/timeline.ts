import type { Message } from '@/api/types/chat';
import { dayKey, formatDayLabel, parseServerDate } from '@/lib/time';

export type TimelineItem =
  | { kind: 'day'; key: string; label: string }
  | {
      kind: 'message';
      key: string;
      message: Message;
      /** First bubble in a run from the same sender: shows the name and avatar. */
      startsRun: boolean;
      /** Last bubble in a run: carries the timestamp spacing. */
      endsRun: boolean;
    };

const RUN_GAP_MS = 5 * 60 * 1000;

function sameRun(a: Message, b: Message): boolean {
  if (a.isAnonymous !== b.isAnonymous) return false;
  const sameSender = a.mine
    ? b.mine
    : !b.mine && a.senderId === b.senderId && a.senderName === b.senderName;
  const gap = parseServerDate(b.createdAt).getTime() - parseServerDate(a.createdAt).getTime();
  return sameSender && gap < RUN_GAP_MS && dayKey(a.createdAt) === dayKey(b.createdAt);
}

/** Oldest first, with day separators and sender runs. Reverse it for an inverted list. */
export function buildTimeline(
  messages: readonly Message[],
  now: Date = new Date(),
): TimelineItem[] {
  const items: TimelineItem[] = [];
  messages.forEach((message, i) => {
    const prev = messages[i - 1];
    const next = messages[i + 1];
    if (!prev || dayKey(prev.createdAt) !== dayKey(message.createdAt)) {
      items.push({
        kind: 'day',
        key: `day-${dayKey(message.createdAt)}`,
        label: formatDayLabel(message.createdAt, now),
      });
    }
    items.push({
      kind: 'message',
      key: message.clientMsgId ? `m-${message.clientMsgId}` : `m-${message.id}`,
      message,
      startsRun: !prev || !sameRun(prev, message),
      endsRun: !next || !sameRun(message, next),
    });
  });
  return items;
}
