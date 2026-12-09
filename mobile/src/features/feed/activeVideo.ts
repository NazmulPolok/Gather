import { create } from 'zustand';

/** Only one feed video plays at a time: the post that is >= 60% visible and nearest the top. */
export const useActiveVideo = create<{ postId: number | null; set: (id: number | null) => void }>(
  (set) => ({
    postId: null,
    set: (postId) => set({ postId }),
  }),
);

/** Picks the first visible post (in list order) that has a video. */
export function pickActiveVideo(
  visible: readonly { id: number; hasVideo: boolean }[],
): number | null {
  return visible.find((v) => v.hasVideo)?.id ?? null;
}
