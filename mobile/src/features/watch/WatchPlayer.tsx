import { useVideoPlayer, VideoView, type VideoPlayer } from 'expo-video';
import { useEffect, useRef } from 'react';
import { AppState, StyleSheet } from 'react-native';

import { fixedColors } from '@/theme/tokens';

/** The player is a native shared object; its settings are changed imperatively. */
function setRate(player: VideoPlayer, rate: number): void {
  player.playbackRate = rate;
}

export type ProgressHandler = (position: number, duration: number, force: boolean) => void;

/**
 * One video player. The parent gives it a `key` per video, so switching videos unmounts this component
 * and releases the previous native player: at most one player is alive on the screen.
 */
export function WatchPlayer({
  uri,
  startAt,
  speed,
  onProgress,
  onEnded,
}: {
  uri: string;
  /** Seconds to resume from, applied once when the video is ready. */
  startAt: number;
  speed: number;
  onProgress: ProgressHandler;
  onEnded?: () => void;
}) {
  const player = useVideoPlayer(uri, (p) => {
    p.timeUpdateEventInterval = 1;
    p.keepScreenOnWhilePlaying = true;
    p.play();
  });

  const progress = useRef(onProgress);
  const ended = useRef(onEnded);
  const resumed = useRef(false);

  // Keep the latest callbacks without re-subscribing the player listeners.
  useEffect(() => {
    progress.current = onProgress;
    ended.current = onEnded;
  });

  useEffect(() => {
    setRate(player, speed);
  }, [player, speed]);

  useEffect(() => {
    const report = (force: boolean) => progress.current(player.currentTime, player.duration, force);

    const status = player.addListener('statusChange', ({ status: s }) => {
      if (s === 'readyToPlay' && !resumed.current) {
        resumed.current = true;
        if (startAt > 1) player.currentTime = startAt;
      }
    });
    const time = player.addListener('timeUpdate', () => report(false));
    const playing = player.addListener('playingChange', ({ isPlaying }) => {
      if (!isPlaying) report(true);
    });
    const end = player.addListener('playToEnd', () => {
      progress.current(player.duration, player.duration, true);
      ended.current?.();
    });
    const app = AppState.addEventListener('change', (state) => {
      if (state !== 'active') report(true);
    });

    return () => {
      // Last position on the way out. Guarded: the native object may already be released.
      try {
        report(true);
      } catch {
        /* released */
      }
      status.remove();
      time.remove();
      playing.remove();
      end.remove();
      app.remove();
    };
  }, [player, startAt]);

  return (
    <VideoView
      player={player}
      style={styles.video}
      nativeControls
      allowsPictureInPicture
      startsPictureInPictureAutomatically
      fullscreenOptions={{ enable: true }}
      contentFit="contain"
    />
  );
}

const styles = StyleSheet.create({
  video: { width: '100%', aspectRatio: 16 / 9, backgroundColor: fixedColors.mediaBackdrop },
});
