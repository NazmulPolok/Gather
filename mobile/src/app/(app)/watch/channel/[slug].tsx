import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { userMessage } from '@/api/errors';
import { absoluteMediaUrl } from '@/api/media';
import type { Community } from '@/api/types/feed';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState } from '@/components/ui/EmptyState';
import { IconButton } from '@/components/ui/IconButton';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Skeleton } from '@/components/ui/Skeleton';
import { Text } from '@/components/ui/Text';
import { useCommunity } from '@/features/feed/queries';
import { PlaylistSheet } from '@/features/watch/PlaylistSheet';
import { useChannelVideos } from '@/features/watch/queries';
import { SubscribeButton } from '@/features/watch/SubscribeButton';
import { VideoCard } from '@/features/watch/VideoCard';
import { canManageChannel, canSeeHandle, canUploadVideo } from '@/features/watch/watchLogic';
import { useTheme } from '@/theme/ThemeProvider';
import { fixedColors, spacing } from '@/theme/tokens';

type Tab = 'videos' | 'about';
const TABS = [
  { value: 'videos', label: 'Videos' },
  { value: 'about', label: 'About' },
] as const;

function About({ c }: { c: Community }) {
  return (
    <View style={styles.about}>
      <Text>{c.description || 'This channel has no description.'}</Text>
      <Text variant="footnote" tone="muted">
        Category: {c.category}
      </Text>
      <Text variant="footnote" tone="muted">
        {c.memberCount} {c.memberCount === 1 ? 'subscriber' : 'subscribers'}
      </Text>
      {canSeeHandle(c) ? (
        <Text variant="footnote" tone="muted">
          Handle: @{c.slug} (only you and other admins can see this)
        </Text>
      ) : null}
    </View>
  );
}

export default function ChannelScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const slug = String(useLocalSearchParams<{ slug: string }>().slug ?? '');
  const channel = useCommunity(slug);
  const videos = useChannelVideos(slug);
  const [tab, setTab] = useState<Tab>('videos');
  const [playlistFor, setPlaylistFor] = useState<number | null>(null);
  const c = channel.data;

  const header = c ? (
    <View>
      {absoluteMediaUrl(c.bannerUrl) ? (
        <Image
          source={{ uri: absoluteMediaUrl(c.bannerUrl) ?? undefined }}
          style={styles.banner}
          contentFit="cover"
          accessibilityLabel="Channel cover"
        />
      ) : (
        <View style={[styles.banner, { backgroundColor: colors.neutralTint }]} />
      )}
      <View style={styles.identity}>
        <Avatar name={c.name} uri={absoluteMediaUrl(c.avatarUrl)} size={64} />
        <View style={styles.flex}>
          <Text variant="title" weight="bold" numberOfLines={2}>
            {c.name}
          </Text>
          <Text variant="caption" tone="muted">
            {c.memberCount} {c.memberCount === 1 ? 'subscriber' : 'subscribers'}
          </Text>
        </View>
      </View>
      <View style={styles.actions}>
        <SubscribeButton community={c} />
        {canUploadVideo(c) ? (
          <Button
            label="Upload"
            icon="plus"
            size="sm"
            variant="secondary"
            onPress={() => router.push({ pathname: '/watch/upload', params: { channel: c.slug } })}
          />
        ) : null}
      </View>
      <View style={styles.tabs}>
        <SegmentedControl segments={TABS} value={tab} onChange={setTab} />
      </View>
      {tab === 'about' ? <About c={c} /> : null}
    </View>
  ) : undefined;

  return (
    <Screen edges={['top', 'bottom']}>
      <ScreenHeader
        title={c?.name ?? 'Channel'}
        onBack={() => router.back()}
        trailing={
          c && canManageChannel(c) ? (
            <IconButton
              icon="settings"
              label="Channel settings"
              onPress={() =>
                router.push({ pathname: '/watch/channel-edit/[slug]', params: { slug: c.slug } })
              }
            />
          ) : null
        }
      />
      {channel.isError ? (
        <ErrorState message={userMessage(channel.error)} onRetry={() => void channel.refetch()} />
      ) : channel.isPending ? (
        <View style={styles.pad}>
          <Skeleton height={120} />
          <Skeleton height={64} />
        </View>
      ) : (
        <FlatList
          data={tab === 'videos' ? videos.videos : []}
          keyExtractor={(v) => String(v.id)}
          ListHeaderComponent={header}
          renderItem={({ item }) => <VideoCard video={item} onAddToPlaylist={setPlaylistFor} />}
          onEndReached={() => {
            if (tab === 'videos' && videos.hasNextPage && !videos.isFetchingNextPage)
              void videos.fetchNextPage();
          }}
          onEndReachedThreshold={0.6}
          ListEmptyComponent={
            tab === 'about' ? undefined : videos.isPending ? (
              <View style={styles.pad}>
                <Skeleton height={190} />
              </View>
            ) : videos.isError ? (
              <ErrorState message={userMessage(videos.error)} onRetry={() => void videos.refetch()} />
            ) : (
              <EmptyState
                icon="play"
                title="No videos yet"
                message={
                  c && canUploadVideo(c)
                    ? 'Upload your first video from the button above.'
                    : 'This channel has not published anything yet.'
                }
              />
            )
          }
        />
      )}
      <PlaylistSheet postId={playlistFor} onClose={() => setPlaylistFor(null)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pad: { padding: spacing.md, gap: spacing.md },
  banner: { width: '100%', aspectRatio: 16 / 5, backgroundColor: fixedColors.mediaBackdrop },
  identity: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  actions: { flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.md },
  tabs: { padding: spacing.md },
  about: { paddingHorizontal: spacing.md, paddingBottom: spacing.md, gap: spacing.sm },
});
