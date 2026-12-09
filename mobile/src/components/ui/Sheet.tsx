import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useMotionEnabled } from '@/hooks/useMotion';
import { useTheme } from '@/theme/ThemeProvider';
import { radii, sizes, spacing } from '@/theme/tokens';

import { Text } from './Text';

const HANDLE_WIDTH = 40;
const HANDLE_HEIGHT = 4;

/** Modal bottom sheet. Tap the backdrop, press back, or swipe the OS gesture to dismiss. */
export function Sheet({
  visible,
  onClose,
  title,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const motionOn = useMotionEnabled();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.root}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          onPress={onClose}
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]}
        />
        <Animated.View
          entering={motionOn ? SlideInDown.duration(220) : undefined}
          accessibilityViewIsModal
          style={[
            styles.sheet,
            {
              backgroundColor: colors.paper,
              maxHeight: height * sizes.sheetMaxHeightRatio,
              paddingBottom: insets.bottom + spacing.lg,
            },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: colors.line }]} />
          {title ? (
            <Text
              variant="bodyLarge"
              heading
              weight="bold"
              style={styles.title}
              accessibilityRole="header"
            >
              {title}
            </Text>
          ) : null}
          <ScrollView keyboardShouldPersistTaps="handled" bounces={false}>
            {children}
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    paddingTop: spacing.sm,
    width: '100%',
    maxWidth: sizes.maxContentWidth,
    alignSelf: 'center',
  },
  handle: {
    alignSelf: 'center',
    width: HANDLE_WIDTH,
    height: HANDLE_HEIGHT,
    borderRadius: radii.pill,
    marginBottom: spacing.sm,
  },
  title: { paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
});
