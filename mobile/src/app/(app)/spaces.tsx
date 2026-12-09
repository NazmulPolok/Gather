import { useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, View } from 'react-native';

import { userMessage } from '@/api/errors';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState } from '@/components/ui/EmptyState';
import { SearchBar } from '@/components/ui/SearchBar';
import { Skeleton } from '@/components/ui/Skeleton';
import { CommunityRow } from '@/features/feed/CommunityRow';
import { useCommunities } from '@/features/feed/queries';
import { spacing } from '@/theme/tokens';

export default function SpacesScreen() {
  const router = useRouter();
  const spaces = useCommunities();
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const list = (spaces.data ?? []).filter(
    (c) => !q || c.name.toLowerCase().includes(q) || c.slug.includes(q),
  );

  return (
    <Screen edges={['top']}>
      <ScreenHeader
        title="Spaces"
        onBack={() => router.back()}
        trailing={
          <Button
            label="Create"
            size="sm"
            icon="plus"
            onPress={() => router.push('/create-space')}
          />
        }
      />
      <View style={{ padding: spacing.md }}>
        <SearchBar value={query} onChangeText={setQuery} placeholder="Search spaces" />
      </View>
      {spaces.isError ? (
        <ErrorState message={userMessage(spaces.error)} onRetry={() => void spaces.refetch()} />
      ) : spaces.isPending ? (
        <View style={{ padding: spacing.lg, gap: spacing.md }}>
          <Skeleton height={44} />
          <Skeleton height={44} />
          <Skeleton height={44} />
        </View>
      ) : (
        <FlatList
          data={list}
          keyExtractor={(c) => String(c.id)}
          renderItem={({ item }) => <CommunityRow community={item} />}
          refreshing={spaces.isRefetching}
          onRefresh={() => void spaces.refetch()}
          ListEmptyComponent={
            <EmptyState
              icon="users"
              title={q ? 'No spaces match' : 'No spaces yet'}
              message={q ? 'Try a different name.' : 'Create the first one.'}
              actionLabel="Create a space"
              onAction={() => router.push('/create-space')}
            />
          }
        />
      )}
    </Screen>
  );
}
