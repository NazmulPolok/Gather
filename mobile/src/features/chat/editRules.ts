import type { Message } from '@/api/types/chat';
import { parseServerDate } from '@/lib/time';

import { parseProductShare } from './productMarker';

/** Must match `EDIT_WINDOW_MINUTES` in `backend/app/routers/messages.py`. */
export const EDIT_WINDOW_MINUTES = 15;
export const EDIT_BODY_MAX = 20_000;

/** Own, saved, plain-text messages inside the window. The server enforces the same rules. */
export function canEditMessage(m: Message, now: Date = new Date()): boolean {
  if (!m.mine || m.id <= 0 || m.queued || m.messageType !== 'text' || !m.body) return false;
  if (parseProductShare(m.body)) return false;
  const ageMs = now.getTime() - parseServerDate(m.createdAt).getTime();
  return ageMs <= EDIT_WINDOW_MINUTES * 60_000;
}

/** Why the Save button is disabled, or null when the edit can be sent. */
export function validateEdit(original: string, next: string): string | null {
  const text = next.trim();
  if (!text) return 'A message cannot be empty.';
  if (text.length > EDIT_BODY_MAX) return 'That message is too long.';
  if (text === original.trim()) return 'Change the text to save.';
  return null;
}
