import { Pressable, StyleSheet, View } from 'react-native';

import type { IconName } from '@/components/icons/Icon';
import { IconTile } from '@/components/icons/IconTile';
import { haptics } from '@/lib/haptics';
import { useTheme } from '@/theme/ThemeProvider';
import { radii, sizes, spacing } from '@/theme/tokens';

import { Text } from './Text';

const RADIO_SIZE = 22;
const DOT_SIZE = 10;

/** Multi-choice selector card (replaces raw radios): tinted icon, title, tagline, radio indicator. */
export function OptionCard({
  title,
  tagline,
  icon,
  selected,
  onPress,
}: {
  title: string;
  tagline: string;
  icon: IconName;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={`${title}. ${tagline}`}
      accessibilityState={{ selected, checked: selected }}
      onPress={() => {
        haptics.select();
        onPress();
      }}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: selected ? colors.tint : colors.paper,
          borderColor: selected ? colors.primary : colors.line,
          borderWidth: selected ? 1.5 : sizes.borderWidth,
          opacity: pressed ? 0.9 : 1,
        },
      ]}
    >
      <IconTile name={icon} tone={selected ? 'brand' : 'neutral'} />
      <View style={styles.body}>
        <Text weight="semibold">{title}</Text>
        <Text variant="footnote" tone="muted">
          {tagline}
        </Text>
      </View>
      <View style={[styles.radio, { borderColor: selected ? colors.primary : colors.line }]}>
        {selected ? <View style={[styles.dot, { backgroundColor: colors.primary }]} /> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    minHeight: sizes.touch + spacing.lg,
    borderRadius: radii.lg,
  },
  body: { flex: 1, gap: spacing.xxs },
  radio: {
    width: RADIO_SIZE,
    height: RADIO_SIZE,
    borderRadius: RADIO_SIZE / 2,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: { width: DOT_SIZE, height: DOT_SIZE, borderRadius: DOT_SIZE / 2 },
});
