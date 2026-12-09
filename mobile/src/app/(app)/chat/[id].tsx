import * as Clipboard from 'expo-clipboard';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import { userMessage } from '@/api/errors';
import type { Message } from '@/api/types/chat';
import { useSessionStore } from '@/auth/sessionStore';
import { Screen } from '@/components/layout/Screen';
import { Avatar } from '@/components/ui/Avatar';
import { CountBadge } from '@/components/ui/Badge';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { ErrorState } from '@/components/ui/EmptyState';
import { IconButton } from '@/components/ui/IconButton';
import { ActionSheet } from '@/components/ui/ActionSheet';
import { Skeleton } from '@/components/ui/Skeleton';
import { Text } from '@/components/ui/Text';
import { useToast } from '@/components/ui/Toast';
import { Icon } from '@/components/icons/Icon';
import { chatAvatarUri, chatTitle } from '@/features/chat/chatTitle';
import { Composer } from '@/features/chat/Composer';
import { QUICK_REACTIONS } from '@/features/chat/emoji/emojiData';
import { useGroupSocket } from '@/features/chat/useGroupSocket';
import { MessageBubble } from '@/features/chat/MessageBubble';
import { useConversation, useGroups } from '@/features/chat/queries';
import { buildTimeline, type TimelineItem } from '@/features/chat/timeline';
import { useMessageActions } from '@/features/chat/useSendMessage';
import { useAppActive } from '@/hooks/useAppActive';
import { useTheme } from '@/theme/ThemeProvider';
import { radii, sizes, spacing } from '@/theme/tokens';

const NEAR_BOTTOM = 160;

export default function ConversationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const groupId = Number(id);
  const router = useRouter();
  const toast = useToast();
  const { colors } = useTheme();
  const user = useSessionStore((s) => s.user);
  const [focused, setFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );
  const appActive = useAppActive();

  const groups = useGroups();
  const group = groups.data?.find((g) => g.id === groupId);
  const direct = group?.groupType === 'direct';
  const conversation = useConversation(groupId);
  const socket = useGroupSocket(groupId, !!direct);
  const actions = useMessageActions(groupId);

  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [menuFor, setMenuFor] = useState<Message | null>(null);
  const [deleteFor, setDeleteFor] = useState<Message | null>(null);
  const [anchorId, setAnchorId] = useState(0);
  const [atBottom, setAtBottom] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const nearBottom = useRef(true);
  const listRef = useRef<FlatList<TimelineItem>>(null);
  const seenTopId = useRef<number | null>(null);
  const latestIdRef = useRef(0);

  const messages = conversation.data?.messages;
  const latestId = messages?.[messages.length - 1]?.id ?? 0;
  useEffect(() => {
    latestIdRef.current = latestId;
  }, [latestId]);
  // Incoming messages that arrived while scrolled up.
  const newCount = atBottom ? 0 : (messages ?? []).filter((m) => !m.mine && m.id > anchorId).length;
  const timeline = useMemo(() => buildTimeline(messages ?? []).reverse(), [messages]);

  // Count incoming messages while scrolled up; follow new messages while at the bottom.
  useEffect(() => {
    const last = messages?.[messages.length - 1];
    if (!last) return;
    const prevTop = seenTopId.current;
    seenTopId.current = last.id;
    if (prevTop === null || last.id === prevTop) return;
    if (last.mine || nearBottom.current) {
      listRef.current?.scrollToOffset({ offset: 0, animated: true });
    }
  }, [messages]);

  // Read receipts only while this screen is focused and the app is in the foreground.
  const markRead = socket.markRead;
  const lastIncomingId = useMemo(
    () => [...(messages ?? [])].reverse().find((m) => !m.mine && m.id > 0)?.id ?? 0,
    [messages],
  );
  useEffect(() => {
    if (focused && appActive && nearBottom.current) markRead();
  }, [focused, appActive, lastIncomingId, markRead]);

  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const bottom = e.nativeEvent.contentOffset.y < NEAR_BOTTOM;
    nearBottom.current = bottom;
    setAtBottom(bottom);
    if (bottom) setAnchorId(latestIdRef.current);
  }, []);

  const onEndReached = useCallback(async () => {
    if (loadingOlder || !conversation.data?.hasMore) return;
    setLoadingOlder(true);
    try {
      await conversation.loadOlder();
    } catch (e) {
      toast.show(userMessage(e), 'error');
    } finally {
      setLoadingOlder(false);
    }
  }, [loadingOlder, conversation, toast]);

  const canDelete = (m: Message) => m.mine || (!!user && group?.ownerId === user.id);

  const title = group ? chatTitle(group) : 'Chat';
  const peerOnline = group?.directPeer ? socket.onlineUserIds.has(group.directPeer.id) : false;
  const subtitle =
    socket.typing.length > 0
      ? `${socket.typing.join(', ')} typing...`
      : direct
        ? peerOnline
          ? 'Online'
          : ''
        : socket.onlineUserIds.size > 0
          ? `${socket.onlineUserIds.size} online`
          : '';

  const renderItem = useCallback(
    ({ item }: { item: TimelineItem }) =>
      item.kind === 'day' ? (
        <View style={styles.day}>
          <Text
            variant="caption"
            tone="muted"
            weight="semibold"
            style={[styles.dayPill, { backgroundColor: colors.neutralTint }]}
          >
            {item.label}
          </Text>
        </View>
      ) : (
        <MessageBubble
          message={item.message}
          startsRun={item.startsRun}
          endsRun={item.endsRun}
          showSender={!direct}
          onLongPress={setMenuFor}
          onRetry={(m) => void actions.retry(m)}
        />
      ),
    [colors.neutralTint, direct, actions, setMenuFor],
  );

  const menuActions = menuFor
    ? [
        ...(menuFor.id > 0 && menuFor.messageType !== 'system'
          ? [
              {
                key: 'reply',
                label: 'Reply',
                icon: 'reply' as const,
                onPress: () => setReplyTo(menuFor),
              },
            ]
          : []),
        ...(menuFor.body
          ? [
              {
                key: 'copy',
                label: 'Copy text',
                icon: 'copy' as const,
                onPress: () => {
                  void Clipboard.setStringAsync(menuFor.body ?? '');
                  toast.show('Copied', 'success');
                },
              },
            ]
          : []),
        ...(canDelete(menuFor)
          ? [
              {
                key: 'delete',
                label: 'Delete',
                icon: 'trash' as const,
                destructive: true,
                onPress: () => setDeleteFor(menuFor),
              },
            ]
          : []),
      ]
    : [];

  return (
    <Screen keyboard edges={['top', 'bottom']}>
      <View
        style={[styles.header, { borderBottomColor: colors.line, backgroundColor: colors.paper }]}
      >
        <IconButton icon="chevron-left" label="Back" onPress={() => router.back()} />
        {group ? (
          <Avatar
            name={title}
            uri={chatAvatarUri(group)}
            size={sizes.avatarSm + 4}
            online={peerOnline}
          />
        ) : null}
        <View style={styles.flex}>
          <Text weight="semibold" numberOfLines={1} accessibilityRole="header">
            {title}
          </Text>
          {subtitle ? (
            <Text variant="caption" tone="muted" numberOfLines={1}>
              {subtitle}
            </Text>
          ) : socket.connection === 'reconnecting' || socket.connection === 'connecting' ? (
            <Text variant="caption" tone="muted">
              Connecting...
            </Text>
          ) : null}
        </View>
      </View>

      {conversation.isPending && !messages ? (
        <View style={styles.loading} accessibilityLabel="Loading messages">
          {[60, 40, 70, 50].map((w, i) => (
            <Skeleton
              key={i}
              width={`${w}%`}
              height={40}
              radius={radii.lg}
              style={i % 2 ? styles.right : undefined}
            />
          ))}
        </View>
      ) : conversation.isError && !messages ? (
        <ErrorState
          message={userMessage(conversation.error)}
          onRetry={() => void conversation.refetch()}
        />
      ) : (
        <View style={styles.flex}>
          <FlatList
            ref={listRef}
            data={timeline}
            inverted
            keyExtractor={(item) => item.key}
            renderItem={renderItem}
            onScroll={onScroll}
            scrollEventThrottle={64}
            onEndReached={() => void onEndReached()}
            onEndReachedThreshold={0.4}
            keyboardShouldPersistTaps="handled"
            initialNumToRender={20}
            windowSize={9}
            maxToRenderPerBatch={12}
            removeClippedSubviews
            ListEmptyComponent={
              <View style={[styles.empty, styles.flip]}>
                <Text tone="muted" style={styles.center}>
                  No messages yet. Say hello.
                </Text>
              </View>
            }
            ListFooterComponent={
              loadingOlder ? <Skeleton height={24} width="40%" style={styles.loader} /> : undefined
            }
          />
          {newCount > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${newCount} new messages. Scroll to latest`}
              onPress={() => listRef.current?.scrollToOffset({ offset: 0, animated: true })}
              style={[styles.jump, { backgroundColor: colors.paper, borderColor: colors.line }]}
            >
              <CountBadge count={newCount} />
              <Icon name="chevron-down" />
            </Pressable>
          ) : null}
        </View>
      )}

      <Composer
        groupId={groupId}
        replyTo={replyTo}
        onCancelReply={() => setReplyTo(null)}
        onTyping={socket.sendTyping}
        onSend={(text) => {
          void actions.send(text, { replyTo, anonymous: false });
          setReplyTo(null);
        }}
      />

      <ActionSheet
        visible={!!menuFor}
        onClose={() => setMenuFor(null)}
        title="Message"
        actions={menuActions}
        header={
          menuFor && menuFor.id > 0 ? (
            <View style={styles.reactionBar}>
              {QUICK_REACTIONS.map((emoji) => (
                <Pressable
                  key={emoji}
                  accessibilityRole="button"
                  accessibilityLabel={`React with ${emoji}`}
                  style={styles.reactionBtn}
                  onPress={() => {
                    setMenuFor(null);
                    void actions.react(menuFor, emoji);
                  }}
                >
                  <Text variant="title">{emoji}</Text>
                </Pressable>
              ))}
            </View>
          ) : null
        }
      />
      <ConfirmSheet
        visible={!!deleteFor}
        onClose={() => setDeleteFor(null)}
        title="Delete message?"
        message="This removes the message for everyone in the conversation."
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          const m = deleteFor;
          setDeleteFor(null);
          if (m) void actions.remove(m);
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingRight: spacing.lg,
    borderBottomWidth: 1,
  },
  loading: { flex: 1, padding: spacing.lg, gap: spacing.md },
  right: { alignSelf: 'flex-end' },
  day: { alignItems: 'center', paddingVertical: spacing.md },
  dayPill: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xxs,
    borderRadius: radii.pill,
    overflow: 'hidden',
  },
  empty: { padding: spacing.xxxl },
  flip: { transform: [{ scaleY: -1 }] },
  center: { textAlign: 'center' },
  loader: { alignSelf: 'center', margin: spacing.md },
  jump: {
    position: 'absolute',
    right: spacing.lg,
    bottom: spacing.lg,
    minWidth: sizes.touch,
    height: sizes.touch,
    borderRadius: sizes.touch / 2,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
  },
  reactionBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: spacing.md,
  },
  reactionBtn: {
    width: sizes.touch,
    height: sizes.touch,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
