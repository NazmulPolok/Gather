import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, StyleSheet, TextInput, View } from 'react-native';

import { userMessage } from '@/api/errors';
import { useSessionStore } from '@/auth/sessionStore';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { Avatar } from '@/components/ui/Avatar';
import { EmptyState, ErrorState } from '@/components/ui/EmptyState';
import { IconButton } from '@/components/ui/IconButton';
import { Skeleton } from '@/components/ui/Skeleton';
import { Text } from '@/components/ui/Text';
import { PostCard } from '@/features/feed/PostCard';
import { ReportSheet, type ReportTarget } from '@/features/report/ReportSheet';
import { useAddComment, useComments, useDeleteComment, usePost } from '@/features/feed/queries';
import { formatInboxTime } from '@/lib/time';
import { useTheme } from '@/theme/ThemeProvider';
import { radii, spacing } from '@/theme/tokens';

const MAX = 5000;

export default function PostDetailScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const meId = useSessionStore((s) => s.user?.id);
  const post = usePost(id);
  const comments = useComments(id);
  const add = useAddComment(id);
  const del = useDeleteComment(id);
  const [text, setText] = useState('');
  const [reportFor, setReportFor] = useState<ReportTarget>(null);
  const canSend = text.trim().length > 0 && text.length <= MAX;

  const send = () => {
    if (!canSend) return;
    add.mutate(text.trim());
    setText('');
  };

  return (
    <Screen edges={['top', 'bottom']} keyboard>
      <ScreenHeader title="Post" onBack={() => router.back()} />
      {post.isError ? (
        <ErrorState message={userMessage(post.error)} onRetry={() => void post.refetch()} />
      ) : post.isPending ? (
        <View style={styles.pad}>
          <Skeleton height={200} />
        </View>
      ) : (
        <FlatList
          data={comments.data ?? []}
          keyExtractor={(c) => String(c.id)}
          ListHeaderComponent={
            <View>
              <PostCard post={post.data} />
              <Text weight="semibold" style={styles.pad}>
                Comments
              </Text>
            </View>
          }
          ListEmptyComponent={
            comments.isPending ? (
              <View style={styles.pad}>
                <Skeleton height={40} />
              </View>
            ) : (
              <EmptyState
                icon="message"
                title="No comments yet"
                message="Start the conversation."
              />
            )
          }
          renderItem={({ item }) => (
            <View style={[styles.comment, { opacity: item.pending ? 0.6 : 1 }]}>
              <Avatar name={item.author.name} uri={item.author.avatarUrl} size={32} />
              <View style={[styles.bubble, { backgroundColor: colors.neutralTint }]}>
                <View style={styles.row}>
                  <Text variant="footnote" weight="semibold" style={styles.flex}>
                    {item.author.name}
                    {item.author.userId === post.data.author.userId ? '  · Author' : ''}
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
                  onPress={() => del.mutate(item.id)}
                />
              ) : null}
              {item.author.userId !== meId && !item.pending ? (
                <IconButton
                  icon="flag"
                  label={`Report comment by ${item.author.name}`}
                  onPress={() => setReportFor({ type: 'comment', id: item.id })}
                />
              ) : null}
            </View>
          )}
        />
      )}
      <ReportSheet target={reportFor} onClose={() => setReportFor(null)} />
      {post.data ? (
        <View
          style={[styles.composer, { borderTopColor: colors.line, backgroundColor: colors.paper }]}
        >
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Write a comment"
            placeholderTextColor={colors.muted}
            accessibilityLabel="Write a comment"
            multiline
            maxLength={MAX}
            style={[styles.input, { color: colors.ink, backgroundColor: colors.neutralTint }]}
          />
          <IconButton icon="send" label="Send comment" disabled={!canSend} onPress={send} />
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  pad: { padding: spacing.md },
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  comment: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  bubble: { flex: 1, borderRadius: radii.md, padding: spacing.sm, gap: 2 },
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
