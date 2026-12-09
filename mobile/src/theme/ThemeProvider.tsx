import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { storage } from '@/lib/storage';

import { darkColors, lightColors, type Theme } from './tokens';

export type ThemePreference = 'light' | 'dark' | 'system';

const PREFERENCE_KEY = 'theme.preference';
const PREFERENCES: readonly ThemePreference[] = ['light', 'dark', 'system'];

export function parsePreference(raw: string | undefined): ThemePreference {
  return PREFERENCES.find((p) => p === raw) ?? 'system';
}

export function resolveScheme(
  preference: ThemePreference,
  system: 'light' | 'dark' | null | undefined,
): 'light' | 'dark' {
  if (preference === 'system') return system === 'dark' ? 'dark' : 'light';
  return preference;
}

type ThemeContextValue = {
  theme: Theme;
  preference: ThemePreference;
  setPreference: (next: ThemePreference) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  // MMKV reads are synchronous, so the saved preference is known before the first paint.
  const [preference, setPreferenceState] = useState<ThemePreference>(() =>
    parsePreference(storage.getString(PREFERENCE_KEY)),
  );

  const setPreference = useCallback((next: ThemePreference) => {
    storage.setString(PREFERENCE_KEY, next);
    setPreferenceState(next);
  }, []);

  const scheme = resolveScheme(preference, system);
  const value = useMemo<ThemeContextValue>(
    () => ({
      theme: { scheme, colors: scheme === 'dark' ? darkColors : lightColors },
      preference,
      setPreference,
    }),
    [scheme, preference, setPreference],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

function useThemeContext(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside <ThemeProvider>');
  return ctx;
}

export function useTheme(): Theme {
  return useThemeContext().theme;
}

export function useThemePreference(): Pick<ThemeContextValue, 'preference' | 'setPreference'> {
  const { preference, setPreference } = useThemeContext();
  return { preference, setPreference };
}

/** Memoizes a style factory per theme so styles are not rebuilt on every render. */
export function useThemedStyles<T>(factory: (theme: Theme) => T): T {
  const theme = useTheme();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- factories are module-level and stable by contract
  return useMemo(() => factory(theme), [theme]);
}
