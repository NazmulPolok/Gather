import { FlashList, type ViewToken } from '@shopify/flash-list';
import type { ReactElement } from 'react';
import { ActivityIndicator, RefreshControl, StyleSheet, View } from 'react-native';

import type { Post } from '@/api/types/feed';
import { Skeleton } from '@/components/ui/Skeleton';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

import { pickActiveVideo, useActiveVideo } from './activeVideo';
import { PostCard } from './PostCard';

const VIEWABILITY = { viewAreaCoveragePercentThreshold: 60 } as const;

function onViewable({ viewableItems }: { viewableItems: ViewToken<Post>[] }) {
  const visible = viewableItems
    .filter((v) => v.item)
    .map((v) => ({ id: (v.item as Post).id, hasVideo: !!(v.item as Post).videoUrl }));
  useActiveVideo.getState().set(pickActiveVideo(visible));
}

export function PostSkeleton() {
  return (
    <View style={styles.skeleton}>
      <View style={styles.row}>
        <Skeleton width={40} height={40} radius={20} />
        <View style={styles.col}>
          <Skeleton width="50%" height={14} />
          <Skeleton width="30%" height={12} />
        </View>
      </View>
      <Skeleton height={18} width="80%" />
      <Skeleton height={180} />
    </View>
  );
}

/** Shared infinite post list (feed, space, saved, profile). Pauses every video when the list unmounts. */
export function FeedList({
  posts,
  loading,
  refreshing,
  onRefresh,
  onEnd,
  fetchingMore,
  header,
  empty,
  onEdit,
}: {
  posts: Post[];
  loading: boolean;
  refreshing: boolean;
  onRefresh: () => void;
  onEnd?: () => void;
  fetchingMore?: boolean;
  header?: ReactElement;
  empty: ReactElement;
  onEdit?: (post: Post) => void;
}) {
  const { colors } = useTheme();
  if (loading) {
    return (
      <View>
        {header}
        <PostSkeleton />
        <PostSkeleton />
      </View>
    );
  }
  return (
    <FlashList
      data={posts}
      keyExtractor={(p) => String(p.id)}
      renderItem={({ item }) => <PostCard post={item} onEdit={onEdit} />}
      ListHeaderComponent={header}
      ListEmptyComponent={empty}
      ListFooterComponent={
        fetchingMore ? <ActivityIndicator style={styles.more} color={colors.primary} /> : null
      }
      onEndReached={onEnd}
      onEndReachedThreshold={0.6}
      onViewableItemsChanged={onViewable}
      viewabilityConfig={VIEWABILITY}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
      }
      getItemType={(p) => (p.videoUrl ? 'video' : p.imageUrl ? 'image' : 'text')}
      drawDistance={400}
    />
  );
}

const styles = StyleSheet.create({
  skeleton: { padding: spacing.md, gap: spacing.md },
  row: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  col: { flex: 1, gap: spacing.xs },
  more: { padding: spacing.lg },
});
