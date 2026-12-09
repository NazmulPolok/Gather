import { useRouter } from 'expo-router';
import { ScrollView } from 'react-native';

import { userMessage } from '@/api/errors';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { EmptyState, ErrorState } from '@/components/ui/EmptyState';
import { PersonRow } from '@/features/social/PersonRow';
import { useBlocked } from '@/features/social/queries';

export default function BlockedUsersScreen() {
  const router = useRouter();
  const blocked = useBlocked();
  return (
    <Screen edges={['top']}>
      <ScreenHeader title="Blocked users" onBack={() => router.back()} />
      {blocked.isError ? (
        <ErrorState message={userMessage(blocked.error)} onRetry={() => void blocked.refetch()} />
      ) : (blocked.data ?? []).length === 0 && !blocked.isPending ? (
        <EmptyState
          icon="ban"
          title="No blocked users"
          message="People you block can't message you and won't see your activity."
        />
      ) : (
        <ScrollView>
          {(blocked.data ?? []).map((u) => (
            <PersonRow
              key={u.id}
              person={{
                id: u.id,
                username: u.username,
                name: `${u.firstName} ${u.lastName}`.trim(),
                avatarUrl: u.avatarUrl,
              }}
              status="blocked"
            />
          ))}
        </ScrollView>
      )}
    </Screen>
  );
}
