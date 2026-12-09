import type { Post } from '@/api/types/feed';

/** Flattens offset pages into one list, dropping posts that appear twice (new posts shift offsets). */
export function mergePages(pages: readonly (readonly Post[])[]): Post[] {
  const seen = new Set<number>();
  const out: Post[] = [];
  for (const page of pages) {
    for (const post of page) {
      if (seen.has(post.id)) continue;
      seen.add(post.id);
      out.push(post);
    }
  }
  return out;
}

export const hasMorePages = (lastPage: readonly Post[] | undefined, pageSize: number): boolean =>
  !!lastPage && lastPage.length >= pageSize;

/** Optimistic like toggle: flips the state and adjusts the count, never below zero. */
export function applyLike(post: Post): Post {
  const liked = !post.liked;
  return { ...post, liked, likeCount: Math.max(0, post.likeCount + (liked ? 1 : -1)) };
}

/** Replaces a post inside every page it appears in. */
export function patchPost(
  pages: readonly (readonly Post[])[],
  id: number,
  patch: (p: Post) => Post,
): Post[][] {
  return pages.map((page) => page.map((p) => (p.id === id ? patch(p) : p)));
}

export function removePost(pages: readonly (readonly Post[])[], id: number): Post[][] {
  return pages.map((page) => page.filter((p) => p.id !== id));
}

// --- Composer rules (mirror backend schemas/feed.py PostCreate) ---
export const TITLE_MAX = 300;
export const CONTENT_MAX = 10000;

export type ComposerState = {
  title: string;
  content: string;
  communityId: number | null;
  uploading: boolean;
};

export function validateComposer(s: ComposerState): { ok: true } | { ok: false; message: string } {
  if (!s.communityId) return { ok: false, message: 'Choose where to post.' };
  if (s.title.trim().length === 0) return { ok: false, message: 'Add a title.' };
  if (s.title.length > TITLE_MAX)
    return { ok: false, message: `Titles can be up to ${TITLE_MAX} characters.` };
  if (s.content.length > CONTENT_MAX)
    return { ok: false, message: `Posts can be up to ${CONTENT_MAX} characters.` };
  if (s.uploading) return { ok: false, message: 'Wait for the upload to finish.' };
  return { ok: true };
}

// --- Community slug rules (mirror CommunityCreate) ---
export const SLUG_MIN = 2;
export const SLUG_MAX = 32;

export function normalizeSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, SLUG_MAX);
}

export function slugFromName(name: string): string {
  return normalizeSlug(name.trim().toLowerCase().replace(/\s+/g, '_'));
}

export function validateSlug(slug: string): string | null {
  if (slug.length < SLUG_MIN) return `Use at least ${SLUG_MIN} characters.`;
  if (slug.length > SLUG_MAX) return `Use at most ${SLUG_MAX} characters.`;
  if (!/^[a-z0-9_]+$/.test(slug)) return 'Only lowercase letters, numbers and underscores.';
  return null;
}

export const REPORT_REASONS = [
  'Spam or misleading information',
  'Harassment or hate speech',
  'Violence or dangerous content',
  'Inappropriate or adult content',
  'Intellectual property violation',
  'Something else',
] as const;

export const AUDIENCE_LABEL = { public: 'Public', friends: 'Friends', only_me: 'Only me' } as const;
