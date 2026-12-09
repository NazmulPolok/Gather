import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { userMessage } from '@/api/errors';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { EmptyState, ErrorState } from '@/components/ui/EmptyState';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Text } from '@/components/ui/Text';
import { PersonRow } from '@/features/social/PersonRow';
import { useFriendRequests, useFriends, useRecommendations } from '@/features/social/queries';
import { spacing } from '@/theme/tokens';

type Tab = 'friends' | 'requests' | 'suggestions';
const TABS = [
  { value: 'friends', label: 'Friends' },
  { value: 'requests', label: 'Requests' },
  { value: 'suggestions', label: 'Suggestions' },
] as const;

export default function FriendsScreen() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('friends');
  const friends = useFriends();
  const requests = useFriendRequests();
  const suggestions = useRecommendations();

  const incoming = (requests.data ?? []).filter((r) => r.direction === 'incoming');
  const outgoing = (requests.data ?? []).filter((r) => r.direction === 'outgoing');

  return (
    <Screen edges={['top']}>
      <ScreenHeader title="Friends" onBack={() => router.back()} />
      <View style={styles.pad}>
        <SegmentedControl segments={TABS} value={tab} onChange={setTab} />
      </View>
      <ScrollView contentContainerStyle={styles.list}>
        {tab === 'friends' ? (
          friends.isError && !friends.data ? (
            <ErrorState
              message={userMessage(friends.error)}
              onRetry={() => void friends.refetch()}
            />
          ) : (friends.data ?? []).length === 0 && !friends.isPending ? (
            <EmptyState
              icon="users"
              title="No friends yet"
              message="Search for people to send a request."
              actionLabel="Search"
              onAction={() => router.push('/search')}
            />
          ) : (
            (friends.data ?? []).map((f) => (
              <PersonRow
                key={f.id}
                person={{
                  id: f.id,
                  username: f.username,
                  name: `${f.firstName} ${f.lastName}`.trim(),
                  avatarUrl: f.avatarUrl,
                }}
                status="friends"
              />
            ))
          )
        ) : null}

        {tab === 'requests' ? (
          requests.isError && !requests.data ? (
            <ErrorState
              message={userMessage(requests.error)}
              onRetry={() => void requests.refetch()}
            />
          ) : incoming.length + outgoing.length === 0 && !requests.isPending ? (
            <EmptyState
              icon="user"
              title="No pending requests"
              message="Requests you send and receive show up here."
            />
          ) : (
            <>
              {incoming.length > 0 ? (
                <Text weight="semibold" style={styles.heading}>
                  Received
                </Text>
              ) : null}
              {incoming.map((r) => (
                <PersonRow
                  key={r.id}
                  person={{
                    id: r.userId,
                    username: r.username,
                    name: r.name,
                    avatarUrl: r.avatarUrl,
                  }}
                  status="pending_received"
                />
              ))}
              {outgoing.length > 0 ? (
                <Text weight="semibold" style={styles.heading}>
                  Sent
                </Text>
              ) : null}
              {outgoing.map((r) => (
                <PersonRow
                  key={r.id}
                  person={{
                    id: r.userId,
                    username: r.username,
                    name: r.name,
                    avatarUrl: r.avatarUrl,
                  }}
                  status="pending_sent"
                />
              ))}
            </>
          )
        ) : null}

        {tab === 'suggestions' ? (
          (suggestions.data ?? []).length === 0 && !suggestions.isPending ? (
            <EmptyState
              icon="users"
              title="No suggestions yet"
              message="People you may know are friends of your friends. Add a few friends and they will appear here."
            />
          ) : (
            (suggestions.data ?? []).map((s) => (
              <PersonRow
                key={s.id}
                person={{
                  id: s.id,
                  username: s.username,
                  name: `${s.firstName} ${s.lastName}`.trim(),
                  avatarUrl: s.avatarUrl,
                }}
                status="none"
                subtitle={
                  s.mutualFriendsCount > 0
                    ? `${s.mutualFriendsCount} mutual friend${s.mutualFriendsCount === 1 ? '' : 's'}`
                    : undefined
                }
              />
            ))
          )
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
  list: { paddingBottom: spacing.huge },
  heading: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },
});
