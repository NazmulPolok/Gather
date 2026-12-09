import { FlashList } from '@shopify/flash-list';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';

import { userMessage } from '@/api/errors';
import { queryKeys } from '@/api/queryKeys';
import { chatApi } from '@/auth/session';
import { TabScreen } from '@/components/layout/TabScreen';
import { ActionSheet } from '@/components/ui/ActionSheet';
import { EmptyState, ErrorState } from '@/components/ui/EmptyState';
import { IconButton } from '@/components/ui/IconButton';
import { SearchBar } from '@/components/ui/SearchBar';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { buildInbox, type InboxFilter, type InboxItem } from '@/features/chat/inbox';
import { InboxRow } from '@/features/chat/InboxRow';
import { useGroups, useInboxSummary } from '@/features/chat/queries';
import { PushPrompt } from '@/features/push/PushPrompt';
import { spacing } from '@/theme/tokens';

const SEGMENTS = [
  { value: 'all', label: 'All' },
  { value: 'groups', label: 'Groups' },
  { value: 'direct', label: 'Direct' },
  { value: 'archived', label: 'Archived' },
] as const;

function InboxSkeleton() {
  return (
    <View style={styles.skeleton} accessibilityLabel="Loading conversations">
      {Array.from({ length: 7 }, (_, i) => (
        <View key={i} style={styles.skeletonRow}>
          <Skeleton width={48} height={48} radius={24} />
          <View style={styles.skeletonText}>
            <Skeleton width="55%" height={14} />
            <Skeleton width="80%" height={12} />
          </View>
        </View>
      ))}
    </View>
  );
}

export default function ChatsScreen() {
  const router = useRouter();
  const toast = useToast();
  const queryClient = useQueryClient();
  const groups = useGroups();
  const summary = useInboxSummary();
  const [filter, setFilter] = useState<InboxFilter>('all');
  const [search, setSearch] = useState('');
  const [menuFor, setMenuFor] = useState<InboxItem | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const items = useMemo(
    () => buildInbox(groups.data ?? [], summary.data ?? [], filter, search),
    [groups.data, summary.data, filter, search],
  );

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([groups.refetch(), summary.refetch()]);
    setRefreshing(false);
  }, [groups, summary]);

  const open = useCallback(
    (item: InboxItem) =>
      router.push({ pathname: '/chat/[id]', params: { id: String(item.group.id) } }),
    [router],
  );

  const runToggle = useCallback(
    async (kind: 'archive' | 'mute', item: InboxItem) => {
      setMenuFor(null);
      try {
        await (kind === 'archive'
          ? chatApi.toggleArchive(item.group.id)
          : chatApi.toggleMute(item.group.id));
        await queryClient.invalidateQueries({ queryKey: queryKeys.groups });
      } catch (e) {
        toast.show(userMessage(e), 'error');
      }
    },
    [queryClient, toast],
  );

  const loading = groups.isPending && !groups.data;

  return (
    <TabScreen title="Chats">
      <View style={styles.controls}>
        <View style={styles.searchRow}>
          <View style={styles.flex}>
            <SearchBar value={search} onChangeText={setSearch} placeholder="Search chats" />
          </View>
          <IconButton icon="plus" label="New chat" onPress={() => router.push('/new-chat')} />
        </View>
        <SegmentedControl segments={SEGMENTS} value={filter} onChange={setFilter} />
      </View>
      <PushPrompt />
      {loading ? (
        <InboxSkeleton />
      ) : groups.isError && !groups.data ? (
        <ErrorState message={userMessage(groups.error)} onRetry={() => void groups.refetch()} />
      ) : (
        <FlashList
          data={items}
          keyExtractor={(item) => String(item.group.id)}
          renderItem={({ item }) => (
            <InboxRow item={item} onPress={open} onLongPress={setMenuFor} />
          )}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />
          }
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            search ? (
              <EmptyState icon="search" title="No matches" message="Try a different name." />
            ) : filter === 'archived' ? (
              <EmptyState
                icon="archive"
                title="Nothing archived"
                message="Archived chats appear here."
              />
            ) : (
              <EmptyState
                icon="message"
                title="No conversations yet"
                message="Start a direct message, create a group, or join one with an invite code."
                actionLabel="New chat"
                onAction={() => router.push('/new-chat')}
              />
            )
          }
        />
      )}
      <ActionSheet
        visible={!!menuFor}
        onClose={() => setMenuFor(null)}
        title={menuFor?.title}
        actions={
          menuFor
            ? [
                {
                  key: 'archive',
                  label: menuFor.group.isArchived ? 'Unarchive' : 'Archive',
                  icon: 'archive',
                  onPress: () => void runToggle('archive', menuFor),
                },
                {
                  key: 'mute',
                  label: menuFor.group.isMuted ? 'Unmute notifications' : 'Mute notifications',
                  icon: menuFor.group.isMuted ? 'bell' : 'bell-off',
                  onPress: () => void runToggle('mute', menuFor),
                },
              ]
            : []
        }
      />
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  controls: { paddingHorizontal: spacing.lg, gap: spacing.md, paddingBottom: spacing.sm },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  skeleton: { padding: spacing.lg, gap: spacing.lg },
  skeletonRow: { flexDirection: 'row', gap: spacing.md, alignItems: 'center' },
  skeletonText: { flex: 1, gap: spacing.sm },
});
