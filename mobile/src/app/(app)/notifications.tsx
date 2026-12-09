import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { userMessage } from '@/api/errors';
import { queryKeys } from '@/api/queryKeys';
import type { AppNotification } from '@/api/types/social';
import { socialApi } from '@/auth/session';
import { Icon, type IconName } from '@/components/icons/Icon';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState } from '@/components/ui/EmptyState';
import { ListRow } from '@/components/ui/ListRow';
import { Text } from '@/components/ui/Text';
import { useToast } from '@/components/ui/Toast';
import { useNotifications } from '@/features/social/queries';
import { formatInboxTime } from '@/lib/time';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

const ICON: Record<AppNotification['type'], IconName> = {
  join_request: 'users',
  message: 'message',
  mention: 'message',
  friend_request: 'user',
  friend_accepted: 'check-circle',
};

export function describeNotification(n: AppNotification): string {
  switch (n.type) {
    case 'join_request':
      return `${n.actorName} wants to join ${n.groupName ?? 'your group'}`;
    case 'friend_request':
      return `${n.actorName} sent you a friend request`;
    case 'friend_accepted':
      return `${n.actorName} accepted your friend request`;
    case 'mention':
      return `${n.actorName} mentioned you in ${n.groupName ?? 'a chat'}`;
    default:
      return `New message from ${n.actorName}${n.groupName ? ` in ${n.groupName}` : ''}`;
  }
}

export default function NotificationsScreen() {
  const router = useRouter();
  const toast = useToast();
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const feed = useNotifications();
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.notifications });
    void queryClient.invalidateQueries({ queryKey: queryKeys.friendRequests });
    void queryClient.invalidateQueries({ queryKey: queryKeys.friends });
  };

  const attempt = async (work: () => Promise<unknown>) => {
    try {
      await work();
      refresh();
    } catch (e) {
      toast.show(userMessage(e), 'error');
    }
  };

  const respond = (n: AppNotification, action: 'accept' | 'decline') =>
    attempt(() =>
      n.type === 'friend_request'
        ? action === 'accept'
          ? socialApi.accept(n.actorId)
          : socialApi.decline(n.actorId)
        : socialApi.respondToRequest(n.id, action),
    );

  const open = (n: AppNotification) => {
    if (!n.read) void attempt(() => socialApi.markNotificationRead(n.id));
    if ((n.type === 'message' || n.type === 'mention') && n.groupId) {
      router.push({ pathname: '/chat/[id]', params: { id: String(n.groupId) } });
    } else if (n.type === 'friend_request' || n.type === 'friend_accepted') {
      router.push({ pathname: '/u/[username]', params: { username: n.actorUsername } });
    }
  };

  const items = feed.data?.items ?? [];
  return (
    <Screen edges={['top']}>
      <ScreenHeader
        title="Notifications"
        onBack={() => router.back()}
        trailing={
          (feed.data?.unreadCount ?? 0) > 0 ? (
            <Button
              label="Mark all read"
              size="sm"
              variant="ghost"
              onPress={() => void attempt(socialApi.markAllNotificationsRead)}
            />
          ) : undefined
        }
      />
      {feed.isError && !feed.data ? (
        <ErrorState message={userMessage(feed.error)} onRetry={() => void feed.refetch()} />
      ) : items.length === 0 && !feed.isPending ? (
        <EmptyState
          icon="bell"
          title="You're all caught up"
          message="Friend requests, join requests and mentions appear here."
        />
      ) : (
        <ScrollView
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={feed.isRefetching} onRefresh={refresh} />}
        >
          {items.map((n) => {
            const actionable =
              (n.type === 'join_request' || n.type === 'friend_request') && n.resolution === null;
            return (
              <View key={n.id}>
                <ListRow
                  title={describeNotification(n)}
                  subtitle={
                    n.resolution
                      ? `${n.resolution === 'accepted' ? 'Accepted' : 'Declined'} · ${formatInboxTime(n.createdAt)}`
                      : formatInboxTime(n.createdAt)
                  }
                  leading={
                    <Icon name={ICON[n.type]} color={n.read ? colors.muted : colors.primary} />
                  }
                  trailing={
                    n.read ? undefined : (
                      <View
                        style={[styles.dot, { backgroundColor: colors.primary }]}
                        accessibilityLabel="Unread"
                      />
                    )
                  }
                  onPress={() => open(n)}
                />
                {actionable ? (
                  <View style={styles.actions}>
                    <Button
                      label="Decline"
                      size="sm"
                      variant="secondary"
                      onPress={() => void respond(n, 'decline')}
                    />
                    <Button label="Accept" size="sm" onPress={() => void respond(n, 'accept')} />
                  </View>
                ) : null}
              </View>
            );
          })}
          <Text variant="caption" tone="muted" style={styles.foot}>
            Showing your latest 50 notifications.
          </Text>
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { paddingBottom: spacing.huge },
  dot: { width: 10, height: 10, borderRadius: 5 },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg + 40,
    paddingBottom: spacing.sm,
  },
  foot: { textAlign: 'center', padding: spacing.lg },
});
