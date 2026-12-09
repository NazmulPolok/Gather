// Temporary Phase 1 connectivity screen. Removed in Phase 3.
import { Link } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';

import { checkHealth, type HealthResult } from '@/api/health';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { env } from '@/config/env';
import { spacing } from '@/theme/tokens';

export default function ConnectivityScreen() {
  const [result, setResult] = useState<HealthResult | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    void checkHealth().then((r) => {
      if (active) setResult(r);
    });
    return () => {
      active = false;
    };
  }, [attempt]);

  const retry = useCallback(() => {
    setResult(null);
    setAttempt((n) => n + 1);
  }, []);

  return (
    <Screen>
      <View style={styles.body}>
        <Text variant="headline" heading weight="bold">
          Gather
        </Text>
        <Text tone="muted">Platform: {Platform.OS}</Text>
        <Text tone="muted">API: {env.apiUrl}</Text>
        <View style={styles.status}>
          {result === null ? (
            <ActivityIndicator accessibilityLabel="Checking server" />
          ) : (
            <Text weight="semibold" tone={result.ok ? 'success' : 'danger'}>
              {result.ok ? `Backend OK (HTTP ${result.status})` : result.error}
            </Text>
          )}
        </View>
        <Button label="Retry" onPress={retry} />
        {__DEV__ ? (
          <Link href="/gallery">
            <Text tone="primary" weight="semibold">
              Open design gallery
            </Text>
          </Link>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1, padding: spacing.xxl, gap: spacing.md },
  status: { minHeight: 40, justifyContent: 'center' },
});
