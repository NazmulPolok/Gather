import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';

import { Text } from '@/components/ui/Text';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

import { formatCount } from './watchLogic';

export type Bar = { label: string; value: number };

const BAR_HEIGHT = 14;

/**
 * Horizontal bars for a short ranked list (top videos). Real aggregated numbers only; the backend has no
 * time series, so nothing here is drawn over time.
 */
export function BarChart({ bars, unit }: { bars: readonly Bar[]; unit: string }) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const max = Math.max(1, ...bars.map((b) => b.value));
  const summary = bars.map((b) => `${b.label}: ${b.value} ${unit}`).join('. ');

  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Bar chart. ${summary}`}
    >
      {bars.map((b, i) => (
        <View key={`${b.label}-${i}`} style={styles.row}>
          <View style={styles.labels}>
            <Text variant="footnote" numberOfLines={1} style={styles.label}>
              {b.label}
            </Text>
            <Text variant="footnote" tone="muted" weight="semibold">
              {formatCount(b.value)}
            </Text>
          </View>
          <Svg width={width} height={BAR_HEIGHT} accessibilityElementsHidden>
            <Rect x={0} y={0} width={width} height={BAR_HEIGHT} rx={7} fill={colors.neutralTint} />
            <Rect
              x={0}
              y={0}
              width={Math.max(b.value > 0 ? 8 : 0, (b.value / max) * width)}
              height={BAR_HEIGHT}
              rx={7}
              fill={colors.primary}
            />
          </Svg>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { marginBottom: spacing.sm, gap: spacing.xs },
  labels: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  label: { flex: 1 },
});
