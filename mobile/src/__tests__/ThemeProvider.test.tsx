import { fireEvent, screen } from '@testing-library/react-native';
import * as ReactNative from 'react-native';
import { Pressable, Text } from 'react-native';

import { storage } from '@/lib/storage';
import {
  parsePreference,
  resolveScheme,
  useTheme,
  useThemePreference,
} from '@/theme/ThemeProvider';
import { darkColors, lightColors } from '@/theme/tokens';

import { renderWithTheme } from './utils';

function Probe() {
  const { scheme, colors } = useTheme();
  const { preference, setPreference } = useThemePreference();
  return (
    <>
      <Text testID="scheme">{scheme}</Text>
      <Text testID="canvas">{colors.canvas}</Text>
      <Text testID="pref">{preference}</Text>
      <Pressable testID="dark" onPress={() => setPreference('dark')} />
    </>
  );
}

describe('resolveScheme / parsePreference', () => {
  it('follows the system only when the preference is "system"', () => {
    expect(resolveScheme('system', 'dark')).toBe('dark');
    expect(resolveScheme('system', null)).toBe('light');
    expect(resolveScheme('light', 'dark')).toBe('light');
    expect(resolveScheme('dark', 'light')).toBe('dark');
  });

  it('falls back to "system" for unknown stored values', () => {
    expect(parsePreference(undefined)).toBe('system');
    expect(parsePreference('purple')).toBe('system');
    expect(parsePreference('dark')).toBe('dark');
  });
});

describe('ThemeProvider', () => {
  it('defaults to the system scheme and light tokens', async () => {
    await renderWithTheme(<Probe />);
    expect(screen.getByTestId('pref').props.children).toBe('system');
    expect(screen.getByTestId('canvas').props.children).toBe(lightColors.canvas);
  });

  it('switches to dark tokens and persists the preference', async () => {
    await renderWithTheme(<Probe />);
    await fireEvent.press(screen.getByTestId('dark'));
    expect(screen.getByTestId('scheme').props.children).toBe('dark');
    expect(screen.getByTestId('canvas').props.children).toBe(darkColors.canvas);
    expect(storage.getString('theme.preference')).toBe('dark');
  });

  it('reads the saved preference synchronously on first render', async () => {
    storage.setString('theme.preference', 'dark');
    await renderWithTheme(<Probe />);
    expect(screen.getByTestId('scheme').props.children).toBe('dark');
  });

  it('follows the OS scheme while the preference is "system", and ignores it otherwise', async () => {
    const spy = jest.spyOn(ReactNative, 'useColorScheme').mockReturnValue('dark');
    await renderWithTheme(<Probe />);
    expect(screen.getByTestId('scheme').props.children).toBe('dark');
    spy.mockReturnValue('light');
    await renderWithTheme(<Probe />);
    expect(screen.getAllByTestId('scheme').at(-1)?.props.children).toBe('light');
    spy.mockRestore();
  });

  it('keeps an explicit light preference even when the OS is dark', async () => {
    storage.setString('theme.preference', 'light');
    const spy = jest.spyOn(ReactNative, 'useColorScheme').mockReturnValue('dark');
    await renderWithTheme(<Probe />);
    expect(screen.getByTestId('scheme').props.children).toBe('light');
    spy.mockRestore();
  });
});
