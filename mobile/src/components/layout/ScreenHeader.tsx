import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  type SharedValue,
} from 'react-native-reanimated';

import { useTheme } from '@/theme/ThemeProvider';
import { sizes, spacing } from '@/theme/tokens';

import { IconButton } from '../ui/IconButton';
import { Text } from '../ui/Text';

const COLLAPSE_START = 8;
const COLLAPSE_END = 56;

/**
 * Header with optional back button, trailing actions and a large title that collapses into the bar.
 * Pass the list's scroll offset as `scrollY` to drive the collapse.
 */
export function ScreenHeader({
  title,
  onBack,
  trailing,
  large = false,
  scrollY,
}: {
  title: string;
  onBack?: () => void;
  trailing?: ReactNode;
  large?: boolean;
  scrollY?: SharedValue<number>;
}) {
  const { colors } = useTheme();

  const smallTitle = useAnimatedStyle(() => ({
    opacity:
      !large || !scrollY
        ? 1
        : interpolate(scrollY.value, [COLLAPSE_START, COLLAPSE_END], [0, 1], Extrapolation.CLAMP),
  }));
  const bigTitle = useAnimatedStyle(() => ({
    opacity: !scrollY
      ? 1
      : interpolate(scrollY.value, [COLLAPSE_START, COLLAPSE_END], [1, 0], Extrapolation.CLAMP),
  }));

  return (
    <View style={[styles.wrap, { backgroundColor: colors.canvas }]}>
      <View style={styles.bar}>
        <View style={styles.side}>
          {onBack ? <IconButton icon="chevron-left" label="Back" onPress={onBack} /> : null}
        </View>
        <Animated.View style={[styles.center, smallTitle]}>
          <Text
            variant="bodyLarge"
            heading
            weight="bold"
            numberOfLines={1}
            accessibilityRole="header"
          >
            {title}
          </Text>
        </Animated.View>
        <View style={[styles.side, styles.trailing]}>{trailing}</View>
      </View>
      {large ? (
        <Animated.View style={[styles.large, bigTitle]}>
          <Text variant="headline" heading weight="bold" numberOfLines={1}>
            {title}
          </Text>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingBottom: spacing.xs },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: sizes.touch,
    paddingHorizontal: spacing.xs,
  },
  side: { minWidth: sizes.touch, flexDirection: 'row', alignItems: 'center' },
  trailing: { justifyContent: 'flex-end' },
  center: { flex: 1, alignItems: 'center' },
  large: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xs },
});
