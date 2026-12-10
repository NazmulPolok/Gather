import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { userMessage } from '@/api/errors';
import type { FeedSort } from '@/api/types/feed';
import { TabScreen } from '@/components/layout/TabScreen';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { EmptyState, ErrorState } from '@/components/ui/EmptyState';
import { SearchBar } from '@/components/ui/SearchBar';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Skeleton } from '@/components/ui/Skeleton';
import { Text } from '@/components/ui/Text';
import { useCommunities } from '@/features/feed/queries';
import { PlaylistSheet } from '@/features/watch/PlaylistSheet';
import { useSubscriptions, useWatchFeed } from '@/features/watch/queries';
import { VideoCard } from '@/features/watch/VideoCard';
import { filterVideos } from '@/features/watch/watchLogic';
import { spacing } from '@/theme/tokens';

const SORTS = [
  { value: 'new', label: 'Recent' },
  { value: 'top', label: 'Most liked' },
] as const;

export default function WatchScreen() {
  const router = useRouter();
  const [sort, setSort] = useState<FeedSort>('new');
  const [query, setQuery] = useState('');
  const [playlistFor, setPlaylistFor] = useState<number | null>(null);
  const feed = useWatchFeed(sort);
  const subs = useSubscriptions();
  const communities = useCommunities();

  const shown = useMemo(() => filterVideos(feed.videos, query), [feed.videos, query]);
  const mine = (communities.data ?? []).filter((c) => c.isAdmin);
  const subscribed = (subs.data ?? [])
    .map((s) => (communities.data ?? []).find((c) => c.slug === s.slug))
    .filter((c) => !!c);

  const header = (
    <View style={styles.header}>
      <SearchBar value={query} onChangeText={setQuery} placeholder="Search loaded videos" />
      <View style={styles.row}>
        <Button
          label="Library"
          icon="bookmark"
          size="sm"
          variant="secondary"
          onPress={() => router.push('/watch/library')}
        />
        {mine.length > 0 ? (
          <Button
            label="Studio"
            icon="video"
            size="sm"
            variant="secondary"
            onPress={() => router.push('/watch/studio')}
          />
        ) : (
          <Button
            label="Create channel"
            icon="plus"
            size="sm"
            variant="secondary"
            onPress={() => router.push('/watch/create-channel')}
          />
        )}
      </View>
      {subscribed.length > 0 ? (
        <View style={styles.subs}>
          <Text variant="footnote" tone="muted" weight="semibold">
            Subscriptions
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {subscribed.map((c) =>
              c ? (
                <Chip
                  key={c.slug}
                  label={c.name}
                  onPress={() =>
                    router.push({ pathname: '/watch/channel/[slug]', params: { slug: c.slug } })
                  }
                />
              ) : null,
            )}
          </ScrollView>
        </View>
      ) : null}
      <SegmentedControl segments={SORTS} value={sort} onChange={setSort} />
    </View>
  );

  return (
    <TabScreen title="Watch">
      {feed.isError && feed.videos.length === 0 ? (
        <ErrorState message={userMessage(feed.error)} onRetry={() => void feed.refetch()} />
      ) : feed.isPending ? (
        <View style={styles.header}>
          <Skeleton height={190} />
          <Skeleton height={20} width="70%" />
          <Skeleton height={190} />
        </View>
      ) : (
        <FlatList
          data={shown}
          keyExtractor={(v) => String(v.id)}
          ListHeaderComponent={header}
          renderItem={({ item }) => <VideoCard video={item} onAddToPlaylist={setPlaylistFor} />}
          onEndReached={() => {
            if (feed.hasNextPage && !feed.isFetchingNextPage) void feed.fetchNextPage();
          }}
          onEndReachedThreshold={0.6}
          refreshControl={
            <RefreshControl
              refreshing={feed.isRefetching && !feed.isFetchingNextPage}
              onRefresh={() => void feed.refetch()}
            />
          }
          ListEmptyComponent={
            query.trim() ? (
              <EmptyState
                icon="search"
                title="No matching videos"
                message="Search looks through the videos already loaded. Scroll to load more."
              />
            ) : (
              <EmptyState
                icon="play"
                title="No videos yet"
                message="Videos uploaded to channels appear here."
                actionLabel={mine.length > 0 ? 'Upload a video' : 'Create a channel'}
                onAction={() => router.push(mine.length > 0 ? '/watch/upload' : '/watch/create-channel')}
              />
            )
          }
          ListFooterComponent={
            feed.isFetchingNextPage ? <Skeleton height={60} style={styles.footer} /> : undefined
          }
        />
      )}
      <PlaylistSheet postId={playlistFor} onClose={() => setPlaylistFor(null)} />
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  header: { padding: spacing.md, gap: spacing.md },
  row: { flexDirection: 'row', gap: spacing.sm },
  subs: { gap: spacing.xs },
  chips: { gap: spacing.sm },
  footer: { margin: spacing.md },
});
