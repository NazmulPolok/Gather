import { Image } from 'expo-image';
import { absoluteMediaUrl } from '@/api/media';
import { formatBytes } from './uploadRules';
import { VoiceBubbleBody } from './VoiceBubbleBody';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Message } from '@/api/types/chat';
import { Icon, type IconName } from '@/components/icons/Icon';
import { Avatar } from '@/components/ui/Avatar';
import { Text } from '@/components/ui/Text';
import { formatClock } from '@/lib/time';
import { useTheme } from '@/theme/ThemeProvider';
import { radii, sizes, spacing } from '@/theme/tokens';

import { summarizeReactions } from './messageMerge';
import { parseProductShare } from './productMarker';

const STATUS: Record<Message['status'], { icon: IconName; label: string }> = {
  sending: { icon: 'clock', label: 'Sending' },
  failed: { icon: 'alert', label: 'Not sent. Tap to retry' },
  sent: { icon: 'check', label: 'Sent' },
  delivered: { icon: 'check-check', label: 'Delivered' },
  seen: { icon: 'check-check', label: 'Seen' },
};

function StatusIcon({ status }: { status: Message['status'] }) {
  const { colors } = useTheme();
  const { icon, label } = STATUS[status];
  const color =
    status === 'seen' ? colors.primary : status === 'failed' ? colors.dangerText : colors.muted;
  return (
    <View accessible accessibilityLabel={label}>
      <Icon name={icon} size={14} color={color} />
    </View>
  );
}

function ReplyPreview({ message, mine }: { message: Message; mine: boolean }) {
  const { colors } = useTheme();
  if (!message.replyTo) return null;
  const r = message.replyTo;
  return (
    <View style={[styles.reply, { borderLeftColor: mine ? colors.onPrimary : colors.primary }]}>
      <Text
        variant="caption"
        weight="semibold"
        tone={mine ? 'onPrimary' : 'primary'}
        numberOfLines={1}
      >
        {r.senderName}
      </Text>
      <Text variant="caption" tone={mine ? 'onPrimary' : 'muted'} numberOfLines={2}>
        {r.body ?? (r.imageUrl ? 'Photo' : 'Message')}
      </Text>
    </View>
  );
}

function MessageBubbleBase({
  message,
  startsRun,
  endsRun,
  showSender,
  onLongPress,
  onRetry,
  onOpenImage,
  onOpenVideo,
  onOpenFile,
  onCancelUpload,
}: {
  message: Message;
  startsRun: boolean;
  endsRun: boolean;
  /** Group chats show the sender's name on the first bubble of a run. */
  showSender: boolean;
  onLongPress: (m: Message) => void;
  onRetry: (m: Message) => void;
  onOpenImage: (m: Message) => void;
  onOpenVideo: (m: Message) => void;
  onOpenFile: (m: Message) => void;
  onCancelUpload: (m: Message) => void;
}) {
  const { colors } = useTheme();
  const mine = message.mine;
  const product = parseProductShare(message.body);
  const reactions = summarizeReactions(message.reactions);
  const system = message.messageType === 'system';

  if (system) {
    return (
      <View style={styles.system}>
        <Text variant="caption" tone="muted" style={styles.center}>
          {message.body}
        </Text>
      </View>
    );
  }

  const bubbleColor = mine ? colors.primaryStrong : colors.paper;
  const textTone = mine ? 'onPrimary' : 'ink';
  const showAvatar = !mine && showSender && endsRun;

  return (
    <View
      style={[
        styles.row,
        mine ? styles.rowMine : styles.rowOther,
        { marginTop: startsRun ? spacing.sm : 2 },
      ]}
    >
      {!mine && showSender ? (
        <View style={styles.avatarSlot}>
          {showAvatar ? (
            <Avatar name={message.senderName} uri={message.senderAvatarUrl} size={28} />
          ) : null}
        </View>
      ) : null}
      <View style={[styles.col, mine ? styles.colMine : styles.colOther]}>
        {!mine && showSender && startsRun ? (
          <Text variant="caption" tone="muted" weight="semibold" style={styles.sender}>
            {message.isAnonymous ? 'Anonymous' : message.senderName}
          </Text>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${mine ? 'You' : message.senderName}: ${message.body ?? 'attachment'}. ${formatClock(message.createdAt)}. ${STATUS[message.status].label}`}
          accessibilityHint="Long press for actions"
          onPress={message.status === 'failed' ? () => onRetry(message) : undefined}
          onLongPress={() => onLongPress(message)}
          delayLongPress={300}
          style={[
            styles.bubble,
            { backgroundColor: bubbleColor, borderColor: mine ? bubbleColor : colors.line },
            mine
              ? { borderBottomRightRadius: endsRun ? 4 : radii.lg }
              : { borderBottomLeftRadius: endsRun ? 4 : radii.lg },
          ]}
        >
          {message.isForwarded ? (
            <Text variant="caption" tone={mine ? 'onPrimary' : 'muted'}>
              Forwarded
            </Text>
          ) : null}
          <ReplyPreview message={message} mine={mine} />
          {message.imageUrl || message.localUri ? (
            <Pressable
              accessibilityRole="imagebutton"
              accessibilityLabel="Photo. Opens full screen"
              onPress={() => onOpenImage(message)}
              onLongPress={() => onLongPress(message)}
            >
              <Image
                source={{ uri: absoluteMediaUrl(message.imageUrl) ?? message.localUri }}
                style={styles.image}
                contentFit="cover"
                recyclingKey={String(message.id)}
              />
            </Pressable>
          ) : null}
          {message.messageType === 'video' && message.fileUrl ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Play video ${message.fileName ?? ''}`}
              onPress={() => onOpenVideo(message)}
              onLongPress={() => onLongPress(message)}
              style={[styles.videoTile, { backgroundColor: colors.neutralTint }]}
            >
              <Icon name="play" size={40} color={colors.primary} />
              <Text variant="caption" tone="muted" numberOfLines={1}>
                {message.fileName ?? 'Video'}
              </Text>
            </Pressable>
          ) : null}
          {message.messageType === 'voice' && message.fileUrl ? (
            <VoiceBubbleBody
              path={message.fileUrl}
              durationSeconds={message.voiceDuration}
              tone={textTone}
              accent={mine ? colors.onPrimary : colors.primary}
            />
          ) : null}
          {message.messageType === 'file' && message.fileUrl ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`File ${message.fileName ?? ''}. Opens share sheet`}
              onPress={() => onOpenFile(message)}
              onLongPress={() => onLongPress(message)}
              style={styles.fileRow}
            >
              <Icon
                name="file"
                color={mine ? colors.onPrimary : colors.primary}
                size={sizes.iconLg}
              />
              <View style={styles.flex}>
                <Text tone={textTone} numberOfLines={2} weight="medium">
                  {message.fileName ?? 'File'}
                </Text>
                {message.fileSize ? (
                  <Text variant="caption" tone={mine ? 'onPrimary' : 'muted'}>
                    {formatBytes(message.fileSize)}
                  </Text>
                ) : null}
              </View>
            </Pressable>
          ) : null}
          {message.uploadProgress !== undefined &&
          message.status === 'sending' &&
          !message.queued ? (
            <View style={styles.progressRow}>
              <View style={[styles.progressTrack, { backgroundColor: colors.line }]}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${Math.round(message.uploadProgress * 100)}%`,
                      backgroundColor: mine ? colors.onPrimary : colors.primary,
                    },
                  ]}
                />
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cancel upload"
                hitSlop={12}
                onPress={() => onCancelUpload(message)}
              >
                <Icon
                  name="close"
                  size={sizes.iconSm}
                  color={mine ? colors.onPrimary : colors.ink}
                />
              </Pressable>
            </View>
          ) : null}
          {product ? (
            <View style={styles.product}>
              {/^https?:\/\//.test(product.imageUrl) ? (
                <Image
                  source={{ uri: product.imageUrl }}
                  style={styles.productImage}
                  contentFit="cover"
                />
              ) : null}
              <Text weight="semibold" tone={textTone}>
                {product.name}
              </Text>
              <Text tone={textTone}>{product.price}</Text>
            </View>
          ) : message.body ? (
            <Text tone={textTone} selectable>
              {message.body}
            </Text>
          ) : null}
          <View style={styles.meta}>
            {message.isEdited ? (
              <Text variant="caption" tone={mine ? 'onPrimary' : 'muted'}>
                Edited
              </Text>
            ) : null}
            <Text variant="caption" tone={mine ? 'onPrimary' : 'muted'}>
              {formatClock(message.createdAt)}
            </Text>
            {mine ? <StatusIcon status={message.status} /> : null}
          </View>
        </Pressable>
        {reactions.length > 0 ? (
          <View style={[styles.reactions, mine ? styles.colMine : styles.colOther]}>
            {reactions.map((r) => (
              <View
                key={r.emoji}
                style={[
                  styles.reaction,
                  { backgroundColor: colors.paper, borderColor: colors.line },
                ]}
              >
                <Text variant="footnote">{`${r.emoji} ${r.count > 1 ? r.count : ''}`.trim()}</Text>
              </View>
            ))}
          </View>
        ) : null}
        {message.queued ? (
          <View style={styles.queued}>
            <Text variant="caption" tone="muted" style={styles.flex}>
              Waiting for network
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cancel sending this message"
              hitSlop={12}
              onPress={() => onCancelUpload(message)}
            >
              <Text variant="caption" tone="danger" weight="semibold">
                Cancel
              </Text>
            </Pressable>
          </View>
        ) : null}
        {message.status === 'failed' ? (
          <Text variant="caption" tone="danger" style={styles.sender}>
            Not sent. Tap to retry.
          </Text>
        ) : null}
      </View>
    </View>
  );
}

export const MessageBubble = memo(MessageBubbleBase);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    paddingHorizontal: spacing.md,
    alignItems: 'flex-end',
    gap: spacing.xs,
  },
  flex: { flex: 1 },
  videoTile: {
    width: 220,
    height: 120,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  fileRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minWidth: 180 },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minWidth: 160 },
  progressTrack: { flex: 1, height: 6, borderRadius: 3, overflow: 'hidden' },
  progressFill: { height: 6, borderRadius: 3 },
  queued: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.sm,
  },
  rowMine: { justifyContent: 'flex-end' },
  rowOther: { justifyContent: 'flex-start' },
  avatarSlot: { width: 28 },
  col: { maxWidth: '80%', flexShrink: 1 },
  colMine: { alignItems: 'flex-end' },
  colOther: { alignItems: 'flex-start' },
  sender: { paddingHorizontal: spacing.sm, paddingBottom: 2 },
  bubble: {
    borderRadius: radii.lg,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.xs,
  },
  meta: { flexDirection: 'row', alignSelf: 'flex-end', alignItems: 'center', gap: spacing.xs },
  reply: { borderLeftWidth: 3, paddingLeft: spacing.sm, gap: 2 },
  image: { width: 220, height: 220, borderRadius: radii.md },
  product: { gap: spacing.xs },
  productImage: { width: 200, height: 140, borderRadius: radii.md },
  reactions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: -6 },
  reaction: {
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 1,
  },
  system: { alignItems: 'center', paddingVertical: spacing.sm, paddingHorizontal: spacing.xl },
  center: { textAlign: 'center' },
});
