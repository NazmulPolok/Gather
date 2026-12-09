import type { Audience } from '@/api/types/feed';
import { storage } from '@/lib/storage';

export type PostDraft = {
  title: string;
  content: string;
  audience: Audience;
  communityId: number | null;
};

const KEY = 'post-draft';

export function loadPostDraft(): PostDraft | null {
  const raw = storage.getString(KEY);
  if (!raw) return null;
  try {
    const d = JSON.parse(raw) as Partial<PostDraft>;
    if (typeof d.title !== 'string' || typeof d.content !== 'string') return null;
    const audience = d.audience === 'friends' || d.audience === 'only_me' ? d.audience : 'public';
    return {
      title: d.title,
      content: d.content,
      audience,
      communityId: typeof d.communityId === 'number' ? d.communityId : null,
    };
  } catch {
    return null;
  }
}

export function savePostDraft(d: PostDraft): void {
  if (d.title.trim() || d.content.trim()) storage.setString(KEY, JSON.stringify(d));
  else storage.remove(KEY);
}

export const clearPostDraft = (): void => storage.remove(KEY);
