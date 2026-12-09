import { useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { userMessage } from '@/api/errors';
import { absoluteMediaUrl } from '@/api/media';
import { feedApi } from '@/auth/session';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { EmptyState, ErrorState } from '@/components/ui/EmptyState';
import { ListRow } from '@/components/ui/ListRow';
import { Text } from '@/components/ui/Text';
import { useToast } from '@/components/ui/Toast';
import { FeedList } from '@/features/feed/FeedList';
import {
  useCommunity,
  useCommunityActions,
  useCommunityFeed,
  useJoinRequests,
} from '@/features/feed/queries';
import { useTheme } from '@/theme/ThemeProvider';
import { fixedColors, spacing } from '@/theme/tokens';

export default function SpaceScreen() {
  const router = useRouter();
  const toast = useToast();
  const qc = useQueryClient();
  const { colors } = useTheme();
  const slug = useLocalSearchParams<{ slug: string }>().slug;
  const space = useCommunity(slug);
  const feed = useCommunityFeed(slug);
  const c = space.data;
  const actions = useCommunityActions(slug);
  const requests = useJoinRequests(slug, !!c?.isAdmin && c.pendingRequestsCount > 0);
  const [leaving, setLeaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);

  const remove = async () => {
    setBusy(true);
    try {
      await feedApi.deleteCommunity(slug);
      void qc.invalidateQueries({ queryKey: ['communities'] });
      void qc.invalidateQueries({ queryKey: ['feed'] });
      toast.show('Space deleted', 'success');
      router.replace('/spaces');
    } catch (e) {
      toast.show(userMessage(e), 'error');
      setBusy(false);
      setDeleting(false);
    }
  };

  if (space.isError) {
    return (
      <Screen edges={['top']}>
        <ScreenHeader title="Space" onBack={() => router.back()} />
        <ErrorState message={userMessage(space.error)} onRetry={() => void space.refetch()} />
      </Screen>
    );
  }

  const banner = absoluteMediaUrl(c?.bannerUrl);
  const header = c ? (
    <View>
      {banner ? (
        <Image source={{ uri: banner }} style={styles.banner} contentFit="cover" />
      ) : (
        <View style={[styles.banner, { backgroundColor: colors.tint }]} />
      )}
      <View style={styles.info}>
        <Avatar name={c.name} uri={c.avatarUrl} size={64} />
        <Text variant="headline" weight="bold">
          {c.name}
        </Text>
        <Text variant="footnote" tone="muted">
          {c.privacy === 'private' ? 'Private community' : 'Public page'} · {c.memberCount} member
          {c.memberCount === 1 ? '' : 's'}
          {c.joinRule === 'approval' ? ' · Approval required' : ''}
        </Text>
        {c.description ? <Text>{c.description}</Text> : null}
        <View style={styles.row}>
          {c.isAdmin ? null : c.isMember ? (
            <Button
              label="Leave"
              variant="secondary"
              loading={actions.leave.isPending}
              onPress={() => setLeaving(true)}
            />
          ) : c.isPending ? (
            <Button label="Request sent" variant="secondary" disabled onPress={() => undefined} />
          ) : (
            <Button
              label={c.joinRule === 'approval' ? 'Request to join' : 'Join'}
              loading={actions.join.isPending}
              onPress={() => actions.join.mutate()}
            />
          )}
          {c.canPost ? (
            <Button
              label="Post here"
              variant="secondary"
              icon="edit"
              onPress={() => router.push({ pathname: '/compose', params: { space: c.slug } })}
            />
          ) : null}
        </View>
        {c.isAdmin && c.pendingRequestsCount > 0 ? (
          <View>
            <Text weight="semibold">Join requests ({c.pendingRequestsCount})</Text>
            {(requests.data ?? []).map((r) => (
              <ListRow
                key={r.userId}
                title={r.name}
                subtitle={`@${r.username}`}
                leading={<Avatar name={r.name} uri={r.avatarUrl} size={40} />}
                trailing={
                  <View style={styles.row}>
                    <Button
                      label="Approve"
                      size="sm"
                      disabled={actions.approve.isPending}
                      onPress={() => actions.approve.mutate(r.userId)}
                    />
                    <Button
                      label="Decline"
                      size="sm"
                      variant="secondary"
                      disabled={actions.reject.isPending}
                      onPress={() => actions.reject.mutate(r.userId)}
                    />
                  </View>
                }
              />
            ))}
          </View>
        ) : null}
        {c.isAdmin ? (
          <ListRow title="Delete this space" destructive onPress={() => setDeleting(true)} />
        ) : null}
      </View>
    </View>
  ) : undefined;

  const blocked = c && !c.isMember && !c.isAdmin && c.privacy === 'private';

  return (
    <Screen edges={['top']}>
      <ScreenHeader title={c?.name ?? 'Space'} onBack={() => router.back()} />
      {blocked ? (
        <View>
          {header}
          <EmptyState
            icon="lock"
            title="This is a private community"
            message="Join it to see the posts."
          />
        </View>
      ) : (
        <FeedList
          posts={feed.posts}
          loading={feed.isPending || !c}
          refreshing={feed.isRefetching && !feed.isFetchingNextPage}
          onRefresh={() => {
            void feed.refetch();
            void space.refetch();
          }}
          onEnd={() => feed.hasNextPage && !feed.isFetchingNextPage && void feed.fetchNextPage()}
          fetchingMore={feed.isFetchingNextPage}
          header={header}
          empty={
            <EmptyState
              icon="news"
              title="No posts yet"
              message="Posts in this space will show up here."
            />
          }
        />
      )}
      <ConfirmSheet
        visible={leaving}
        onClose={() => setLeaving(false)}
        title={`Leave ${c?.name ?? 'this space'}?`}
        message="You will stop seeing its posts."
        confirmLabel="Leave"
        destructive
        onConfirm={() => {
          setLeaving(false);
          actions.leave.mutate();
        }}
      />
      <ConfirmSheet
        visible={deleting}
        onClose={() => setDeleting(false)}
        title="Delete this space?"
        message="The space and its posts are removed for everyone. This cannot be undone."
        confirmLabel="Delete space"
        destructive
        loading={busy}
        typedConfirmation={c?.slug}
        onConfirm={() => void remove()}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  banner: { width: '100%', height: 120, backgroundColor: fixedColors.mediaBackdrop },
  info: { padding: spacing.lg, gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
});
