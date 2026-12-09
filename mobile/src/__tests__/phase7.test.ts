import { mapComment, mapPost } from '@/api/feedMappers';
import type { Post } from '@/api/types/feed';
import { pickActiveVideo } from '@/features/feed/activeVideo';
import {
  applyLike,
  hasMorePages,
  mergePages,
  normalizeSlug,
  patchPost,
  removePost,
  slugFromName,
  validateComposer,
  validateSlug,
} from '@/features/feed/feedLogic';

const raw = (over: Record<string, unknown> = {}) => ({
  id: 1,
  community: {
    id: 9,
    name: 'Cats',
    slug: 'cats',
    privacy_type: 'private',
    join_rule: 'approval',
    can_post: false,
  },
  author: { user_id: 2, name: 'Bea Ray', username: 'bea', avatar_url: null },
  title: 'Hello',
  content: null,
  image_url: '',
  video_url: null,
  audience: 'friends',
  upvote_count: 3,
  has_upvoted: true,
  comment_count: 2,
  created_at: '2026-12-09T10:00:00',
  ...over,
});
const post = (over: Partial<Post> = {}): Post => ({ ...mapPost(raw()), ...over });

describe('post mapper', () => {
  it('maps fields and turns empty media strings into null', () => {
    const p = mapPost(raw());
    expect(p).toMatchObject({
      id: 1,
      imageUrl: null,
      videoUrl: null,
      audience: 'friends',
      likeCount: 3,
      liked: true,
    });
    expect(p.community).toMatchObject({ privacy: 'private', joinRule: 'approval', canPost: false });
  });
  it('falls back to public for an unknown audience and rejects broken payloads', () => {
    expect(mapPost(raw({ audience: 'weird' })).audience).toBe('public');
    expect(() => mapPost({ id: 1 })).toThrow();
  });
  it('maps comments', () => {
    expect(
      mapComment({ id: 4, post_id: 1, author: raw().author, content: 'hi', created_at: 'x' }),
    ).toMatchObject({ id: 4, postId: 1 });
  });
});

describe('optimistic like', () => {
  it('toggles on and off and updates the count', () => {
    const off = applyLike(post({ liked: false, likeCount: 0 }));
    expect(off).toMatchObject({ liked: true, likeCount: 1 });
    expect(applyLike(off)).toMatchObject({ liked: false, likeCount: 0 });
  });
  it('never goes below zero', () => {
    expect(applyLike(post({ liked: true, likeCount: 0 })).likeCount).toBe(0);
  });
});

describe('pagination merge', () => {
  it('flattens pages and drops duplicates caused by shifting offsets', () => {
    const a = post({ id: 1 });
    const b = post({ id: 2 });
    const c = post({ id: 3 });
    expect(
      mergePages([
        [a, b],
        [b, c],
      ]).map((p) => p.id),
    ).toEqual([1, 2, 3]);
    expect(mergePages([])).toEqual([]);
  });
  it('knows when another page may exist', () => {
    expect(hasMorePages(new Array(20).fill(post()), 20)).toBe(true);
    expect(hasMorePages(new Array(19).fill(post()), 20)).toBe(false);
    expect(hasMorePages(undefined, 20)).toBe(false);
  });
  it('patches and removes a post across pages', () => {
    const pages = [[post({ id: 1 })], [post({ id: 2 })]];
    expect(
      patchPost(pages, 2, (p) => ({ ...p, isSaved: true }))
        .flat()
        .map((p) => p.isSaved),
    ).toEqual([false, true]);
    expect(
      removePost(pages, 1)
        .flat()
        .map((p) => p.id),
    ).toEqual([2]);
  });
});

describe('video autoplay choice', () => {
  it('plays only the first visible post that has a video', () => {
    expect(
      pickActiveVideo([
        { id: 1, hasVideo: false },
        { id: 2, hasVideo: true },
        { id: 3, hasVideo: true },
      ]),
    ).toBe(2);
    expect(pickActiveVideo([{ id: 1, hasVideo: false }])).toBeNull();
    expect(pickActiveVideo([])).toBeNull();
  });
});

describe('composer validation', () => {
  const ok = { title: 'Hi', content: '', communityId: 1, uploading: false };
  it('accepts a valid post', () => expect(validateComposer(ok)).toEqual({ ok: true }));
  it.each([
    [{ communityId: null }, 'Choose where to post.'],
    [{ title: '   ' }, 'Add a title.'],
    [{ title: 'x'.repeat(301) }, 'Titles can be up to 300 characters.'],
    [{ content: 'x'.repeat(10001) }, 'Posts can be up to 10000 characters.'],
    [{ uploading: true }, 'Wait for the upload to finish.'],
  ])('rejects %p', (over, message) => {
    expect(validateComposer({ ...ok, ...over })).toEqual({ ok: false, message });
  });
});

describe('community slug rules', () => {
  it('normalizes typing to the backend alphabet', () => {
    expect(normalizeSlug(' Cat Lovers! ')).toBe('catlovers');
    expect(normalizeSlug('a'.repeat(40))).toHaveLength(32);
    expect(slugFromName('Cat  Lovers Club')).toBe('cat_lovers_club');
  });
  it('validates length and characters', () => {
    expect(validateSlug('a')).not.toBeNull();
    expect(validateSlug('ab')).toBeNull();
    expect(validateSlug('a'.repeat(33))).not.toBeNull();
    expect(validateSlug('Bad-Slug')).not.toBeNull();
    expect(validateSlug('good_slug_9')).toBeNull();
  });
});
