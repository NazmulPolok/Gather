import {
  getRecordingPermissionsAsync,
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
} from 'expo-audio';
import { useEffect, useRef, useState } from 'react';
import { Linking, PanResponder, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icons/Icon';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { Sheet } from '@/components/ui/Sheet';
import { Text } from '@/components/ui/Text';
import { useToast } from '@/components/ui/Toast';
import { haptics } from '@/lib/haptics';
import { useTheme } from '@/theme/ThemeProvider';
import { radii, sizes, spacing } from '@/theme/tokens';

const CANCEL_DX = -90;
const LOCK_DY = -70;
const MIN_SECONDS = 1;
export const MAX_VOICE_SECONDS = 15 * 60;

export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

type Phase = 'idle' | 'holding' | 'locked';

type ResponderDeps = {
  startRef: { current: () => Promise<void> };
  finishRef: { current: (discard: boolean) => Promise<void> };
  phaseRef: { current: Phase };
  cancelled: { current: boolean };
  setWillCancel: (v: boolean) => void;
  lock: () => void;
};

function createResponder(d: ResponderDeps) {
  return PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderGrant: () => void d.startRef.current(),
    onPanResponderMove: (_e, g) => {
      if (d.phaseRef.current !== 'holding') return;
      d.setWillCancel(g.dx < CANCEL_DX);
      if (g.dy < LOCK_DY && g.dx > CANCEL_DX) d.lock();
    },
    onPanResponderRelease: (_e, g) => {
      if (d.phaseRef.current === 'holding') {
        d.cancelled.current = g.dx < CANCEL_DX;
        void d.finishRef.current(d.cancelled.current);
      }
    },
    onPanResponderTerminate: () => {
      if (d.phaseRef.current === 'holding') void d.finishRef.current(true);
    },
  });
}

/**
 * Hold the mic to record, release to send, slide left to cancel, slide up to lock (then tap send or
 * trash). Asks for the microphone only after explaining why.
 */
export function VoiceRecorderButton({
  onRecorded,
  onActiveChange,
}: {
  onRecorded: (file: { uri: string; durationSeconds: number }) => void;
  onActiveChange: (active: boolean) => void;
}) {
  const { colors } = useTheme();
  const toast = useToast();
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [phase, setPhase] = useState<Phase>('idle');
  const [seconds, setSeconds] = useState(0);
  const [willCancel, setWillCancel] = useState(false);
  const [explain, setExplain] = useState(false);
  const phaseRef = useRef<Phase>('idle');
  const startedAt = useRef(0);
  const cancelled = useRef(false);
  const busy = useRef(false);

  const lock = () => setPhaseBoth('locked');
  const setPhaseBoth = (p: Phase) => {
    phaseRef.current = p;
    setPhase(p);
    onActiveChange(p !== 'idle');
  };

  async function ensurePermission(): Promise<boolean> {
    const current = await getRecordingPermissionsAsync();
    if (current.granted) return true;
    if (current.canAskAgain && current.status === 'undetermined') {
      setExplain(true);
      return false;
    }
    if (!current.granted) {
      toast.show(
        'Microphone access is off. Turn it on in Settings to record voice notes.',
        'error',
      );
      void Linking.openSettings();
    }
    return false;
  }

  async function start() {
    if (busy.current || phaseRef.current !== 'idle') return;
    busy.current = true;
    try {
      if (!(await ensurePermission())) return;
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      cancelled.current = false;
      startedAt.current = Date.now();
      setSeconds(0);
      setWillCancel(false);
      recorder.record();
      haptics.tap();
      setPhaseBoth('holding');
    } catch {
      toast.show("Couldn't start recording. Try again.", 'error');
    } finally {
      busy.current = false;
    }
  }

  async function finish(discard: boolean) {
    if (phaseRef.current === 'idle') return;
    const elapsed = (Date.now() - startedAt.current) / 1000;
    setPhaseBoth('idle');
    try {
      await recorder.stop();
    } catch {
      // nothing recorded
    }
    await setAudioModeAsync({ allowsRecording: false }).catch(() => undefined);
    const uri = recorder.uri;
    if (discard || cancelled.current || !uri) return;
    if (elapsed < MIN_SECONDS) {
      toast.show('Hold the microphone to record a voice note.', 'info');
      return;
    }
    onRecorded({ uri, durationSeconds: Math.round(elapsed) });
  }

  const finishRef = useRef(finish);
  const startRef = useRef(start);
  useEffect(() => {
    finishRef.current = finish;
    startRef.current = start;
  });

  useEffect(() => {
    if (phase === 'idle') return;
    const t = setInterval(() => {
      const s = (Date.now() - startedAt.current) / 1000;
      setSeconds(s);
      if (s >= MAX_VOICE_SECONDS) void finishRef.current(false);
    }, 250);
    return () => clearInterval(t);
  }, [phase]);

  // PanResponder callbacks run outside render and read the refs only when a touch event fires.
  // eslint-disable-next-line react-hooks/refs
  const [responder] = useState(() =>
    createResponder({ startRef, finishRef, phaseRef, cancelled, setWillCancel, lock }),
  );

  return (
    <>
      {phase === 'idle' ? (
        <View
          {...responder.panHandlers}
          accessible
          accessibilityRole="button"
          accessibilityLabel="Record voice note"
          accessibilityHint="Press and hold to record. Release to send. Slide left to cancel."
          style={styles.mic}
        >
          <Icon name="mic" color={colors.primary} />
        </View>
      ) : phase === 'holding' ? (
        <View
          {...responder.panHandlers}
          style={[styles.live, { backgroundColor: colors.dangerTint }]}
        >
          <View style={[styles.dot, { backgroundColor: colors.danger }]} />
          <Text weight="semibold">{formatDuration(seconds)}</Text>
          <Text variant="caption" tone={willCancel ? 'danger' : 'muted'} style={styles.flex}>
            {willCancel ? 'Release to cancel' : 'Slide left to cancel, up to lock'}
          </Text>
        </View>
      ) : (
        <View style={[styles.live, { backgroundColor: colors.dangerTint }]}>
          <IconButton
            icon="trash"
            label="Discard recording"
            tone="danger"
            onPress={() => void finish(true)}
          />
          <View style={[styles.dot, { backgroundColor: colors.danger }]} />
          <Text weight="semibold" style={styles.flex}>
            {formatDuration(seconds)}
          </Text>
          <IconButton
            icon="send"
            label="Send voice note"
            tone="primary"
            onPress={() => void finish(false)}
          />
        </View>
      )}
      <Sheet visible={explain} onClose={() => setExplain(false)} title="Record voice notes">
        <View style={styles.explain}>
          <Text tone="muted">
            Gather needs your microphone to record voice notes. Audio is recorded only while you
            hold the button, and it is sent only when you release it.
          </Text>
          <Button
            label="Continue"
            fullWidth
            onPress={() => {
              setExplain(false);
              void requestRecordingPermissionsAsync();
            }}
          />
        </View>
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  mic: { width: sizes.touch, height: sizes.touch, alignItems: 'center', justifyContent: 'center' },
  live: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: sizes.touch - 4,
    paddingHorizontal: spacing.md,
    borderRadius: radii.xl,
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  explain: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.lg },
});
