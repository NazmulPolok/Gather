import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { memo, useEffect, useState } from 'react';
import { Pressable, Share, StyleSheet, View } from 'react-native';

import { absoluteMediaUrl } from '@/api/media';
import type { Post } from '@/api/types/feed';
import { useSessionStore } from '@/auth/sessionStore';
import { Icon, type IconName } from '@/components/icons/Icon';
import { ActionSheet, type SheetAction } from '@/components/ui/ActionSheet';
import { Avatar } from '@/components/ui/Avatar';
import { Chip } from '@/components/ui/Chip';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { IconButton } from '@/components/ui/IconButton';
import { Lightbox } from '@/components/ui/Lightbox';
import { PickerSheet } from '@/components/ui/PickerSheet';
import { Text } from '@/components/ui/Text';
import { useToast } from '@/components/ui/Toast';
import { haptics } from '@/lib/haptics';
import { formatInboxTime } from '@/lib/time';
import { useTheme } from '@/theme/ThemeProvider';
import { fixedColors, spacing } from '@/theme/tokens';

import { useActiveVideo } from './activeVideo';
import { AUDIENCE_LABEL, REPORT_REASONS } from './feedLogic';
import { postLink } from './links';
import { useDropPost, useLike, useReport, useSaveToggle } from './queries';

const AUDIENCE_ICON: Record<Post['audience'], IconName> = {
  public: 'globe',
  friends: 'users',
  only_me: 'lock',
};

function FeedVideo({ uri, active }: { uri: string; active: boolean }) {
  const player = useVideoPlayer(uri, (p) => {
    p.muted = true;
    p.loop = true;
  });
  useEffect(() => {
    if (active) player.play();
    else player.pause();
  }, [active, player]);
  return <VideoView player={player} style={styles.media} nativeControls contentFit="cover" />;
}

function PostCardBase({ post, onEdit }: { post: Post; onEdit?: (post: Post) => void }) {
  const router = useRouter();
  const toast = useToast();
  const { colors } = useTheme();
  const meId = useSessionStore((s) => s.user?.id);
  const activeId = useActiveVideo((s) => s.postId);
  const like = useLike();
  const save = useSaveToggle();
  const drop = useDropPost();
  const report = useReport();
  const [menu, setMenu] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [lightbox, setLightbox] = useState(false);
  const mine = post.author.userId === meId;
  const image = absoluteMediaUrl(post.imageUrl);
  const video = absoluteMediaUrl(post.videoUrl);
  const open = () => router.push({ pathname: '/post/[id]', params: { id: String(post.id) } });
  const openProfile = () =>
    router.push({ pathname: '/u/[username]', params: { username: post.author.username } });

  const actions: SheetAction[] = [
    {
      key: 'copy',
      label: 'Copy link',
      icon: 'copy',
      onPress: () =>
        void Clipboard.setStringAsync(postLink(post.id)).then(() =>
          toast.show('Link copied', 'success'),
        ),
    },
    {
      key: 'save',
      label: post.isSaved ? 'Remove from saved' : 'Save post',
      icon: 'bookmark',
      onPress: () => save.mutate(post),
    },
    ...(mine
      ? ([
          ...(onEdit
            ? [
                {
                  key: 'edit',
                  label: 'Edit post',
                  icon: 'edit',
                  onPress: () => onEdit(post),
                } as SheetAction,
              ]
            : []),
          {
            key: 'delete',
            label: 'Delete post',
            icon: 'trash',
            destructive: true,
            onPress: () => setDeleting(true),
          },
        ] as SheetAction[])
      : ([
          {
            key: 'hide',
            label: 'Hide post',
            icon: 'eye',
            onPress: () => drop.mutate({ post, kind: 'hide' }),
          },
          {
            key: 'snooze',
            label: `Snooze ${post.author.name} for 30 days`,
            icon: 'clock',
            onPress: () => drop.mutate({ post, kind: 'snooze' }),
          },
          {
            key: 'report',
            label: 'Report post',
            icon: 'flag',
            destructive: true,
            onPress: () => setReporting(true),
          },
          {
            key: 'block',
            label: `Block ${post.author.name}`,
            icon: 'ban',
            destructive: true,
            onPress: () =>
              router.push({
                pathname: '/u/[username]',
                params: { username: post.author.username },
              }),
          },
        ] as SheetAction[])),
  ];

  return (
    <View style={[styles.card, { backgroundColor: colors.paper, borderColor: colors.line }]}>
      <View style={styles.header}>
        <Pressable
          onPress={openProfile}
          accessibilityRole="button"
          accessibilityLabel={`Open ${post.author.name}'s profile`}
        >
          <Avatar name={post.author.name} uri={post.author.avatarUrl} size={40} />
        </Pressable>
        <View style={styles.flex}>
          <Pressable onPress={openProfile} accessibilityRole="button">
            <Text weight="semibold" numberOfLines={1}>
              {post.author.name}
            </Text>
          </Pressable>
          <View style={styles.meta}>
            <Text variant="caption" tone="muted" numberOfLines={1}>
              {formatInboxTime(post.createdAt)}
            </Text>
            <Icon name={AUDIENCE_ICON[post.audience]} size={12} color={colors.muted} />
            <Text
              variant="caption"
              tone="muted"
              accessibilityLabel={`Audience: ${AUDIENCE_LABEL[post.audience]}`}
            >
              {AUDIENCE_LABEL[post.audience]}
            </Text>
          </View>
        </View>
        <Chip
          label={post.community.name}
          onPress={() =>
            router.push({ pathname: '/space/[slug]', params: { slug: post.community.slug } })
          }
        />
        <IconButton icon="more" label="Post options" onPress={() => setMenu(true)} />
      </View>

      <Pressable
        onPress={open}
        accessibilityRole="button"
        accessibilityLabel={`Open post: ${post.title}`}
        style={styles.body}
      >
        <Text variant="title" weight="semibold">
          {post.title}
        </Text>
        {post.feeling ? (
          <Text variant="footnote" tone="muted">
            Feeling {post.feeling}
          </Text>
        ) : null}
        {post.content ? <Text numberOfLines={6}>{post.content}</Text> : null}
      </Pressable>

      {video ? (
        <FeedVideo uri={video} active={activeId === post.id} />
      ) : image ? (
        <Pressable
          onPress={() => setLightbox(true)}
          accessibilityRole="imagebutton"
          accessibilityLabel="View photo"
        >
          <Image
            source={{ uri: image }}
            style={styles.media}
            contentFit="cover"
            recyclingKey={String(post.id)}
            transition={120}
          />
        </Pressable>
      ) : null}

      <View style={[styles.footer, { borderTopColor: colors.line }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            post.liked ? `Unlike. ${post.likeCount} likes` : `Like. ${post.likeCount} likes`
          }
          accessibilityState={{ selected: post.liked }}
          onPress={() => {
            haptics.select();
            like.mutate(post);
          }}
          style={styles.action}
        >
          <Icon name="like" size={20} color={post.liked ? colors.primary : colors.muted} />
          <Text variant="footnote" tone={post.liked ? 'primary' : 'muted'} weight="semibold">
            {post.likeCount}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Comments, ${post.commentCount}`}
          onPress={open}
          style={styles.action}
        >
          <Icon name="message" size={20} color={colors.muted} />
          <Text variant="footnote" tone="muted" weight="semibold">
            {post.commentCount}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Share"
          onPress={() => void Share.share({ message: `${post.title}\n${postLink(post.id)}` })}
          style={styles.action}
        >
          <Icon name="share" size={20} color={colors.muted} />
        </Pressable>
        <View style={styles.flex} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={post.isSaved ? 'Remove from saved' : 'Save post'}
          accessibilityState={{ selected: post.isSaved }}
          onPress={() => save.mutate(post)}
          style={styles.action}
        >
          <Icon name="bookmark" size={20} color={post.isSaved ? colors.primary : colors.muted} />
        </Pressable>
      </View>

      <ActionSheet visible={menu} onClose={() => setMenu(false)} actions={actions} />
      <PickerSheet
        visible={reporting}
        onClose={() => setReporting(false)}
        title="Report post"
        options={REPORT_REASONS.map((r) => ({ value: r, label: r }))}
        value=""
        onChange={(reason) => report.mutate({ id: post.id, reason })}
      />
      <ConfirmSheet
        visible={deleting}
        onClose={() => setDeleting(false)}
        title="Delete this post?"
        message="It moves to your trash and disappears for everyone."
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          setDeleting(false);
          drop.mutate({ post, kind: 'delete' });
        }}
      />
      {image ? (
        <Lightbox uri={image} visible={lightbox} onClose={() => setLightbox(false)} />
      ) : null}
    </View>
  );
}

export const PostCard = memo(PostCardBase);

const styles = StyleSheet.create({
  card: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginBottom: spacing.sm,
  },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md },
  meta: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  body: { paddingHorizontal: spacing.md, paddingBottom: spacing.md, gap: spacing.xs },
  media: { width: '100%', aspectRatio: 4 / 3, backgroundColor: fixedColors.mediaBackdrop },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  action: {
    minHeight: 44,
    minWidth: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
  },
});
