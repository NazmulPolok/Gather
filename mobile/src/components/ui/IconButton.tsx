import { Pressable, StyleSheet } from 'react-native';

import { Icon, type IconName } from '@/components/icons/Icon';
import { haptics } from '@/lib/haptics';
import { useTheme } from '@/theme/ThemeProvider';
import { radii, sizes } from '@/theme/tokens';

export function IconButton({
  icon,
  label,
  onPress,
  tone = 'ink',
  disabled = false,
}: {
  icon: IconName;
  /** Required: icon-only controls need an accessible name. */
  label: string;
  onPress: () => void;
  tone?: 'ink' | 'primary' | 'danger';
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  const color =
    tone === 'primary' ? colors.primary : tone === 'danger' ? colors.dangerText : colors.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={4}
      onPress={() => {
        haptics.tap();
        onPress();
      }}
      style={({ pressed }) => [
        styles.base,
        {
          backgroundColor: pressed ? colors.neutralTint : 'transparent',
          opacity: disabled ? 0.5 : 1,
        },
      ]}
    >
      <Icon name={icon} size={sizes.iconLg} color={color} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    width: sizes.touch,
    height: sizes.touch,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
