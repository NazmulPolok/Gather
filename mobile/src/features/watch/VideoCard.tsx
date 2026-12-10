import { useRouter } from 'expo-router';
import { memo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Post } from '@/api/types/feed';
import { useSessionStore } from '@/auth/sessionStore';
import { Icon } from '@/components/icons/Icon';
import { ActionSheet, type SheetAction } from '@/components/ui/ActionSheet';
import { Avatar } from '@/components/ui/Avatar';
import { IconButton } from '@/components/ui/IconButton';
import { Text } from '@/components/ui/Text';
import { formatInboxTime } from '@/lib/time';
import { useTheme } from '@/theme/ThemeProvider';
import { fixedColors, radii, spacing } from '@/theme/tokens';

import { useToggleLater, useWatchLater } from './queries';
import { formatViews } from './watchLogic';

/**
 * Video row for lists. The server stores no thumbnails or durations, so the tile shows a play mark;
 * inventing either would be misleading.
 */
function VideoCardBase({
  video,
  onAddToPlaylist,
  queue,
  extraActions,
}: {
  video: Post;
  onAddToPlaylist: (postId: number) => void;
  /** Context actions, for example "Remove from playlist". */
  extraActions?: readonly SheetAction[];
  /** Ids to play after this one ("Play all"). */
  queue?: readonly number[];
}) {
  const router = useRouter();
  const { colors } = useTheme();
  const meId = useSessionStore((s) => s.user?.id);
  const later = useToggleLater();
  const saved = useWatchLater().data?.includes(video.id) ?? false;
  const [menu, setMenu] = useState(false);

  const open = () =>
    router.push({
      pathname: '/watch/[id]',
      params: { id: String(video.id), ...(queue ? { queue: queue.join(',') } : {}) },
    });
  const openChannel = () =>
    router.push({ pathname: '/watch/channel/[slug]', params: { slug: video.community.slug } });

  const actions: SheetAction[] = [
    {
      key: 'later',
      label: saved ? 'Remove from Watch Later' : 'Save to Watch Later',
      icon: 'clock',
      onPress: () => later.mutate(video.id),
    },
    {
      key: 'playlist',
      label: 'Add to playlist',
      icon: 'plus',
      onPress: () => onAddToPlaylist(video.id),
    },
    {
      key: 'channel',
      label: `Go to ${video.community.name}`,
      icon: 'video',
      onPress: openChannel,
    },
    ...(extraActions ?? []),
  ];

  return (
    <View style={styles.card}>
      <Pressable
        onPress={open}
        accessibilityRole="button"
        accessibilityLabel={`Play ${video.title}`}
        style={[styles.tile, { backgroundColor: fixedColors.mediaBackdrop }]}
      >
        <Icon name="play" size={44} color={fixedColors.white} />
      </Pressable>
      <View style={styles.meta}>
        <Pressable
          onPress={openChannel}
          accessibilityRole="button"
          accessibilityLabel={`Open channel ${video.community.name}`}
        >
          <Avatar name={video.community.name} uri={video.community.avatarUrl} size={36} />
        </Pressable>
        <Pressable onPress={open} style={styles.flex} accessibilityRole="button">
          <Text weight="semibold" numberOfLines={2}>
            {video.title}
          </Text>
          <Text variant="caption" tone="muted" numberOfLines={1}>
            {video.community.name} · {formatViews(video.viewsCount)} ·{' '}
            {formatInboxTime(video.createdAt)}
          </Text>
          {video.author.userId === meId ? (
            <Text variant="caption" tone="muted">
              Your video
            </Text>
          ) : null}
        </Pressable>
        <IconButton icon="more" label="Video options" onPress={() => setMenu(true)} />
      </View>
      <ActionSheet visible={menu} onClose={() => setMenu(false)} actions={actions} />
      <View style={[styles.divider, { backgroundColor: colors.line }]} />
    </View>
  );
}

export const VideoCard = memo(VideoCardBase);

const styles = StyleSheet.create({
  card: { marginBottom: spacing.md },
  flex: { flex: 1, gap: 2 },
  tile: {
    width: '100%',
    aspectRatio: 16 / 9,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.md,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
  },
  divider: { height: 0 },
});
