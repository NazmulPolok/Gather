// Single source of truth for design values. Ported from the web app
// (frontend/src/styles/base-chat.css :root and :root[data-theme="dark"]).
// No color, spacing, radius or font size may be hard-coded outside this file.

export type ColorTokens = {
  /** Page background behind cards. */
  canvas: string;
  /** Card and sheet surface. */
  paper: string;
  /** Raised or input surface. */
  surface: string;
  line: string;
  ink: string;
  muted: string;
  /** Brand color for icons, links and accents. */
  primary: string;
  /** Brand fill behind white text (meets WCAG AA with `onPrimary`). */
  primaryStrong: string;
  onPrimary: string;
  tint: string;
  tintBorder: string;
  /** Text and icons on `tint`. */
  activeText: string;
  danger: string;
  dangerStrong: string;
  dangerText: string;
  dangerTint: string;
  success: string;
  successText: string;
  successTint: string;
  warning: string;
  warningText: string;
  warningTint: string;
  neutralTint: string;
  overlay: string;
  skeleton: string;
  skeletonHighlight: string;
};

export const lightColors: ColorTokens = {
  canvas: '#f8fafc',
  paper: '#ffffff',
  surface: '#ffffff',
  line: '#e2e8f0',
  ink: '#0f172a',
  muted: '#5f6f86',
  primary: '#2563eb',
  primaryStrong: '#2563eb',
  onPrimary: '#ffffff',
  tint: '#eff6ff',
  tintBorder: '#bfdbfe',
  activeText: '#1d4ed8',
  danger: '#ef4444',
  dangerStrong: '#dc2626',
  dangerText: '#b91c1c',
  dangerTint: '#fef2f2',
  success: '#16a34a',
  successText: '#166534',
  successTint: '#f0fdf4',
  warning: '#d97706',
  warningText: '#92400e',
  warningTint: '#fffbeb',
  neutralTint: '#f1f5f9',
  overlay: 'rgba(15, 23, 42, 0.45)',
  skeleton: '#e2e8f0',
  skeletonHighlight: '#f1f5f9',
};

export const darkColors: ColorTokens = {
  canvas: '#080c14',
  paper: '#111726',
  surface: '#161c2a',
  line: '#1e293b',
  ink: '#f1f5f9',
  muted: '#94a3b8',
  primary: '#3b82f6',
  primaryStrong: '#2563eb',
  onPrimary: '#ffffff',
  tint: '#13203a',
  tintBorder: '#1e3a8a',
  activeText: '#93c5fd',
  danger: '#ef4444',
  dangerStrong: '#dc2626',
  dangerText: '#fca5a5',
  dangerTint: '#2a1519',
  success: '#22c55e',
  successText: '#86efac',
  successTint: '#12261a',
  warning: '#f59e0b',
  warningText: '#fcd34d',
  warningTint: '#2a2010',
  neutralTint: '#1a2233',
  overlay: 'rgba(0, 0, 0, 0.6)',
  skeleton: '#1e293b',
  skeletonHighlight: '#273449',
};

/** 4-pt spacing scale. */
export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 48,
} as const;

export const radii = { sm: 8, md: 12, lg: 16, xl: 20, pill: 999 } as const;

export const typeScale = {
  caption: { fontSize: 12, lineHeight: 16 },
  footnote: { fontSize: 13, lineHeight: 18 },
  body: { fontSize: 15, lineHeight: 22 },
  bodyLarge: { fontSize: 17, lineHeight: 24 },
  title: { fontSize: 20, lineHeight: 26 },
  headline: { fontSize: 24, lineHeight: 30 },
  display: { fontSize: 32, lineHeight: 38 },
} as const;

export type TypeVariant = keyof typeof typeScale;

export const fontFamilies = {
  heading: 'Manrope_700Bold',
  headingExtra: 'Manrope_800ExtraBold',
  headingMedium: 'Manrope_600SemiBold',
} as const;

export const fontWeights = { regular: '400', medium: '500', semibold: '600', bold: '700' } as const;

export const motion = { fast: 120, base: 200, slow: 320, skeletonLoop: 1200 } as const;

export const sizes = {
  /** Minimum touch target: 48 dp (Android) is also >= 44 pt (iOS). */
  touch: 48,
  iconSm: 16,
  iconMd: 20,
  iconLg: 24,
  iconStrokeWidth: 1.75,
  avatarSm: 32,
  avatarMd: 44,
  avatarLg: 64,
  inputHeight: 48,
  buttonSm: 40,
  buttonMd: 48,
  buttonLg: 56,
  tabBarHeight: 60,
  maxContentWidth: 640,
  sheetMaxHeightRatio: 0.9,
  borderWidth: 1,
  tileRatio: 0.3,
} as const;

/** Elevation presets. iOS uses shadow*, Android uses elevation. */
export const elevation = {
  none: { shadowOpacity: 0, elevation: 0 },
  card: {
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 1,
  },
  raised: {
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 6,
  },
} as const;

/** Reaction badge fills (from frontend/src/feed/feedData.ts REACTIONS). */
export const reactionColors = {
  like: '#1877f2',
  love: '#e41e3f',
  care: '#e9a21b',
  haha: '#e9a21b',
  wow: '#e9a21b',
  sad: '#e9a21b',
  angry: '#e96630',
} as const;

/** Fixed (theme-independent) colors for media surfaces and badge glyphs. */
export const fixedColors = { white: '#ffffff', mediaBackdrop: '#000000' } as const;

export type ReactionType = keyof typeof reactionColors;

export type Theme = {
  scheme: 'light' | 'dark';
  colors: ColorTokens;
};
