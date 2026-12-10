import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, Pressable, ScrollView, Share, StyleSheet, TextInput, View } from 'react-native';

import { userMessage } from '@/api/errors';
import type { Post } from '@/api/types/feed';
import type { WatchHistoryItem } from '@/api/types/watch';
import { useSessionStore } from '@/auth/sessionStore';
import { Icon, type IconName } from '@/components/icons/Icon';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { ActionSheet, type SheetAction } from '@/components/ui/ActionSheet';
import { Avatar } from '@/components/ui/Avatar';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { EmptyState, ErrorState } from '@/components/ui/EmptyState';
import { IconButton } from '@/components/ui/IconButton';
import { PickerSheet } from '@/components/ui/PickerSheet';
import { Skeleton } from '@/components/ui/Skeleton';
import { Text } from '@/components/ui/Text';
import { absoluteMediaUrl } from '@/api/media';
import { useActiveVideo } from '@/features/feed/activeVideo';
import { REPORT_REASONS } from '@/features/feed/feedLogic';
import { postLink } from '@/features/feed/links';
import {
  useAddComment,
  useComments,
  useDeleteComment,
  useLike,
  useReport,
} from '@/features/feed/queries';
import { PlaylistSheet } from '@/features/watch/PlaylistSheet';
import {
  useDeleteVideo,
  useHistory,
  useRelatedVideos,
  useToggleLater,
  useVideo,
  useWatchLater,
} from '@/features/watch/queries';
import { SubscribeButton } from '@/features/watch/SubscribeButton';
import { useWatchProgress } from '@/features/watch/useWatchProgress';
import { VideoCard } from '@/features/watch/VideoCard';
import { WatchPlayer } from '@/features/watch/WatchPlayer';
import {
  canDeleteVideo,
  canEditVideo,
  formatCount,
  formatViews,
  nextInQueue,
  parseQueue,
  PLAYBACK_SPEEDS,
  resumePosition,
  speedLabel,
} from '@/features/watch/watchLogic';
import { formatInboxTime } from '@/lib/time';
import { useTheme } from '@/theme/ThemeProvider';
import { radii, spacing } from '@/theme/tokens';

const COMMENT_MAX = 5000;

function ActionPill({
  icon,
  label,
  active = false,
  onPress,
}: {
  icon: IconName;
  label: string;
  active?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={[
        styles.pill,
        {
          backgroundColor: active ? colors.tint : colors.neutralTint,
          borderColor: active ? colors.tintBorder : colors.line,
        },
      ]}
    >
      <Icon name={icon} size={18} color={active ? colors.primary : colors.ink} />
      <Text variant="footnote" weight="semibold" tone={active ? 'primary' : 'ink'}>
        {label}
      </Text>
    </Pressable>
  );
}

function PlayerBody({
  video,
  historyItem,
  queue,
}: {
  video: Post;
  historyItem: WatchHistoryItem | undefined;
  queue: number[];
}) {
  const router = useRouter();
  const { colors } = useTheme();
  const meId = useSessionStore((s) => s.user?.id);
  // Frozen at mount: later history updates (our own saves) must not move the resume point.
  const [startAt] = useState(() => resumePosition(historyItem));
  const [speed, setSpeed] = useState(1);
  const [speedOpen, setSpeedOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [playlistFor, setPlaylistFor] = useState<number | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [text, setText] = useState('');

  const onProgress = useWatchProgress(video.id);
  const like = useLike();
  const later = useToggleLater();
  const saved = useWatchLater().data?.includes(video.id) ?? false;
  const comments = useComments(video.id);
  const addComment = useAddComment(video.id);
  const delComment = useDeleteComment(video.id);
  const report = useReport();
  const remove = useDeleteVideo();
  const related = useRelatedVideos(video.community.slug, video.id);
  const uri = absoluteMediaUrl(video.videoUrl);
  const next = nextInQueue(queue, video.id);
  const canSend = text.trim().length > 0 && text.length <= COMMENT_MAX;

  const goNext = () => {
    if (next === null) return;
    router.replace({
      pathname: '/watch/[id]',
      params: { id: String(next), queue: queue.join(',') },
    });
  };

  const actions: SheetAction[] = [
    ...(canEditVideo(video, meId)
      ? ([
          {
            key: 'edit',
            label: 'Edit video',
            icon: 'edit',
            onPress: () =>
              router.push({ pathname: '/watch/edit-video/[id]', params: { id: String(video.id) } }),
          },
        ] as SheetAction[])
      : []),
    ...(canDeleteVideo(video, meId)
      ? ([
          {
            key: 'delete',
            label: 'Delete video',
            icon: 'trash',
            destructive: true,
            onPress: () => setDeleting(true),
          },
        ] as SheetAction[])
      : ([
          {
            key: 'report',
            label: 'Report video',
            icon: 'flag',
            destructive: true,
            onPress: () => setReporting(true),
          },
        ] as SheetAction[])),
  ];

  const send = () => {
    if (!canSend) return;
    addComment.mutate(text.trim());
    setText('');
  };

  const header = (
    <View>
      {uri ? (
        <WatchPlayer
          key={video.id}
          uri={uri}
          startAt={startAt}
          speed={speed}
          onProgress={onProgress}
          onEnded={next !== null ? goNext : undefined}
        />
      ) : (
        <ErrorState title="Video unavailable" message="This video has no playable file." />
      )}
      <View style={styles.pad}>
        <Text variant="title" weight="semibold">
          {video.title}
        </Text>
        <Text variant="caption" tone="muted">
          {formatViews(video.viewsCount)} · {formatInboxTime(video.createdAt)}
        </Text>
        {queue.length > 1 ? (
          <Text variant="caption" tone="muted">
            Playing {queue.indexOf(video.id) + 1} of {queue.length}
            {next === null ? ' (last video)' : ''}
          </Text>
        ) : null}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.actions}>
        <ActionPill
          icon="like"
          label={formatCount(video.likeCount)}
          active={video.liked}
          onPress={() => like.mutate(video)}
        />
        <ActionPill
          icon="share"
          label="Share"
          onPress={() => void Share.share({ message: `${video.title}\n${postLink(video.id)}` })}
        />
        <ActionPill
          icon="clock"
          label={saved ? 'Saved' : 'Watch later'}
          active={saved}
          onPress={() => later.mutate(video.id)}
        />
        <ActionPill icon="plus" label="Playlist" onPress={() => setPlaylistFor(video.id)} />
        <ActionPill icon="play" label={speedLabel(speed)} onPress={() => setSpeedOpen(true)} />
        <ActionPill icon="more" label="More" onPress={() => setMenu(true)} />
      </ScrollView>

      <View style={[styles.channel, { borderColor: colors.line }]}>
        <Pressable
          style={styles.channelInfo}
          accessibilityRole="button"
          accessibilityLabel={`Open channel ${video.community.name}`}
          onPress={() =>
            router.push({ pathname: '/watch/channel/[slug]', params: { slug: video.community.slug } })
          }
        >
          <Avatar name={video.community.name} uri={video.community.avatarUrl} size={40} />
          <View style={styles.flex}>
            <Text weight="semibold" numberOfLines={1}>
              {video.community.name}
            </Text>
            <Text variant="caption" tone="muted">
              {video.community.memberCount}{' '}
              {video.community.memberCount === 1 ? 'subscriber' : 'subscribers'}
            </Text>
          </View>
        </Pressable>
        <SubscribeButton community={video.community} />
      </View>

      {video.content ? (
        <Pressable
          onPress={() => setExpanded((v) => !v)}
          accessibilityRole="button"
          accessibilityLabel={expanded ? 'Collapse description' : 'Expand description'}
          style={[styles.desc, { backgroundColor: colors.neutralTint }]}
        >
          <Text numberOfLines={expanded ? undefined : 3}>{video.content}</Text>
          <Text variant="caption" tone="muted">
            {expanded ? 'Show less' : 'Show more'}
          </Text>
        </Pressable>
      ) : null}

      <Text weight="semibold" style={styles.pad}>
        Comments {video.commentCount > 0 ? `· ${video.commentCount}` : ''}
      </Text>
    </View>
  );

  const footer = (
    <View style={styles.relatedWrap}>
      {related.videos.length > 0 ? (
        <>
          <Text weight="semibold" style={styles.pad}>
            More from {video.community.name}
          </Text>
          {related.videos.slice(0, 8).map((v) => (
            <VideoCard key={v.id} video={v} onAddToPlaylist={setPlaylistFor} />
          ))}
        </>
      ) : null}
    </View>
  );

  return (
    <>
      <FlatList
        data={comments.data ?? []}
        keyExtractor={(c) => String(c.id)}
        ListHeaderComponent={header}
        ListFooterComponent={footer}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          comments.isPending ? (
            <View style={styles.pad}>
              <Skeleton height={40} />
            </View>
          ) : comments.isError ? (
            <ErrorState message={userMessage(comments.error)} onRetry={() => void comments.refetch()} />
          ) : (
            <EmptyState icon="message" title="No comments yet" message="Be the first to comment." />
          )
        }
        renderItem={({ item }) => (
          <View style={[styles.comment, { opacity: item.pending ? 0.6 : 1 }]}>
            <Avatar name={item.author.name} uri={item.author.avatarUrl} size={32} />
            <View style={[styles.bubble, { backgroundColor: colors.neutralTint }]}>
              <View style={styles.row}>
                <Text variant="footnote" weight="semibold" style={styles.flex}>
                  {item.author.name}
                  {item.author.userId === video.author.userId ? '  · Creator' : ''}
                </Text>
                <Text variant="caption" tone="muted">
                  {item.pending ? 'Sending…' : formatInboxTime(item.createdAt)}
                </Text>
              </View>
              <Text>{item.content}</Text>
            </View>
            {item.author.userId === meId && !item.pending ? (
              <IconButton
                icon="trash"
                label="Delete comment"
                onPress={() => delComment.mutate(item.id)}
              />
            ) : null}
          </View>
        )}
      />
      <View style={[styles.composer, { borderTopColor: colors.line, backgroundColor: colors.paper }]}>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Add a comment"
          placeholderTextColor={colors.muted}
          accessibilityLabel="Add a comment"
          multiline
          maxLength={COMMENT_MAX}
          style={[styles.input, { color: colors.ink, backgroundColor: colors.neutralTint }]}
        />
        <IconButton icon="send" label="Send comment" disabled={!canSend} onPress={send} />
      </View>

      <PickerSheet<string>
        visible={speedOpen}
        onClose={() => setSpeedOpen(false)}
        title="Playback speed"
        options={PLAYBACK_SPEEDS.map((s) => ({ value: String(s), label: speedLabel(s) }))}
        value={String(speed)}
        onChange={(v) => setSpeed(Number(v))}
      />
      <ActionSheet visible={menu} onClose={() => setMenu(false)} actions={actions} />
      <PickerSheet
        visible={reporting}
        onClose={() => setReporting(false)}
        title="Report video"
        options={REPORT_REASONS.map((r) => ({ value: r, label: r }))}
        value=""
        onChange={(reason) => report.mutate({ id: video.id, reason })}
      />
      <ConfirmSheet
        visible={deleting}
        onClose={() => setDeleting(false)}
        title="Delete this video?"
        message="It is removed for everyone, together with its comments."
        confirmLabel="Delete"
        destructive
        loading={remove.isPending}
        onConfirm={() =>
          remove.mutate(video, {
            onSuccess: () => {
              setDeleting(false);
              router.back();
            },
          })
        }
      />
      <PlaylistSheet postId={playlistFor} onClose={() => setPlaylistFor(null)} />
    </>
  );
}

export default function WatchPlayerScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string; queue?: string }>();
  const id = Number(params.id);
  const video = useVideo(id);
  const history = useHistory();
  const queue = parseQueue(params.queue);
  // Only one video plays at a time: stop any feed video before this one starts.
  const stopFeedVideo = useActiveVideo((s) => s.set);
  useEffect(() => {
    stopFeedVideo(null);
  }, [stopFeedVideo]);

  return (
    <Screen edges={['top', 'bottom']} keyboard>
      <ScreenHeader title="Watch" onBack={() => router.back()} />
      {video.isError ? (
        <ErrorState message={userMessage(video.error)} onRetry={() => void video.refetch()} />
      ) : video.isPending || history.isPending ? (
        <View style={styles.pad}>
          <Skeleton height={210} />
          <Skeleton height={24} style={styles.gap} />
          <Skeleton height={16} width="60%" />
        </View>
      ) : (
        <PlayerBody
          key={video.data.id}
          video={video.data}
          historyItem={history.data?.find((h) => h.postId === video.data.id)}
          queue={queue}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pad: { padding: spacing.md, gap: spacing.xs },
  gap: { marginTop: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  actions: { paddingHorizontal: spacing.md, gap: spacing.sm, paddingBottom: spacing.sm },
  pill: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  channel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  channelInfo: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  desc: { margin: spacing.md, padding: spacing.md, borderRadius: radii.md, gap: spacing.xs },
  comment: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  bubble: { flex: 1, borderRadius: radii.md, padding: spacing.sm, gap: 2 },
  relatedWrap: { paddingTop: spacing.md },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    padding: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  input: {
    flex: 1,
    maxHeight: 120,
    borderRadius: radii.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: 15,
  },
});
