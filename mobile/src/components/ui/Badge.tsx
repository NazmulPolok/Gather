import { View } from 'react-native';

import { toneColors, type Tone } from '@/components/icons/IconTile';
import { useTheme } from '@/theme/ThemeProvider';
import { radii, spacing } from '@/theme/tokens';

import { Text } from './Text';

/** Small status label, for example "Admin" or "Owner". */
export function Badge({ label, tone = 'brand' }: { label: string; tone?: Tone }) {
  const { colors } = useTheme();
  const { bg, fg } = toneColors(colors, tone);
  return (
    <View
      style={{
        alignSelf: 'flex-start',
        backgroundColor: bg,
        borderRadius: radii.pill,
        paddingHorizontal: spacing.sm,
        paddingVertical: spacing.xxs,
      }}
    >
      <Text fixedScale variant="caption" weight="semibold" style={{ color: fg }}>
        {label}
      </Text>
    </View>
  );
}

const MAX_COUNT = 99;

/** Numeric unread badge. Renders nothing for 0. */
export function CountBadge({
  count,
  tone = 'brand',
}: {
  count: number;
  tone?: 'brand' | 'danger';
}) {
  const { colors } = useTheme();
  if (count <= 0) return null;
  const text = count > MAX_COUNT ? `${MAX_COUNT}+` : String(count);
  return (
    <View
      accessible
      accessibilityLabel={`${count} unread`}
      style={{
        minWidth: 20,
        height: 20,
        borderRadius: radii.pill,
        paddingHorizontal: spacing.xs + 1,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: tone === 'danger' ? colors.dangerStrong : colors.primaryStrong,
      }}
    >
      <Text fixedScale variant="caption" weight="bold" tone="onPrimary">
        {text}
      </Text>
    </View>
  );
}
