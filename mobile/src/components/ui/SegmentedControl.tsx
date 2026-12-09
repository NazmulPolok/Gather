import { Pressable, StyleSheet, View } from 'react-native';

import { haptics } from '@/lib/haptics';
import { useTheme } from '@/theme/ThemeProvider';
import { radii, sizes, spacing } from '@/theme/tokens';

import { Text } from './Text';

export type Segment<T extends string> = { value: T; label: string };

export function SegmentedControl<T extends string>({
  segments,
  value,
  onChange,
}: {
  segments: readonly Segment<T>[];
  value: T;
  onChange: (next: T) => void;
}) {
  const { colors } = useTheme();
  return (
    <View
      accessibilityRole="tablist"
      style={[styles.track, { backgroundColor: colors.neutralTint, borderColor: colors.line }]}
    >
      {segments.map((s) => {
        const selected = s.value === value;
        return (
          <Pressable
            key={s.value}
            accessibilityRole="tab"
            accessibilityLabel={s.label}
            accessibilityState={{ selected }}
            onPress={() => {
              if (!selected) {
                haptics.select();
                onChange(s.value);
              }
            }}
            style={[
              styles.segment,
              selected && { backgroundColor: colors.paper, borderColor: colors.tintBorder },
            ]}
          >
            <Text
              fixedScale
              weight="semibold"
              variant="footnote"
              tone={selected ? 'primary' : 'muted'}
            >
              {s.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    padding: spacing.xs,
    borderRadius: radii.md,
    borderWidth: sizes.borderWidth,
    gap: spacing.xs,
  },
  segment: {
    flex: 1,
    minHeight: sizes.buttonSm,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.sm,
    borderWidth: sizes.borderWidth,
    borderColor: 'transparent',
  },
});
