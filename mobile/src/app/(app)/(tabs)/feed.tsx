import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { userMessage } from '@/api/errors';
import type { FeedScope, FeedSort } from '@/api/types/feed';
import { TabScreen } from '@/components/layout/TabScreen';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { EmptyState, ErrorState } from '@/components/ui/EmptyState';
import { FeedList } from '@/features/feed/FeedList';
import { useFeed } from '@/features/feed/queries';
import { spacing } from '@/theme/tokens';

const SCOPES: { value: FeedScope; label: string }[] = [
  { value: 'all', label: 'For you' },
  { value: 'following', label: 'My spaces' },
  { value: 'favorites', label: 'Saved' },
];
const SORTS: { value: FeedSort; label: string }[] = [
  { value: 'new', label: 'Recent' },
  { value: 'top', label: 'Top' },
];

export default function FeedScreen() {
  const router = useRouter();
  const [scope, setScope] = useState<FeedScope>('all');
  const [sort, setSort] = useState<FeedSort>('new');
  const feed = useFeed(scope, sort);

  const filters = (
    <View style={styles.filters}>
      {SCOPES.map((s) => (
        <Chip
          key={s.value}
          label={s.label}
          selected={scope === s.value}
          onPress={() => setScope(s.value)}
        />
      ))}
      <View style={styles.sep} />
      {SORTS.map((s) => (
        <Chip
          key={s.value}
          label={s.label}
          selected={sort === s.value}
          onPress={() => setSort(s.value)}
        />
      ))}
    </View>
  );

  return (
    <TabScreen title="News Feed">
      {feed.isError && feed.posts.length === 0 ? (
        <>
          {filters}
          <ErrorState message={userMessage(feed.error)} onRetry={() => void feed.refetch()} />
        </>
      ) : (
        <FeedList
          posts={feed.posts}
          loading={feed.isPending}
          refreshing={feed.isRefetching && !feed.isFetchingNextPage}
          onRefresh={() => void feed.refetch()}
          onEnd={() => feed.hasNextPage && !feed.isFetchingNextPage && void feed.fetchNextPage()}
          fetchingMore={feed.isFetchingNextPage}
          header={filters}
          empty={
            <EmptyState
              icon="news"
              title={
                scope === 'favorites'
                  ? 'Nothing saved yet'
                  : scope === 'following'
                    ? 'No spaces joined yet'
                    : 'No posts yet'
              }
              message={
                scope === 'following'
                  ? 'Join a space to see its posts here.'
                  : scope === 'favorites'
                    ? 'Tap the bookmark on a post to keep it here.'
                    : 'Be the first to post, or find spaces to follow.'
              }
              actionLabel={scope === 'following' ? 'Find spaces' : 'Create a post'}
              onAction={() => router.push(scope === 'following' ? '/spaces' : '/compose')}
            />
          }
        />
      )}
      <View style={styles.fab} pointerEvents="box-none">
        <Button label="Post" onPress={() => router.push('/compose')} />
      </View>
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  filters: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    padding: spacing.md,
    alignItems: 'center',
  },
  sep: { width: spacing.md },
  fab: { position: 'absolute', right: spacing.lg, bottom: spacing.lg },
});
