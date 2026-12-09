import { contrastRatio } from '@/lib/contrast';
import { darkColors, lightColors, type ColorTokens } from '@/theme/tokens';

const AA_TEXT = 4.5;
const AA_UI = 3;

// [foreground, background, minimum ratio]
const TEXT_PAIRS: [keyof ColorTokens, keyof ColorTokens, number][] = [
  ['ink', 'paper', AA_TEXT],
  ['ink', 'canvas', AA_TEXT],
  ['muted', 'paper', AA_TEXT],
  ['muted', 'canvas', AA_TEXT],
  ['muted', 'neutralTint', AA_TEXT],
  ['onPrimary', 'primaryStrong', AA_TEXT],
  ['onPrimary', 'dangerStrong', AA_TEXT],
  ['activeText', 'tint', AA_TEXT],
  ['dangerText', 'dangerTint', AA_TEXT],
  ['dangerText', 'paper', AA_TEXT],
  ['successText', 'successTint', AA_TEXT],
  ['warningText', 'warningTint', AA_TEXT],
  ['primary', 'paper', AA_UI],
  ['primary', 'canvas', AA_UI],
];

describe.each([
  ['light', lightColors],
  ['dark', darkColors],
] as const)('%s theme contrast (WCAG AA)', (_name, colors) => {
  it.each(TEXT_PAIRS)('%s on %s is at least %d:1', (fg, bg, min) => {
    expect(contrastRatio(colors[fg], colors[bg])).toBeGreaterThanOrEqual(min);
  });
});

describe('contrastRatio', () => {
  it('is 21 for black on white and 1 for identical colors', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#2563eb', '#2563eb')).toBeCloseTo(1, 5);
  });
});
