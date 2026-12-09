import { Link } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { signOutAndClear } from '@/auth/session';
import { useSessionStore } from '@/auth/sessionStore';
import { TabScreen } from '@/components/layout/TabScreen';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { Text } from '@/components/ui/Text';
import { absoluteMediaUrl } from '@/api/media';
import { sizes, spacing } from '@/theme/tokens';

export default function ProfileScreen() {
  const user = useSessionStore((s) => s.user);
  const [confirming, setConfirming] = useState(false);
  const name = user ? `${user.firstName} ${user.lastName}` : 'Your account';

  return (
    <TabScreen title="Profile">
      <View style={styles.body}>
        <Card>
          <View style={styles.row}>
            <Avatar name={name} uri={absoluteMediaUrl(user?.avatarUrl)} size={sizes.avatarLg} />
            <View style={styles.identity}>
              <Text variant="title" heading weight="bold" numberOfLines={1}>
                {name}
              </Text>
              {user ? (
                <Text tone="muted" numberOfLines={1}>
                  @{user.username}
                </Text>
              ) : (
                <Text tone="muted">Loading your details…</Text>
              )}
            </View>
          </View>
        </Card>
        <Button
          label="Sign out"
          variant="secondary"
          icon="log-out"
          fullWidth
          onPress={() => setConfirming(true)}
        />
        {__DEV__ ? (
          <Link href="/gallery">
            <Text tone="primary" weight="semibold">
              Open design gallery
            </Text>
          </Link>
        ) : null}
      </View>
      <ConfirmSheet
        visible={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          void signOutAndClear();
        }}
        title="Sign out?"
        message="You will need to sign in again to use Gather on this device."
        confirmLabel="Sign out"
        destructive
      />
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  body: { padding: spacing.lg, gap: spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  identity: { flex: 1, gap: spacing.xs },
});
