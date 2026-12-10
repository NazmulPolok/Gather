import type { Community, Post } from '@/api/types/feed';
import type { WatchHistoryItem, WatchPlaylist } from '@/api/types/watch';

// ---------------------------------------------------------------------------
// Watch history: throttled progress saves and resume position
// ---------------------------------------------------------------------------

/** Progress is saved at most this often while playing (and always on pause, background and leave). */
export const HISTORY_SAVE_INTERVAL_MS = 15_000;
/** Below this many seconds of movement a periodic save is not worth a request. */
const MIN_MOVE_SECONDS = 2;
/** A video watched to this percentage restarts from the beginning. */
const FINISHED_PERCENT = 95;

export type SaveClock = { lastSavedAtMs: number | null; lastSavedPosition: number | null };

/**
 * Decides whether to write the current position to history.
 * `force` is for pause, background and leaving the screen; those always save (unless nothing moved at all).
 */
export function shouldSaveProgress(
  clock: SaveClock,
  now: number,
  position: number,
  force = false,
): boolean {
  if (position <= 0) return false;
  if (clock.lastSavedAtMs === null || clock.lastSavedPosition === null) return true;
  const moved = Math.abs(position - clock.lastSavedPosition);
  if (force) return moved >= 1;
  if (now - clock.lastSavedAtMs < HISTORY_SAVE_INTERVAL_MS) return false;
  return moved >= MIN_MOVE_SECONDS;
}

export function progressPercent(position: number, duration: number): number {
  if (!Number.isFinite(duration) || duration <= 0 || !Number.isFinite(position)) return 0;
  return Math.max(0, Math.min(100, Math.round((position / duration) * 100)));
}

/** Where to start playing: the saved position, or 0 once the video was (almost) finished. */
export function resumePosition(item: WatchHistoryItem | undefined): number {
  if (!item || item.progress >= FINISHED_PERCENT) return 0;
  return Math.max(0, item.lastPositionSeconds);
}

/** A view is counted once per app session per video. */
const viewed = new Set<number>();
export function markViewed(postId: number): boolean {
  if (viewed.has(postId)) return false;
  viewed.add(postId);
  return true;
}
export function resetViewedForTests(): void {
  viewed.clear();
}

// ---------------------------------------------------------------------------
// Channel handle (the community slug)
// ---------------------------------------------------------------------------

export const HANDLE_MIN = 2;
export const HANDLE_MAX = 32;
export const HANDLE_CHECK_DELAY_MS = 450;

export const normalizeHandle = (raw: string): string => raw.trim().replace(/^@+/, '').toLowerCase();

export type HandlePlan =
  | { kind: 'empty' }
  | { kind: 'invalid'; message: string }
  | { kind: 'check'; handle: string };

/** What to do for the text in the handle field: nothing, show a format error, or ask the server. */
export function planHandleCheck(raw: string): HandlePlan {
  const handle = normalizeHandle(raw);
  if (handle.length === 0) return { kind: 'empty' };
  if (!/^[a-z0-9_]+$/.test(handle))
    return { kind: 'invalid', message: 'Use only letters, numbers and underscores.' };
  if (handle.length < HANDLE_MIN)
    return { kind: 'invalid', message: `Use at least ${HANDLE_MIN} characters.` };
  if (handle.length > HANDLE_MAX)
    return { kind: 'invalid', message: `Use at most ${HANDLE_MAX} characters.` };
  return { kind: 'check', handle };
}

/** Turns a channel name into a handle suggestion. */
export function suggestHandle(name: string): string {
  return normalizeHandle(name)
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, HANDLE_MAX);
}

/** Free text in the backend; these are the suggestions the web offers. */
export const CHANNEL_CATEGORIES = [
  'General',
  'Tech & Gadgets',
  'Gaming',
  'Music',
  'Education',
  'Entertainment',
  'News',
] as const;

export const CHANNEL_NAME_MIN = 2;
export const CHANNEL_NAME_MAX = 64;
export const CHANNEL_DESCRIPTION_MAX = 1000;

export function validateChannelName(name: string): string | null {
  const n = name.trim();
  if (n.length < CHANNEL_NAME_MIN) return `Use at least ${CHANNEL_NAME_MIN} characters.`;
  if (n.length > CHANNEL_NAME_MAX) return `Use at most ${CHANNEL_NAME_MAX} characters.`;
  return null;
}

// ---------------------------------------------------------------------------
// Ownership gating (the server enforces all of this; the UI only hides what would be refused)
// ---------------------------------------------------------------------------

/** Edit, delete channel, upload, studio. */
export const canManageChannel = (c: Pick<Community, 'isAdmin'>): boolean => c.isAdmin;

export const canUploadVideo = (c: Pick<Community, 'canUploadVideo'>): boolean => c.canUploadVideo;

/** The `@handle` is shown only to the creator and admins (the web rule). */
export const canSeeHandle = (c: Pick<Community, 'isAdmin'>): boolean => c.isAdmin;

/** Authors can edit their own video; channel admins can remove any video on their channel. */
export const canEditVideo = (post: Pick<Post, 'author'>, meId: number | undefined): boolean =>
  meId !== undefined && post.author.userId === meId;

export const canDeleteVideo = (
  post: Pick<Post, 'author' | 'community'>,
  meId: number | undefined,
): boolean => canEditVideo(post, meId) || post.community.isAdmin;

/** Channels the signed-in user can upload to. */
export const uploadTargets = (communities: readonly Community[]): Community[] =>
  communities.filter((c) => c.canUploadVideo);

// ---------------------------------------------------------------------------
// Playlists and Watch Later
// ---------------------------------------------------------------------------

export const PLAYLIST_NAME_MAX = 120;

export const validatePlaylistName = (name: string): string | null => {
  const n = name.trim();
  if (n.length === 0) return 'Give the playlist a name.';
  if (n.length > PLAYLIST_NAME_MAX) return `Use at most ${PLAYLIST_NAME_MAX} characters.`;
  return null;
};

export const isInPlaylist = (playlist: Pick<WatchPlaylist, 'postIds'>, postId: number): boolean =>
  playlist.postIds.includes(postId);

/** Optimistic toggle of one video in one playlist (the server answers with the real state). */
export function togglePlaylistMembership(
  playlists: readonly WatchPlaylist[],
  playlistId: number,
  postId: number,
): WatchPlaylist[] {
  return playlists.map((p) =>
    p.id !== playlistId
      ? p
      : {
          ...p,
          postIds: p.postIds.includes(postId)
            ? p.postIds.filter((id) => id !== postId)
            : [...p.postIds, postId],
        },
  );
}

/** Toggle Watch Later in a list of ids. */
export const toggleId = (ids: readonly number[], id: number): number[] =>
  ids.includes(id) ? ids.filter((x) => x !== id) : [id, ...ids];

/** The next video to play for "Play all", or null at the end. */
export function nextInQueue(queue: readonly number[], currentId: number): number | null {
  const i = queue.indexOf(currentId);
  if (i < 0 || i + 1 >= queue.length) return null;
  return queue[i + 1] ?? null;
}

/** "Play all" passes the queue in the route as `1,2,3`. Anything that is not a positive integer is dropped. */
export function parseQueue(raw: string | undefined): number[] {
  if (!raw) return [];
  return raw
    .split(',')
    .map((part) => Number(part))
    .filter((n, i, all) => Number.isInteger(n) && n > 0 && all.indexOf(n) === i);
}

/** Latest-first history ids, without duplicates. */
export const historyOrder = (items: readonly WatchHistoryItem[]): number[] =>
  [...items]
    .sort((a, b) => Date.parse(b.watchedAt) - Date.parse(a.watchedAt))
    .map((i) => i.postId)
    .filter((id, i, all) => all.indexOf(id) === i);

// ---------------------------------------------------------------------------
// Upload rules (mirror backend/app/core/media.py)
// ---------------------------------------------------------------------------

const MB = 1024 * 1024;
/** Hard server limit. */
export const MAX_VIDEO_BYTES = 250 * MB;
/**
 * The server reads the whole upload into memory and transcodes inside the request (ffmpeg, 180 s limit,
 * falling back to the raw file), so large files are slow and may stay untranscoded. Warn above this.
 */
export const RECOMMENDED_VIDEO_BYTES = 100 * MB;
/** The client waits at least two minutes; uploads of several hundred MB on mobile data take longer. */
export const UPLOAD_TIMEOUT_MS = 10 * 60 * 1000;

export const VIDEO_TITLE_MAX = 300;
export const VIDEO_DESCRIPTION_MAX = 10_000;

const VIDEO_EXT = ['.mp4', '.mov', '.webm', '.mkv', '.avi'];

export type VideoCheck =
  | { ok: true; warning: string | null }
  | { ok: false; message: string };

export function validateVideoFile(file: { name: string; size: number | null }): VideoCheck {
  const dot = file.name.lastIndexOf('.');
  const ext = dot < 0 ? '' : file.name.slice(dot).toLowerCase();
  if (!VIDEO_EXT.includes(ext))
    return { ok: false, message: 'Choose an MP4, MOV, WebM, MKV or AVI video.' };
  if (file.size !== null && file.size > MAX_VIDEO_BYTES)
    return { ok: false, message: 'That video is over 250 MB. Trim or compress it first.' };
  if (file.size !== null && file.size > RECOMMENDED_VIDEO_BYTES)
    return {
      ok: true,
      warning: 'Large videos can take several minutes to upload and process. Keep them under 100 MB.',
    };
  return { ok: true, warning: null };
}

export function validateVideoForm(f: {
  communityId: number | null;
  title: string;
  description: string;
  uploading: boolean;
  uploaded: boolean;
}): string | null {
  if (!f.communityId) return 'Choose a channel.';
  if (f.title.trim().length === 0) return 'Add a title.';
  if (f.title.length > VIDEO_TITLE_MAX) return `Titles can be up to ${VIDEO_TITLE_MAX} characters.`;
  if (f.description.length > VIDEO_DESCRIPTION_MAX)
    return `Descriptions can be up to ${VIDEO_DESCRIPTION_MAX} characters.`;
  if (f.uploading) return 'Wait for the upload to finish.';
  if (!f.uploaded) return 'Choose a video to upload.';
  return null;
}

// ---------------------------------------------------------------------------
// Formatting and small helpers
// ---------------------------------------------------------------------------

export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const two = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${two(m)}:${two(sec)}` : `${m}:${two(sec)}`;
}

export function formatCount(n: number): string {
  if (n < 1000) return String(n);
  if (n < 1_000_000) return `${trim(n / 1000)}K`;
  return `${trim(n / 1_000_000)}M`;
}
const trim = (v: number): string => (v >= 100 ? String(Math.round(v)) : v.toFixed(1).replace(/\.0$/, ''));

export const formatViews = (n: number): string => `${formatCount(n)} ${n === 1 ? 'view' : 'views'}`;

export const PLAYBACK_SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2] as const;
export const speedLabel = (s: number): string => (s === 1 ? 'Normal' : `${s}x`);

/** What deleting a channel removes, for the Danger Zone summary. */
export function deleteImpact(
  videoCount: number,
  subscriberCount: number,
  moreVideos = false,
): string {
  const videos = `${moreVideos ? 'at least ' : ''}${videoCount} ${videoCount === 1 ? 'video' : 'videos'}`;
  const subs = `${subscriberCount} ${subscriberCount === 1 ? 'subscriber' : 'subscribers'}`;
  return `This permanently deletes the channel, ${videos} and their comments, and removes ${subs}. It cannot be undone.`;
}

/** Keeps only videos (a post can come back without one if it was edited elsewhere). */
export const onlyVideos = (posts: readonly Post[]): Post[] => posts.filter((p) => !!p.videoUrl);

/**
 * Search over videos that are already loaded (the backend feed has no search parameter).
 * Matches title, description and channel name, case-insensitively; every word must match.
 */
export function filterVideos(videos: readonly Post[], query: string): Post[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [...videos];
  return videos.filter((v) => {
    const haystack = `${v.title} ${v.content ?? ''} ${v.community.name}`.toLowerCase();
    return words.every((w) => haystack.includes(w));
  });
}
