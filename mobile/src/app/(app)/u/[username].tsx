import { useQueryClient } from '@tanstack/react-query';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { userMessage } from '@/api/errors';
import { chatApi } from '@/auth/session';
import { useSessionStore } from '@/auth/sessionStore';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { Button } from '@/components/ui/Button';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { EmptyState, ErrorState } from '@/components/ui/EmptyState';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Skeleton } from '@/components/ui/Skeleton';
import { Text } from '@/components/ui/Text';
import { useToast } from '@/components/ui/Toast';
import { useFriendStatus } from '@/features/chat/queries';
import { PostCard } from '@/features/feed/PostCard';
import { useUserPosts } from '@/features/feed/queries';
import { PersonRow } from '@/features/social/PersonRow';
import { ProfileHeader } from '@/features/social/ProfileHeader';
import { useFriendAction, useProfile, useUserFriends } from '@/features/social/queries';
import { ReportSheet, type ReportTarget } from '@/features/report/ReportSheet';
import { isValidUsername } from '@/lib/links';
import { spacing } from '@/theme/tokens';

type Tab = 'posts' | 'friends';
const TABS = [
  { value: 'posts', label: 'Posts' },
  { value: 'friends', label: 'Friends' },
] as const;

export default function UserProfileScreen() {
  const { username } = useLocalSearchParams<{ username: string }>();
  if (!isValidUsername(username)) return <Redirect href="/+not-found" />;
  return <ProfileContent username={username} />;
}

function ProfileContent({ username }: { username: string }) {
  const router = useRouter();
  const toast = useToast();
  const queryClient = useQueryClient();
  const me = useSessionStore((s) => s.user);
  const profile = useProfile(username);
  const isSelf = me?.username.toLowerCase() === username.toLowerCase();
  const status = useFriendStatus(profile.data && !isSelf ? profile.data.id : null);
  const friends = useUserFriends(username);
  const act = useFriendAction();
  const [tab, setTab] = useState<Tab>('posts');
  const posts = useUserPosts(username);
  const [reportFor, setReportFor] = useState<ReportTarget>(null);
  const [confirm, setConfirm] = useState<'block' | 'unfriend' | null>(null);
  const [opening, setOpening] = useState(false);

  const targetId = profile.data?.id ?? 0;
  const friendStatus = status.data?.status ?? 'none';

  const message = async () => {
    setOpening(true);
    try {
      const group = await chatApi.openDirect(targetId);
      void queryClient.invalidateQueries({ queryKey: ['groups'] });
      router.push({ pathname: '/chat/[id]', params: { id: String(group.id) } });
    } catch (e) {
      toast.show(userMessage(e), 'error');
    } finally {
      setOpening(false);
    }
  };

  return (
    <Screen edges={['top']}>
      <ScreenHeader title={`@${username}`} onBack={() => router.back()} />
      {profile.isPending ? (
        <View style={styles.loading}>
          <Skeleton width={96} height={96} radius={48} />
          <Skeleton width="50%" height={18} />
        </View>
      ) : profile.isError ? (
        <ErrorState
          title="Profile unavailable"
          message={userMessage(profile.error)}
          onRetry={() => void profile.refetch()}
        />
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          <ProfileHeader profile={profile.data} />
          {isSelf ? (
            <View style={styles.actions}>
              <Button
                label="Edit profile"
                variant="secondary"
                fullWidth
                onPress={() => router.push('/edit-profile')}
              />
            </View>
          ) : (
            <View style={styles.actions}>
              <Button
                label="Message"
                icon="message"
                fullWidth
                loading={opening}
                disabled={friendStatus === 'blocked'}
                onPress={() => void message()}
              />
              {friendStatus === 'none' ? (
                <Button
                  label="Add friend"
                  variant="secondary"
                  fullWidth
                  disabled={act.isPending}
                  onPress={() => act.mutate({ action: 'add', userId: targetId })}
                />
              ) : null}
              {friendStatus === 'pending_sent' ? (
                <Button
                  label="Cancel request"
                  variant="secondary"
                  fullWidth
                  disabled={act.isPending}
                  onPress={() => act.mutate({ action: 'cancel', userId: targetId })}
                />
              ) : null}
              {friendStatus === 'pending_received' ? (
                <View style={styles.pair}>
                  <Button
                    label="Decline"
                    variant="secondary"
                    disabled={act.isPending}
                    onPress={() => act.mutate({ action: 'decline', userId: targetId })}
                  />
                  <Button
                    label="Accept"
                    disabled={act.isPending}
                    onPress={() => act.mutate({ action: 'accept', userId: targetId })}
                  />
                </View>
              ) : null}
              {friendStatus === 'friends' ? (
                <Button
                  label="Unfriend"
                  variant="secondary"
                  fullWidth
                  onPress={() => setConfirm('unfriend')}
                />
              ) : null}
              {friendStatus === 'blocked' ? (
                <Button
                  label="Unblock"
                  variant="secondary"
                  fullWidth
                  onPress={() => act.mutate({ action: 'unblock', userId: targetId })}
                />
              ) : (
                <Button
                  label="Block"
                  variant="ghost"
                  fullWidth
                  onPress={() => setConfirm('block')}
                />
              )}
              <Button
                label="Report account"
                variant="ghost"
                icon="flag"
                fullWidth
                onPress={() => setReportFor({ type: 'user', id: targetId })}
              />
            </View>
          )}
          <View style={styles.tabs}>
            <SegmentedControl segments={TABS} value={tab} onChange={setTab} />
          </View>
          {tab === 'posts' ? (
            posts.isError ? (
              <Text tone="muted" style={styles.note}>
                {userMessage(posts.error)}
              </Text>
            ) : (posts.data ?? []).length === 0 && !posts.isPending ? (
              <EmptyState
                icon="news"
                title="No posts yet"
                message="Posts you are allowed to see appear here."
              />
            ) : (
              (posts.data ?? []).map((p) => <PostCard key={p.id} post={p} />)
            )
          ) : friends.isError ? (
            <Text tone="muted" style={styles.note}>
              {userMessage(friends.error)}
            </Text>
          ) : (friends.data ?? []).length === 0 && !friends.isPending ? (
            <EmptyState
              icon="users"
              title="No friends to show"
              message="This list may be private."
            />
          ) : (
            (friends.data ?? []).map((f) => (
              <PersonRow
                key={f.id}
                person={{
                  id: f.id,
                  username: f.username,
                  name: `${f.firstName} ${f.lastName}`.trim(),
                  avatarUrl: f.avatarUrl,
                }}
                status={f.id === me?.id ? 'self' : 'none'}
              />
            ))
          )}
        </ScrollView>
      )}
      <ReportSheet target={reportFor} onClose={() => setReportFor(null)} />
      <ConfirmSheet
        visible={confirm !== null}
        onClose={() => setConfirm(null)}
        title={confirm === 'block' ? `Block @${username}?` : `Unfriend @${username}?`}
        message={
          confirm === 'block'
            ? 'You will not be able to message each other until you unblock them.'
            : 'You can send a new friend request later.'
        }
        confirmLabel={confirm === 'block' ? 'Block' : 'Unfriend'}
        destructive
        onConfirm={() => {
          const action = confirm === 'block' ? 'block' : 'unfriend';
          setConfirm(null);
          act.mutate({ action, userId: targetId });
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: spacing.huge },
  loading: { alignItems: 'center', gap: spacing.md, padding: spacing.xl },
  actions: { paddingHorizontal: spacing.lg, gap: spacing.sm },
  pair: { flexDirection: 'row', gap: spacing.sm, justifyContent: 'center' },
  tabs: { padding: spacing.lg },
  note: { padding: spacing.lg },
});
