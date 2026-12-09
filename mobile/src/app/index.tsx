// Temporary Phase 1 connectivity screen. Removed in Phase 3.
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { checkHealth, type HealthResult } from '@/api/health';
import { env } from '@/config/env';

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
    <SafeAreaView style={styles.root}>
      <Text style={styles.title}>Gather</Text>
      <Text style={styles.line}>Platform: {Platform.OS}</Text>
      <Text style={styles.line}>API: {env.apiUrl}</Text>
      <View style={styles.status}>
        {result === null ? (
          <ActivityIndicator accessibilityLabel="Checking server" />
        ) : (
          <Text style={[styles.badge, result.ok ? styles.ok : styles.fail]}>
            {result.ok ? `Backend OK (HTTP ${result.status})` : result.error}
          </Text>
        )}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Retry"
        onPress={retry}
        style={styles.button}
      >
        <Text style={styles.buttonText}>Retry</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, padding: 24, gap: 12, backgroundColor: '#ffffff' },
  title: { fontSize: 28, fontWeight: '700', color: '#0f172a' },
  line: { fontSize: 15, color: '#475569' },
  status: { minHeight: 40, justifyContent: 'center' },
  badge: { fontSize: 16, fontWeight: '600' },
  ok: { color: '#15803d' },
  fail: { color: '#ef4444' },
  button: {
    alignSelf: 'flex-start',
    backgroundColor: '#2563eb',
    borderRadius: 12,
    paddingHorizontal: 20,
    paddingVertical: 12,
    minHeight: 48,
    justifyContent: 'center',
  },
  buttonText: { color: '#ffffff', fontWeight: '600' },
});
