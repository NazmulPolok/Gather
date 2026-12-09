import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { userMessage } from '@/api/errors';
import { queryKeys } from '@/api/queryKeys';
import type { SearchUser } from '@/api/types/social';
import { chatApi } from '@/auth/session';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { EmptyState } from '@/components/ui/EmptyState';
import { SearchBar } from '@/components/ui/SearchBar';
import { Text } from '@/components/ui/Text';
import { PersonRow } from '@/features/social/PersonRow';
import { filterPeople, mergeSearch, useFriends } from '@/features/social/queries';
import { spacing } from '@/theme/tokens';

const DEBOUNCE_MS = 300;

function useDebounced(value: string, ms: number): string {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return debounced;
}

export default function SearchScreen() {
  const router = useRouter();
  const [text, setText] = useState('');
  const term = useDebounced(text.trim(), DEBOUNCE_MS);
  const friends = useFriends();

  // Instant results come from the cached friends list; the server adds everyone else.
  const local: SearchUser[] = filterPeople(friends.data ?? [], text).map((p) => ({
    ...p,
    friendStatus: 'friends',
  }));
  const remote = useQuery({
    queryKey: queryKeys.userSearch(term),
    queryFn: async (): Promise<SearchUser[]> =>
      (await chatApi.searchUsers(term)).map((u) => ({
        id: u.id,
        username: u.username,
        firstName: u.firstName,
        lastName: u.lastName,
        nickname: null,
        avatarUrl: u.avatarUrl,
        mutualFriendsCount: 0,
        friendStatus:
          (['friends', 'pending_sent', 'pending_received', 'blocked', 'self'] as const).find(
            (s) => s === u.friendStatus,
          ) ?? 'none',
      })),
    enabled: term.replace(/^@/, '').length >= 2,
  });

  const results = mergeSearch(local, remote.data ?? []);
  const searching = term.length >= 2 && remote.isFetching;

  return (
    <Screen edges={['top']} keyboard>
      <ScreenHeader title="Search" onBack={() => router.back()} />
      <SearchBar value={text} onChangeText={setText} placeholder="Name or @username" autoFocus />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.list}>
        {text.trim().length === 0 ? (
          <EmptyState icon="search" title="Find people" message="Search by name or @username." />
        ) : (
          <>
            {results.map((u) => (
              <PersonRow
                key={u.id}
                person={{
                  id: u.id,
                  username: u.username,
                  name: `${u.firstName} ${u.lastName}`.trim(),
                  avatarUrl: u.avatarUrl,
                }}
                status={u.friendStatus}
              />
            ))}
            {searching ? (
              <Text tone="muted" style={styles.note}>
                Searching...
              </Text>
            ) : null}
            {remote.isError && results.length === 0 ? (
              <Text tone="danger" style={styles.note}>
                {userMessage(remote.error)}
              </Text>
            ) : null}
            {!searching && results.length === 0 && !remote.isError && term.length >= 2 ? (
              <EmptyState
                icon="users"
                title="No one found"
                message="Check the spelling and try again."
              />
            ) : null}
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { paddingVertical: spacing.sm },
  note: { padding: spacing.lg },
});
