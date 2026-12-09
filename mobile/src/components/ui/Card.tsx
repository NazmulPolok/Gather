import { View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { elevation, radii, sizes, spacing } from '@/theme/tokens';

export function Card({
  children,
  padded = true,
  style,
}: {
  children: React.ReactNode;
  padded?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors, scheme } = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: colors.paper,
          borderRadius: radii.lg,
          borderWidth: sizes.borderWidth,
          borderColor: colors.line,
          padding: padded ? spacing.lg : 0,
          overflow: 'hidden',
        },
        scheme === 'light' ? elevation.card : elevation.none,
        style,
      ]}
    >
      {children}
    </View>
  );
}
