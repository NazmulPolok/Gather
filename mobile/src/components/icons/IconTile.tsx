import { View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { radii, type ColorTokens } from '@/theme/tokens';

import { Icon, type IconName } from './Icon';

export type Tone = 'brand' | 'danger' | 'success' | 'warning' | 'neutral';

export function toneColors(colors: ColorTokens, tone: Tone): { bg: string; fg: string } {
  switch (tone) {
    case 'brand':
      return { bg: colors.tint, fg: colors.activeText };
    case 'danger':
      return { bg: colors.dangerTint, fg: colors.dangerText };
    case 'success':
      return { bg: colors.successTint, fg: colors.successText };
    case 'warning':
      return { bg: colors.warningTint, fg: colors.warningText };
    case 'neutral':
      return { bg: colors.neutralTint, fg: colors.muted };
  }
}

/** Monochrome icon inside a softly tinted squircle (the standard colored-emphasis treatment). */
export function IconTile({
  name,
  tone = 'brand',
  size = 40,
  shape = 'squircle',
}: {
  name: IconName;
  tone?: Tone;
  size?: number;
  shape?: 'squircle' | 'circle';
}) {
  const { colors } = useTheme();
  const { bg, fg } = toneColors(colors, tone);
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={{
        width: size,
        height: size,
        borderRadius: shape === 'circle' ? radii.pill : size * 0.32,
        backgroundColor: bg,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon name={name} size={Math.round(size * 0.5)} color={fg} />
    </View>
  );
}
