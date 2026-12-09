import { Link, useRouter } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useSessionStore } from '@/auth/sessionStore';
import { TabScreen } from '@/components/layout/TabScreen';
import { Button } from '@/components/ui/Button';
import { ListRow } from '@/components/ui/ListRow';
import { Text } from '@/components/ui/Text';
import { IconTile } from '@/components/icons/IconTile';
import { ProfileHeader } from '@/features/social/ProfileHeader';
import { useFriendRequests, useProfile } from '@/features/social/queries';
import { Badge } from '@/components/ui/Badge';
import { spacing } from '@/theme/tokens';

export default function ProfileScreen() {
  const router = useRouter();
  const user = useSessionStore((s) => s.user);
  const profile = useProfile(user?.username ?? '');
  const requests = useFriendRequests();
  const incoming = (requests.data ?? []).filter((r) => r.direction === 'incoming').length;

  return (
    <TabScreen title="Profile">
      <ScrollView contentContainerStyle={styles.body}>
        {profile.data ? (
          <ProfileHeader profile={profile.data} />
        ) : user ? (
          <ProfileHeader
            profile={{
              id: user.id,
              username: user.username,
              firstName: user.firstName,
              lastName: user.lastName,
              nickname: user.nickname,
              avatarUrl: user.avatarUrl,
              createdAt: '',
              postCount: 0,
              totalUpvotes: 0,
              communityCount: 0,
            }}
          />
        ) : (
          <Text tone="muted" style={styles.center}>
            Loading your details...
          </Text>
        )}
        <View style={styles.actions}>
          <Button
            label="Edit profile"
            variant="secondary"
            fullWidth
            onPress={() => router.push('/edit-profile')}
          />
        </View>
        <ListRow
          title="Friends"
          leading={<IconTile name="users" size={36} />}
          trailing={incoming > 0 ? <Badge label={`${incoming} new`} /> : undefined}
          chevron
          onPress={() => router.push('/friends')}
        />
        <ListRow
          title="Saved posts"
          leading={<IconTile name="bookmark" size={36} />}
          chevron
          onPress={() => router.push('/saved')}
        />
        <ListRow
          title="Spaces"
          leading={<IconTile name="globe" size={36} />}
          chevron
          onPress={() => router.push('/spaces')}
        />
        <ListRow
          title="Settings"
          leading={<IconTile name="settings" size={36} />}
          chevron
          onPress={() => router.push('/settings')}
        />
        {__DEV__ ? (
          <Link href="/gallery" style={styles.dev}>
            <Text tone="primary" weight="semibold">
              Open design gallery
            </Text>
          </Link>
        ) : null}
      </ScrollView>
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  body: { paddingBottom: spacing.huge },
  center: { textAlign: 'center', padding: spacing.xl },
  actions: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
  dev: { padding: spacing.lg },
});
