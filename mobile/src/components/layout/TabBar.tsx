import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icons/Icon';
import { haptics } from '@/lib/haptics';
import { useTheme } from '@/theme/ThemeProvider';
import { sizes, spacing } from '@/theme/tokens';

import { CountBadge } from '../ui/Badge';
import { Text } from '../ui/Text';

export type TabItem = { key: string; label: string; icon: IconName; badge?: number };

/** Presentational bottom tab bar. Wired to Expo Router tabs in Phase 3. */
export function TabBar({
  items,
  activeKey,
  onSelect,
}: {
  items: readonly TabItem[];
  activeKey: string;
  onSelect: (key: string) => void;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      accessibilityRole="tablist"
      style={[
        styles.bar,
        {
          backgroundColor: colors.paper,
          borderTopColor: colors.line,
          paddingBottom: insets.bottom,
        },
      ]}
    >
      {items.map((item) => {
        const active = item.key === activeKey;
        const color = active ? colors.primary : colors.muted;
        return (
          <Pressable
            key={item.key}
            accessibilityRole="tab"
            accessibilityLabel={item.badge ? `${item.label}, ${item.badge} unread` : item.label}
            accessibilityState={{ selected: active }}
            onPress={() => {
              if (!active) haptics.select();
              onSelect(item.key);
            }}
            style={styles.tab}
          >
            <View>
              <Icon
                name={item.icon}
                size={sizes.iconLg}
                color={color}
                strokeWidth={active ? 2 : sizes.iconStrokeWidth}
              />
              {item.badge ? (
                <View style={styles.badge}>
                  <CountBadge count={item.badge} tone="danger" />
                </View>
              ) : null}
            </View>
            <Text fixedScale variant="caption" weight="semibold" style={{ color }}>
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', borderTopWidth: sizes.borderWidth, minHeight: sizes.tabBarHeight },
  tab: {
    flex: 1,
    minHeight: sizes.touch,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xxs,
    paddingVertical: spacing.xs,
  },
  badge: { position: 'absolute', top: -spacing.sm, right: -spacing.md },
});
