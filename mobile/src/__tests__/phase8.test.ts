import { mapPost } from '@/api/feedMappers';
import type { Community, Post } from '@/api/types/feed';
import type { WatchHistoryItem, WatchPlaylist } from '@/api/types/watch';
import { mapAnalytics, mapHistory, mapPlaylists, mapSubscriptions } from '@/api/watchMappers';
import {
  canDeleteVideo,
  canEditVideo,
  canManageChannel,
  canSeeHandle,
  canUploadVideo,
  deleteImpact,
  filterVideos,
  formatCount,
  formatDuration,
  formatViews,
  HANDLE_CHECK_DELAY_MS,
  HISTORY_SAVE_INTERVAL_MS,
  historyOrder,
  isInPlaylist,
  markViewed,
  MAX_VIDEO_BYTES,
  nextInQueue,
  normalizeHandle,
  onlyVideos,
  parseQueue,
  planHandleCheck,
  progressPercent,
  RECOMMENDED_VIDEO_BYTES,
  resetViewedForTests,
  resumePosition,
  shouldSaveProgress,
  suggestHandle,
  toggleId,
  togglePlaylistMembership,
  uploadTargets,
  validateChannelName,
  validatePlaylistName,
  validateVideoFile,
  validateVideoForm,
  type SaveClock,
} from '@/features/watch/watchLogic';
import { debounce } from '@/lib/debounce';

const community = (over: Record<string, unknown> = {}) => ({
  id: 9,
  name: 'Cats',
  slug: 'cats',
  category: 'Gaming',
  privacy_type: 'public',
  join_rule: 'open',
  member_count: 12,
  is_admin: false,
  can_upload_video: false,
  ...over,
});

const rawPost = (over: Record<string, unknown> = {}) => ({
  id: 1,
  community: community(),
  author: { user_id: 2, name: 'Bea Ray', username: 'bea', avatar_url: null },
  title: 'Cat tricks',
  content: 'Funny clips',
  video_url: '/uploads/posts/a.mp4',
  source: 'watch',
  upvote_count: 3,
  has_upvoted: false,
  comment_count: 2,
  views_count: 1500,
  created_at: '2026-12-09T10:00:00',
  ...over,
});
const video = (over: Record<string, unknown> = {}): Post => mapPost(rawPost(over));

describe('watch history throttling', () => {
  const clock = (at: number | null, pos: number | null): SaveClock => ({
    lastSavedAtMs: at,
    lastSavedPosition: pos,
  });

  it('saves the first time it has a position, never at zero', () => {
    expect(shouldSaveProgress(clock(null, null), 1000, 5)).toBe(true);
    expect(shouldSaveProgress(clock(null, null), 1000, 0)).toBe(false);
  });

  it('does not save again inside the interval, even when the position moves', () => {
    const c = clock(100_000, 10);
    expect(shouldSaveProgress(c, 100_000 + HISTORY_SAVE_INTERVAL_MS - 1, 25)).toBe(false);
  });

  it('saves once the interval has passed and the position moved', () => {
    const c = clock(100_000, 10);
    expect(shouldSaveProgress(c, 100_000 + HISTORY_SAVE_INTERVAL_MS, 25)).toBe(true);
  });

  it('skips a periodic save when the video is paused in place', () => {
    const c = clock(100_000, 10);
    expect(shouldSaveProgress(c, 100_000 + HISTORY_SAVE_INTERVAL_MS * 2, 10.5)).toBe(false);
  });

  it('forces a save on pause or background inside the interval, but not when nothing moved', () => {
    const c = clock(100_000, 10);
    expect(shouldSaveProgress(c, 100_500, 14, true)).toBe(true);
    expect(shouldSaveProgress(c, 100_500, 10.2, true)).toBe(false);
  });

  it('computes percent safely', () => {
    expect(progressPercent(30, 120)).toBe(25);
    expect(progressPercent(500, 120)).toBe(100);
    expect(progressPercent(10, 0)).toBe(0);
    expect(progressPercent(Number.NaN, 100)).toBe(0);
    expect(progressPercent(-5, 100)).toBe(0);
  });
});

describe('resume position', () => {
  const item = (progress: number, seconds: number): WatchHistoryItem => ({
    postId: 1,
    progress,
    lastPositionSeconds: seconds,
    watchedAt: '2026-12-09T10:00:00Z',
  });

  it('resumes where the viewer stopped', () => {
    expect(resumePosition(item(40, 95))).toBe(95);
  });
  it('restarts a video that was watched to the end', () => {
    expect(resumePosition(item(97, 580))).toBe(0);
  });
  it('starts at zero with no history', () => {
    expect(resumePosition(undefined)).toBe(0);
  });
});

describe('views counted once per session', () => {
  it('returns true the first time and false afterwards', () => {
    resetViewedForTests();
    expect(markViewed(5)).toBe(true);
    expect(markViewed(5)).toBe(false);
    expect(markViewed(6)).toBe(true);
  });
});

describe('handle availability', () => {
  it('normalizes pasted handles', () => {
    expect(normalizeHandle('  @@My_Channel ')).toBe('my_channel');
  });

  it('plans: nothing for empty, a message for bad format, a server check for valid', () => {
    expect(planHandleCheck('   ')).toEqual({ kind: 'empty' });
    expect(planHandleCheck('@')).toEqual({ kind: 'empty' });
    expect(planHandleCheck('a')).toMatchObject({ kind: 'invalid' });
    expect(planHandleCheck('no spaces')).toMatchObject({ kind: 'invalid' });
    expect(planHandleCheck('emoji😀')).toMatchObject({ kind: 'invalid' });
    expect(planHandleCheck('x'.repeat(33))).toMatchObject({ kind: 'invalid' });
    expect(planHandleCheck('@Cats_1')).toEqual({ kind: 'check', handle: 'cats_1' });
  });

  it('suggests a handle from a channel name', () => {
    expect(suggestHandle('Cat Tricks & More!')).toBe('cat_tricks__more');
    expect(suggestHandle('x'.repeat(60))).toHaveLength(32);
  });

  describe('debounce', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    it('asks the server once, after typing pauses', () => {
      const ask = jest.fn();
      const d = debounce(ask, HANDLE_CHECK_DELAY_MS);
      d('c');
      d('ca');
      jest.advanceTimersByTime(HANDLE_CHECK_DELAY_MS - 1);
      d('cat');
      jest.advanceTimersByTime(HANDLE_CHECK_DELAY_MS - 1);
      expect(ask).not.toHaveBeenCalled();
      jest.advanceTimersByTime(1);
      expect(ask).toHaveBeenCalledTimes(1);
      expect(ask).toHaveBeenCalledWith('cat');
    });

    it('does nothing after cancel', () => {
      const ask = jest.fn();
      const d = debounce(ask, 100);
      d('x');
      d.cancel();
      jest.advanceTimersByTime(500);
      expect(ask).not.toHaveBeenCalled();
    });
  });
});

describe('ownership gating', () => {
  const asAdmin = video({ community: community({ is_admin: true, can_upload_video: true }) });
  const asViewer = video();

  it('shows channel management only to admins', () => {
    expect(canManageChannel(asAdmin.community)).toBe(true);
    expect(canManageChannel(asViewer.community)).toBe(false);
  });

  it('shows the @handle only to creators and admins', () => {
    expect(canSeeHandle(asAdmin.community)).toBe(true);
    expect(canSeeHandle(asViewer.community)).toBe(false);
  });

  it('allows upload only where the server says so', () => {
    expect(canUploadVideo(asAdmin.community)).toBe(true);
    expect(canUploadVideo(asViewer.community)).toBe(false);
  });

  it('lets only the author edit a video', () => {
    expect(canEditVideo(asViewer, 2)).toBe(true);
    expect(canEditVideo(asViewer, 3)).toBe(false);
    expect(canEditVideo(asViewer, undefined)).toBe(false);
  });

  it('lets the author or a channel admin delete a video', () => {
    expect(canDeleteVideo(asViewer, 2)).toBe(true);
    expect(canDeleteVideo(asViewer, 3)).toBe(false);
    expect(canDeleteVideo(asAdmin, 3)).toBe(true);
  });

  it('lists only channels the user can upload to', () => {
    const list: Community[] = [asAdmin.community, asViewer.community];
    expect(uploadTargets(list).map((c) => c.id)).toEqual([asAdmin.community.id]);
  });
});

describe('playlists and queues', () => {
  const lists: WatchPlaylist[] = [
    { id: 1, name: 'A', postIds: [10, 11], createdAt: '2026-12-01T00:00:00Z' },
    { id: 2, name: 'B', postIds: [], createdAt: '2026-12-02T00:00:00Z' },
  ];

  it('toggles one video in one playlist without touching the others', () => {
    const added = togglePlaylistMembership(lists, 2, 10);
    expect(added[1]?.postIds).toEqual([10]);
    expect(added[0]).toBe(lists[0]);
    const removed = togglePlaylistMembership(added, 1, 10);
    expect(removed[0]?.postIds).toEqual([11]);
  });

  it('keeps insertion order (the server has no reorder)', () => {
    expect(togglePlaylistMembership(lists, 1, 12)[0]?.postIds).toEqual([10, 11, 12]);
  });

  it('reports membership', () => {
    expect(isInPlaylist(lists[0]!, 10)).toBe(true);
    expect(isInPlaylist(lists[0]!, 99)).toBe(false);
  });

  it('toggles Watch Later, newest first', () => {
    expect(toggleId([1, 2], 3)).toEqual([3, 1, 2]);
    expect(toggleId([1, 2], 1)).toEqual([2]);
  });

  it('finds the next video to play and stops at the end', () => {
    expect(nextInQueue([5, 6, 7], 5)).toBe(6);
    expect(nextInQueue([5, 6, 7], 7)).toBeNull();
    expect(nextInQueue([5, 6, 7], 99)).toBeNull();
  });

  it('parses the queue from the route and drops junk and duplicates', () => {
    expect(parseQueue('3,4,4,x,-1,5.5,6')).toEqual([3, 4, 6]);
    expect(parseQueue('')).toEqual([]);
    expect(parseQueue(undefined)).toEqual([]);
  });

  it('validates playlist names', () => {
    expect(validatePlaylistName('  ')).not.toBeNull();
    expect(validatePlaylistName('x'.repeat(121))).not.toBeNull();
    expect(validatePlaylistName('Road trip')).toBeNull();
  });

  it('orders history newest first without duplicates', () => {
    const h = (postId: number, watchedAt: string): WatchHistoryItem => ({
      postId,
      progress: 1,
      lastPositionSeconds: 1,
      watchedAt,
    });
    expect(
      historyOrder([
        h(1, '2026-12-01T10:00:00Z'),
        h(2, '2026-12-03T10:00:00Z'),
        h(1, '2026-12-02T10:00:00Z'),
      ]),
    ).toEqual([2, 1]);
  });
});

describe('upload rules', () => {
  it('rejects unknown extensions and oversize files', () => {
    expect(validateVideoFile({ name: 'a.exe', size: 10 }).ok).toBe(false);
    expect(validateVideoFile({ name: 'a.mp4', size: MAX_VIDEO_BYTES + 1 }).ok).toBe(false);
  });

  it('accepts supported containers case-insensitively', () => {
    for (const name of ['a.MP4', 'b.mov', 'c.webm', 'd.mkv', 'e.avi']) {
      expect(validateVideoFile({ name, size: 1000 }).ok).toBe(true);
    }
  });

  it('warns above the recommended size but still accepts', () => {
    const r = validateVideoFile({ name: 'a.mp4', size: RECOMMENDED_VIDEO_BYTES + 1 });
    expect(r).toMatchObject({ ok: true });
    expect(r.ok && r.warning).toBeTruthy();
  });

  it('accepts a file of unknown size', () => {
    expect(validateVideoFile({ name: 'a.mp4', size: null })).toEqual({ ok: true, warning: null });
  });

  it('validates the publish form in order', () => {
    const ok = { communityId: 1, title: 'Hi', description: '', uploading: false, uploaded: true };
    expect(validateVideoForm(ok)).toBeNull();
    expect(validateVideoForm({ ...ok, communityId: null })).toMatch(/channel/i);
    expect(validateVideoForm({ ...ok, title: '  ' })).toMatch(/title/i);
    expect(validateVideoForm({ ...ok, uploading: true })).toMatch(/wait/i);
    expect(validateVideoForm({ ...ok, uploaded: false })).toMatch(/choose a video/i);
  });
});

describe('channel rules', () => {
  it('validates the channel name', () => {
    expect(validateChannelName('a')).not.toBeNull();
    expect(validateChannelName('x'.repeat(65))).not.toBeNull();
    expect(validateChannelName('Cats')).toBeNull();
  });

  it('describes what deleting removes, with the right plurals', () => {
    expect(deleteImpact(1, 1)).toContain('1 video and');
    expect(deleteImpact(1, 1)).toContain('1 subscriber.');
    expect(deleteImpact(3, 0)).toContain('3 videos');
    expect(deleteImpact(20, 5, true)).toContain('at least 20 videos');
  });
});

describe('formatting and search', () => {
  it('formats durations', () => {
    expect(formatDuration(5)).toBe('0:05');
    expect(formatDuration(65)).toBe('1:05');
    expect(formatDuration(3725)).toBe('1:02:05');
    expect(formatDuration(-3)).toBe('0:00');
  });

  it('formats counts and views', () => {
    expect(formatCount(999)).toBe('999');
    expect(formatCount(1500)).toBe('1.5K');
    expect(formatCount(1000)).toBe('1K');
    expect(formatCount(250_000)).toBe('250K');
    expect(formatCount(2_300_000)).toBe('2.3M');
    expect(formatViews(1)).toBe('1 view');
    expect(formatViews(1500)).toBe('1.5K views');
  });

  it('searches title, description and channel name; every word must match', () => {
    const list = [
      video({ id: 1, title: 'Cat tricks' }),
      video({ id: 2, title: 'Dog tricks', content: 'good boy', community: community({ name: 'Dogs' }) }),
    ];
    expect(filterVideos(list, '').map((v) => v.id)).toEqual([1, 2]);
    expect(filterVideos(list, 'TRICKS').map((v) => v.id)).toEqual([1, 2]);
    expect(filterVideos(list, 'dog good').map((v) => v.id)).toEqual([2]);
    expect(filterVideos(list, 'cat dog')).toEqual([]);
  });

  it('keeps only items that have a video', () => {
    const list = [video({ id: 1 }), video({ id: 2, video_url: null })];
    expect(onlyVideos(list).map((v) => v.id)).toEqual([1]);
  });
});

describe('watch API mappers', () => {
  it('maps subscriptions and falls back to "all" for an unknown bell level', () => {
    expect(
      mapSubscriptions([
        { community_id: 1, slug: 'a', notification_level: 'none' },
        { community_id: 2, slug: 'b', notification_level: 'weird' },
      ]),
    ).toEqual([
      { communityId: 1, slug: 'a', level: 'none' },
      { communityId: 2, slug: 'b', level: 'all' },
    ]);
  });

  it('maps history and playlists', () => {
    expect(
      mapHistory([
        { post_id: 4, progress: 50, last_position_seconds: 30, watched_at: '2026-12-09T10:00:00Z' },
      ]),
    ).toEqual([
      { postId: 4, progress: 50, lastPositionSeconds: 30, watchedAt: '2026-12-09T10:00:00Z' },
    ]);
    expect(mapPlaylists([{ id: 1, name: 'A', post_ids: [1, 2], created_at: 'x' }])[0]?.postIds).toEqual([
      1, 2,
    ]);
  });

  it('maps analytics and drops the simulated super-thanks total', () => {
    const a = mapAnalytics({
      channels_count: 1,
      total_videos: 2,
      total_views: 300,
      total_likes: 4,
      total_comments: 5,
      total_subscribers: 6,
      total_super_thanks: 99,
      top_videos: [
        {
          post_id: 1,
          title: 'T',
          channel_slug: 'c',
          channel_name: 'C',
          views_count: 200,
          likes_count: 1,
          comments_count: 2,
        },
      ],
    });
    expect(a.totalViews).toBe(300);
    expect(a.topVideos[0]?.viewsCount).toBe(200);
    expect('totalSuperThanks' in a).toBe(false);
  });

  it('rejects a malformed history payload', () => {
    expect(() => mapHistory([{ post_id: 'x' }])).toThrow();
  });

  it('keeps the community category from the server', () => {
    expect(video().community.category).toBe('Gaming');
    expect(video({ community: community({ category: null }) }).community.category).toBe('General');
  });
});
