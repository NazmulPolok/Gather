import { StyleSheet, View } from 'react-native';

import type { Profile } from '@/api/types/social';
import { Avatar } from '@/components/ui/Avatar';
import { Text } from '@/components/ui/Text';
import { spacing } from '@/theme/tokens';

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${value} ${label}`}>
      <Text weight="bold" variant="bodyLarge">
        {value}
      </Text>
      <Text variant="caption" tone="muted">
        {label}
      </Text>
    </View>
  );
}

export function ProfileHeader({ profile }: { profile: Profile }) {
  const name = `${profile.firstName} ${profile.lastName}`.trim();
  return (
    <View style={styles.wrap}>
      <Avatar name={name} uri={profile.avatarUrl} size={96} />
      <Text variant="title" heading weight="bold" style={styles.center}>
        {name}
      </Text>
      <Text tone="muted">
        @{profile.username}
        {profile.nickname ? ` · ${profile.nickname}` : ''}
      </Text>
      <View style={styles.stats}>
        <Stat value={profile.postCount} label="Posts" />
        <Stat value={profile.totalUpvotes} label="Upvotes" />
        <Stat value={profile.communityCount} label="Communities" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: spacing.sm, padding: spacing.xl },
  center: { textAlign: 'center' },
  stats: { flexDirection: 'row', gap: spacing.xxl, paddingTop: spacing.sm },
  stat: { alignItems: 'center' },
});
