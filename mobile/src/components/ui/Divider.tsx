import { View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { sizes } from '@/theme/tokens';

export function Divider({ inset = 0 }: { inset?: number }) {
  const { colors } = useTheme();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no"
      style={{ height: sizes.borderWidth, backgroundColor: colors.line, marginLeft: inset }}
    />
  );
}
