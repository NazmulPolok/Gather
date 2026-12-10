import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { userMessage } from '@/api/errors';
import { absoluteMediaUrl } from '@/api/media';
import type { Community, Post } from '@/api/types/feed';
import { useSessionStore } from '@/auth/sessionStore';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { EmptyState, ErrorState } from '@/components/ui/EmptyState';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Skeleton } from '@/components/ui/Skeleton';
import { Text } from '@/components/ui/Text';
import { useCommunities } from '@/features/feed/queries';
import { BarChart } from '@/features/watch/BarChart';
import { PlaylistSheet } from '@/features/watch/PlaylistSheet';
import { useAnalytics, useChannelVideos, useDeleteVideo } from '@/features/watch/queries';
import { VideoCard } from '@/features/watch/VideoCard';
import { canDeleteVideo, canEditVideo, formatCount } from '@/features/watch/watchLogic';
import { useTheme } from '@/theme/ThemeProvider';
import { radii, spacing } from '@/theme/tokens';

type Tab = 'overview' | 'content';
const TABS = [
  { value: 'overview', label: 'Overview' },
  { value: 'content', label: 'Content' },
] as const;

function Kpi({ label, value }: { label: string; value: number }) {
  const { colors } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${value}`}
      style={[styles.kpi, { backgroundColor: colors.paper, borderColor: colors.line }]}
    >
      <Text variant="headline" weight="bold">
        {formatCount(value)}
      </Text>
      <Text variant="caption" tone="muted">
        {label}
      </Text>
    </View>
  );
}

function Overview() {
  const analytics = useAnalytics(true);
  if (analytics.isPending)
    return (
      <View style={styles.pad}>
        <Skeleton height={80} />
        <Skeleton height={160} />
      </View>
    );
  if (analytics.isError)
    return <ErrorState message={userMessage(analytics.error)} onRetry={() => void analytics.refetch()} />;
  const a = analytics.data;
  return (
    <View style={styles.pad}>
      <View style={styles.kpis}>
        <Kpi label="Views" value={a.totalViews} />
        <Kpi label="Likes" value={a.totalLikes} />
        <Kpi label="Comments" value={a.totalComments} />
        <Kpi label="Subscribers" value={a.totalSubscribers} />
        <Kpi label="Videos" value={a.totalVideos} />
        <Kpi label="Channels" value={a.channelsCount} />
      </View>
      <Text weight="semibold">Top videos by views</Text>
      {a.topVideos.length === 0 ? (
        <EmptyState icon="video" title="No videos yet" message="Upload a video to see how it performs." />
      ) : (
        <BarChart
          unit="views"
          bars={a.topVideos.map((v) => ({ label: v.title, value: v.viewsCount }))}
        />
      )}
      <Text variant="caption" tone="muted">
        Totals across all channels you manage. Per-day trends are not available.
      </Text>
    </View>
  );
}

function ChannelContent({
  channel,
  onDelete,
  onAddToPlaylist,
}: {
  channel: Community;
  onDelete: (post: Post) => void;
  onAddToPlaylist: (id: number) => void;
}) {
  const router = useRouter();
  const meId = useSessionStore((s) => s.user?.id);
  const videos = useChannelVideos(channel.slug);
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <Avatar name={channel.name} uri={absoluteMediaUrl(channel.avatarUrl)} size={36} />
        <Text weight="semibold" style={styles.flex} numberOfLines={1}>
          {channel.name}
        </Text>
        <Button
          label="Customize"
          size="sm"
          variant="secondary"
          onPress={() =>
            router.push({ pathname: '/watch/channel-edit/[slug]', params: { slug: channel.slug } })
          }
        />
      </View>
      {videos.isPending ? (
        <Skeleton height={190} />
      ) : videos.isError ? (
        <ErrorState message={userMessage(videos.error)} onRetry={() => void videos.refetch()} />
      ) : videos.videos.length === 0 ? (
        <EmptyState icon="video" title="No videos" message="Nothing uploaded to this channel yet." />
      ) : (
        <>
          {videos.videos.map((v) => (
            <VideoCard
              key={v.id}
              video={v}
              onAddToPlaylist={onAddToPlaylist}
              extraActions={[
                ...(canEditVideo(v, meId)
                  ? [
                      {
                        key: 'edit',
                        label: 'Edit details',
                        icon: 'edit' as const,
                        onPress: () =>
                          router.push({
                            pathname: '/watch/edit-video/[id]',
                            params: { id: String(v.id) },
                          }),
                      },
                    ]
                  : []),
                ...(canDeleteVideo(v, meId)
                  ? [
                      {
                        key: 'delete',
                        label: 'Delete video',
                        icon: 'trash' as const,
                        destructive: true,
                        onPress: () => onDelete(v),
                      },
                    ]
                  : []),
              ]}
            />
          ))}
          {videos.hasNextPage ? (
            <Button
              label="Load more"
              variant="secondary"
              loading={videos.isFetchingNextPage}
              onPress={() => void videos.fetchNextPage()}
            />
          ) : null}
        </>
      )}
    </View>
  );
}

export default function StudioScreen() {
  const router = useRouter();
  const communities = useCommunities();
  const remove = useDeleteVideo();
  const [tab, setTab] = useState<Tab>('overview');
  const [deleting, setDeleting] = useState<Post | null>(null);
  const [playlistFor, setPlaylistFor] = useState<number | null>(null);
  const channels = (communities.data ?? []).filter((c) => c.isAdmin);

  return (
    <Screen edges={['top', 'bottom']}>
      <ScreenHeader title="Studio" onBack={() => router.back()} />
      {communities.isError ? (
        <ErrorState message={userMessage(communities.error)} onRetry={() => void communities.refetch()} />
      ) : communities.isPending ? (
        <View style={styles.pad}>
          <Skeleton height={80} />
        </View>
      ) : channels.length === 0 ? (
        <EmptyState
          icon="video"
          title="Studio is for channel owners"
          message="Create a channel to upload videos and see how they perform."
          actionLabel="Create a channel"
          onAction={() => router.replace('/watch/create-channel')}
        />
      ) : (
        <ScrollView>
          <View style={[styles.pad, styles.row]}>
            <Button label="Upload" icon="plus" onPress={() => router.push('/watch/upload')} />
            <Button
              label="New channel"
              variant="secondary"
              onPress={() => router.push('/watch/create-channel')}
            />
          </View>
          <View style={styles.tabs}>
            <SegmentedControl segments={TABS} value={tab} onChange={setTab} />
          </View>
          {tab === 'overview' ? (
            <Overview />
          ) : (
            channels.map((c) => (
              <ChannelContent
                key={c.id}
                channel={c}
                onDelete={setDeleting}
                onAddToPlaylist={setPlaylistFor}
              />
            ))
          )}
        </ScrollView>
      )}
      <ConfirmSheet
        visible={deleting !== null}
        onClose={() => setDeleting(null)}
        title="Delete this video?"
        message={`"${deleting?.title ?? ''}" is removed for everyone, together with its comments.`}
        confirmLabel="Delete"
        destructive
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting, { onSettled: () => setDeleting(null) })}
      />
      <PlaylistSheet postId={playlistFor} onClose={() => setPlaylistFor(null)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pad: { padding: spacing.md, gap: spacing.md },
  row: { flexDirection: 'row' },
  tabs: { paddingHorizontal: spacing.md },
  kpis: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  kpi: {
    minWidth: '30%',
    flexGrow: 1,
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 2,
  },
  section: { paddingVertical: spacing.md, gap: spacing.sm },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
  },
});
