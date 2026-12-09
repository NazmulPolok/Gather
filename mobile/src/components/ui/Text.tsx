import { Text as RNText, type TextProps as RNTextProps } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { fontFamilies, fontWeights, typeScale, type TypeVariant } from '@/theme/tokens';

export type TextTone = 'ink' | 'muted' | 'primary' | 'danger' | 'success' | 'onPrimary';

export type TextProps = RNTextProps & {
  variant?: TypeVariant;
  tone?: TextTone;
  weight?: keyof typeof fontWeights;
  /** Headings use Manrope; body uses the system font. */
  heading?: boolean;
  /** Cap font scaling for chrome (tab labels, badges). */
  fixedScale?: boolean;
};

const CHROME_MAX_SCALE = 1.3;

export function Text({
  variant = 'body',
  tone = 'ink',
  weight = 'regular',
  heading = false,
  fixedScale = false,
  style,
  ...rest
}: TextProps) {
  const { colors } = useTheme();
  const color = {
    ink: colors.ink,
    muted: colors.muted,
    primary: colors.activeText,
    danger: colors.dangerText,
    success: colors.successText,
    onPrimary: colors.onPrimary,
  }[tone];
  const family = heading
    ? weight === 'bold' || weight === 'semibold'
      ? fontFamilies.heading
      : fontFamilies.headingMedium
    : undefined;
  return (
    <RNText
      maxFontSizeMultiplier={fixedScale ? CHROME_MAX_SCALE : undefined}
      style={[
        typeScale[variant],
        { color, fontWeight: family ? undefined : fontWeights[weight], fontFamily: family },
        style,
      ]}
      {...rest}
    />
  );
}
