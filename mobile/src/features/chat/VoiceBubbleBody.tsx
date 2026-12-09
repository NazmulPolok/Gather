import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useState } from 'react';
import { GestureResponderEvent, Pressable, StyleSheet, View } from 'react-native';

import { absoluteMediaUrl } from '@/api/media';
import { Icon } from '@/components/icons/Icon';
import { Text, type TextTone } from '@/components/ui/Text';
import { useTheme } from '@/theme/ThemeProvider';
import { sizes, spacing } from '@/theme/tokens';

import { formatDuration } from './VoiceRecorder';

/** Play/pause with a tappable progress scrubber. The audio source loads only when first played. */
export function VoiceBubbleBody({
  path,
  durationSeconds,
  tone,
  accent,
}: {
  path: string;
  durationSeconds: number | null;
  tone: TextTone;
  accent: string;
}) {
  const { colors } = useTheme();
  const [started, setStarted] = useState(false);
  const player = useAudioPlayer(started ? absoluteMediaUrl(path) : null);
  const status = useAudioPlayerStatus(player);
  const total = status.duration > 0 ? status.duration : (durationSeconds ?? 0);
  const fraction = total > 0 ? Math.min(1, status.currentTime / total) : 0;
  const [width, setWidth] = useState(1);

  const toggle = () => {
    if (!started) {
      setStarted(true);
      setTimeout(() => player.play(), 0);
      return;
    }
    if (status.playing) player.pause();
    else {
      if (status.didJustFinish || fraction >= 1) void player.seekTo(0);
      player.play();
    }
  };
  const seek = (e: GestureResponderEvent) => {
    if (!started || total <= 0) return;
    void player.seekTo((e.nativeEvent.locationX / width) * total);
  };

  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={status.playing ? 'Pause voice note' : 'Play voice note'}
        onPress={toggle}
        style={styles.play}
      >
        <Icon name={status.playing ? 'pause' : 'play'} color={accent} size={sizes.iconLg} />
      </Pressable>
      <View style={styles.track}>
        <Pressable
          accessibilityRole="adjustable"
          accessibilityLabel="Voice note position"
          accessibilityValue={{ min: 0, max: 100, now: Math.round(fraction * 100) }}
          onPress={seek}
          onLayout={(e) => setWidth(e.nativeEvent.layout.width || 1)}
          style={[styles.bar, { backgroundColor: colors.line }]}
        >
          <View style={[styles.fill, { width: `${fraction * 100}%`, backgroundColor: accent }]} />
        </Pressable>
        <Text variant="caption" tone={tone}>
          {formatDuration(started && status.playing ? status.currentTime : total)}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minWidth: 200 },
  play: {
    width: sizes.touch - 8,
    height: sizes.touch - 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  track: { flex: 1, gap: spacing.xs },
  bar: { height: 8, borderRadius: 4, overflow: 'hidden', justifyContent: 'center' },
  fill: { height: 8, borderRadius: 4 },
});
