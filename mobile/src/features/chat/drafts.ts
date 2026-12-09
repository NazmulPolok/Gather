import { storage } from '@/lib/storage';

const key = (groupId: number) => `draft:${groupId}`;

export function loadDraft(groupId: number): string {
  return storage.getString(key(groupId)) ?? '';
}

export function saveDraft(groupId: number, text: string): void {
  if (text.trim()) storage.setString(key(groupId), text);
  else storage.remove(key(groupId));
}
