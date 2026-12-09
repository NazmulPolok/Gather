import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icons/Icon';
import { useMotionEnabled } from '@/hooks/useMotion';
import { haptics } from '@/lib/haptics';
import { useTheme } from '@/theme/ThemeProvider';
import { elevation, radii, spacing } from '@/theme/tokens';

import { Text } from './Text';

export type ToastTone = 'info' | 'success' | 'error';
type ToastItem = { id: number; message: string; tone: ToastTone };

const DISPLAY_MS = 3200;
const MAX_QUEUE = 5;

type ToastApi = { show: (message: string, tone?: ToastTone) => void };
const ToastContext = createContext<ToastApi | null>(null);

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
}

/** Non-blocking queue: one toast at a time, oldest first. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [queue, setQueue] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const current = queue[0];

  const show = useCallback((message: string, tone: ToastTone = 'info') => {
    const id = nextId.current++;
    setQueue((q) => [...q, { id, message, tone }].slice(-MAX_QUEUE));
    if (tone === 'success') haptics.success();
    if (tone === 'error') haptics.error();
  }, []);

  useEffect(() => {
    if (!current) return;
    const timer = setTimeout(() => setQueue((q) => q.slice(1)), DISPLAY_MS);
    return () => clearTimeout(timer);
  }, [current]);

  const api = useMemo(() => ({ show }), [show]);
  return (
    <ToastContext.Provider value={api}>
      {children}
      {current ? <ToastView key={current.id} item={current} /> : null}
    </ToastContext.Provider>
  );
}

const TONE_ICON: Record<ToastTone, IconName> = {
  info: 'info',
  success: 'check-circle',
  error: 'alert',
};

function ToastView({ item }: { item: ToastItem }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const motionOn = useMotionEnabled();
  const accent =
    item.tone === 'error'
      ? colors.danger
      : item.tone === 'success'
        ? colors.success
        : colors.primary;
  return (
    <View pointerEvents="none" style={[styles.host, { bottom: insets.bottom + spacing.xxxl * 2 }]}>
      <Animated.View
        entering={motionOn ? FadeInDown : undefined}
        exiting={motionOn ? FadeOutDown : undefined}
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        style={[
          styles.toast,
          elevation.raised,
          { backgroundColor: colors.paper, borderColor: colors.line },
        ]}
      >
        <Icon name={TONE_ICON[item.tone]} size={20} color={accent} />
        <Text variant="footnote" weight="semibold" style={styles.text}>
          {item.message}
        </Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radii.lg,
    borderWidth: 1,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    maxWidth: 480,
  },
  text: { flexShrink: 1 },
});
