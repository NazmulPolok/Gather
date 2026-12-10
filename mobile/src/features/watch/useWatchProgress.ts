import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef } from 'react';

import { queryKeys } from '@/api/queryKeys';
import type { WatchHistoryItem } from '@/api/types/watch';
import { feedApi, watchApi } from '@/auth/session';

import { markViewed, progressPercent, shouldSaveProgress, type SaveClock } from './watchLogic';

/**
 * Saves watch progress for one video: throttled while playing, always on pause, background and leave.
 * Also counts the view once per app session. Failures are silent: history is a convenience.
 */
export function useWatchProgress(postId: number) {
  const qc = useQueryClient();
  const clock = useRef<SaveClock>({ lastSavedAtMs: null, lastSavedPosition: null });
  const inFlight = useRef(false);

  useEffect(() => {
    if (markViewed(postId)) void feedApi.view(postId).catch(() => undefined);
  }, [postId]);

  return useCallback(
    (position: number, duration: number, force: boolean) => {
      if (!Number.isFinite(position) || !Number.isFinite(duration) || duration <= 0) return;
      const now = Date.now();
      if (!shouldSaveProgress(clock.current, now, position, force)) return;
      if (inFlight.current && !force) return;
      clock.current = { lastSavedAtMs: now, lastSavedPosition: position };
      inFlight.current = true;
      const percent = progressPercent(position, duration);
      void watchApi
        .recordHistory(postId, percent, Math.floor(position))
        .then((item) => {
          qc.setQueryData<WatchHistoryItem[]>(queryKeys.watchHistory, (old = []) => [
            item,
            ...old.filter((h) => h.postId !== item.postId),
          ]);
        })
        .catch(() => undefined)
        .finally(() => {
          inFlight.current = false;
        });
    },
    [postId, qc],
  );
}
