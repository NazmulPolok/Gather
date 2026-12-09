import { Image } from 'expo-image';
import { Modal, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fixedColors, spacing } from '@/theme/tokens';

import { IconButton } from './IconButton';

const MAX_SCALE = 4;
const DOUBLE_TAP_SCALE = 2.5;
const DISMISS_DISTANCE = 120;

/** Full-screen image viewer: pinch zoom, double-tap zoom, pan while zoomed, swipe down to dismiss. */
export function Lightbox({
  uri,
  visible,
  onClose,
  actions,
}: {
  uri: string;
  visible: boolean;
  onClose: () => void;
  /** Extra buttons (share, save) shown next to the close button. */
  actions?: { icon: 'download' | 'share'; label: string; onPress: () => void }[];
}) {
  const insets = useSafeAreaInsets();
  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const savedTx = useSharedValue(0);
  const savedTy = useSharedValue(0);

  const reset = () => {
    'worklet';
    scale.value = withTiming(1);
    savedScale.value = 1;
    tx.value = withTiming(0);
    ty.value = withTiming(0);
    savedTx.value = 0;
    savedTy.value = 0;
  };

  const pinch = Gesture.Pinch()
    .onUpdate((e) => {
      scale.value = Math.min(MAX_SCALE, Math.max(1, savedScale.value * e.scale));
    })
    .onEnd(() => {
      savedScale.value = scale.value;
      if (scale.value <= 1.01) reset();
    });

  const pan = Gesture.Pan()
    .onUpdate((e) => {
      if (savedScale.value > 1.01) {
        tx.value = savedTx.value + e.translationX;
        ty.value = savedTy.value + e.translationY;
      } else {
        ty.value = Math.max(0, e.translationY);
      }
    })
    .onEnd((e) => {
      if (savedScale.value > 1.01) {
        savedTx.value = tx.value;
        savedTy.value = ty.value;
      } else if (e.translationY > DISMISS_DISTANCE) {
        runOnJS(onClose)();
        ty.value = 0;
      } else {
        ty.value = withSpring(0);
      }
    });

  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd(() => {
      if (scale.value > 1.01) reset();
      else {
        scale.value = withTiming(DOUBLE_TAP_SCALE);
        savedScale.value = DOUBLE_TAP_SCALE;
      }
    });

  const gesture = Gesture.Simultaneous(pinch, pan, doubleTap);
  const imageStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.value }, { translateY: ty.value }, { scale: scale.value }],
  }));
  const backdrop = useAnimatedStyle(() => ({
    backgroundColor: fixedColors.mediaBackdrop,
    opacity: scale.value > 1.01 ? 1 : Math.max(0.35, 1 - ty.value / 400),
  }));

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
      onShow={() => {
        scale.set(1);
        savedScale.set(1);
        tx.set(0);
        ty.set(0);
        savedTx.set(0);
        savedTy.set(0);
      }}
    >
      <GestureHandlerRootView style={styles.root}>
        <Animated.View style={[StyleSheet.absoluteFill, backdrop]} />
        <GestureDetector gesture={gesture}>
          <Animated.View style={[StyleSheet.absoluteFill, imageStyle]}>
            <Image
              source={{ uri }}
              contentFit="contain"
              style={StyleSheet.absoluteFill}
              accessibilityLabel="Image. Pinch or double tap to zoom, swipe down to close."
            />
          </Animated.View>
        </GestureDetector>
        <View style={[styles.bar, { top: insets.top + spacing.sm }]}>
          {actions?.map((a) => (
            <IconButton key={a.label} icon={a.icon} label={a.label} onPress={a.onPress} />
          ))}
          <IconButton icon="close" label="Close image" onPress={onClose} />
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  bar: { position: 'absolute', right: spacing.sm, flexDirection: 'row' },
});
