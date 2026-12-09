import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import type { FriendStatus } from '@/api/types/social';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { ListRow } from '@/components/ui/ListRow';
import { spacing } from '@/theme/tokens';

import { useFriendAction } from './queries';

type Person = { id: number; username: string; name: string; avatarUrl: string | null };

/** One person with the inline action that fits their friendship state. Tapping the row opens the profile. */
export function PersonRow({
  person,
  status,
  subtitle,
}: {
  person: Person;
  status: FriendStatus;
  subtitle?: string;
}) {
  const router = useRouter();
  const act = useFriendAction();
  const run = (action: Parameters<typeof act.mutate>[0]['action']) =>
    act.mutate({ action, userId: person.id });
  const busy = act.isPending;

  const trailing =
    status === 'none' ? (
      <Button label="Add" size="sm" disabled={busy} onPress={() => run('add')} />
    ) : status === 'pending_sent' ? (
      <Button
        label="Cancel"
        size="sm"
        variant="secondary"
        disabled={busy}
        onPress={() => run('cancel')}
      />
    ) : status === 'pending_received' ? (
      <View style={styles.row}>
        <Button
          label="Decline"
          size="sm"
          variant="ghost"
          disabled={busy}
          onPress={() => run('decline')}
        />
        <Button label="Accept" size="sm" disabled={busy} onPress={() => run('accept')} />
      </View>
    ) : status === 'blocked' ? (
      <Button
        label="Unblock"
        size="sm"
        variant="secondary"
        disabled={busy}
        onPress={() => run('unblock')}
      />
    ) : undefined;

  return (
    <ListRow
      title={person.name || person.username}
      subtitle={subtitle ?? `@${person.username}`}
      leading={<Avatar name={person.name || person.username} uri={person.avatarUrl} size={44} />}
      trailing={trailing}
      onPress={() =>
        router.push({ pathname: '/u/[username]', params: { username: person.username } })
      }
    />
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', gap: spacing.xs } });
