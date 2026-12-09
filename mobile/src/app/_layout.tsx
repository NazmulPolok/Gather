import {
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/manrope';
import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import Constants from 'expo-constants';
import { Stack, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { queryClient, wireQueryLifecycle } from '@/api/queryClient';
import { startSession } from '@/auth/session';
import { routeGuard, useSessionStore } from '@/auth/sessionStore';
import { Screen } from '@/components/layout/Screen';
import { ErrorState } from '@/components/ui/EmptyState';
import { ToastProvider } from '@/components/ui/Toast';
import { storage } from '@/lib/storage';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';

// Keep the splash screen up until fonts and the saved session are known. The theme preference is read
// synchronously from MMKV inside ThemeProvider, so the first painted frame already has the right theme.
void SplashScreen.preventAutoHideAsync();

const persister = createSyncStoragePersister({
  storage: {
    getItem: (key) => storage.getString(key) ?? null,
    setItem: (key, value) => storage.setString(key, value),
    removeItem: (key) => storage.remove(key),
  },
});
const CACHE_BUSTER = Constants.expoConfig?.version ?? '0';

/** Last-resort screen for render errors. Self-contained: it renders outside the layout's providers. */
export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <Screen>
          <ErrorState
            title="Something went wrong"
            message="The app hit an unexpected problem."
            onRetry={() => void retry()}
          />
        </Screen>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function ThemedStack() {
  const { scheme, colors } = useTheme();
  const status = useSessionStore((s) => s.status);
  const { showApp, showAuth } = routeGuard(status);
  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.canvas } }}
      >
        <Stack.Protected guard={showAuth}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
        <Stack.Protected guard={showApp}>
          <Stack.Screen name="(app)" />
        </Stack.Protected>
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Manrope_600SemiBold,
    Manrope_700Bold,
    Manrope_800ExtraBold,
  });
  const status = useSessionStore((s) => s.status);
  const ready = (fontsLoaded || fontError !== null) && routeGuard(status).ready;

  useEffect(() => {
    const stopSession = startSession();
    const stopLifecycle = wireQueryLifecycle();
    return () => {
      stopSession();
      stopLifecycle();
    };
  }, []);

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <KeyboardProvider>
          <ThemeProvider>
            <PersistQueryClientProvider
              client={queryClient}
              persistOptions={{
                persister,
                buster: CACHE_BUSTER,
                // Only queries that opt in (meta.persist) are written to disk.
                dehydrateOptions: {
                  shouldDehydrateQuery: (q) =>
                    q.meta?.persist === true && q.state.status === 'success',
                },
              }}
            >
              <ToastProvider>
                <ThemedStack />
              </ToastProvider>
            </PersistQueryClientProvider>
          </ThemeProvider>
        </KeyboardProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
