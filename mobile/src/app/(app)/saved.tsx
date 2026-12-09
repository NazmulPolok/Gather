import { useRouter } from 'expo-router';

import { userMessage } from '@/api/errors';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { EmptyState, ErrorState } from '@/components/ui/EmptyState';
import { FeedList } from '@/features/feed/FeedList';
import { useSavedPosts } from '@/features/feed/queries';

export default function SavedScreen() {
  const router = useRouter();
  const saved = useSavedPosts();
  return (
    <Screen edges={['top']}>
      <ScreenHeader title="Saved posts" onBack={() => router.back()} />
      {saved.isError ? (
        <ErrorState message={userMessage(saved.error)} onRetry={() => void saved.refetch()} />
      ) : (
        <FeedList
          posts={saved.data ?? []}
          loading={saved.isPending}
          refreshing={saved.isRefetching}
          onRefresh={() => void saved.refetch()}
          empty={
            <EmptyState
              icon="bookmark"
              title="Nothing saved yet"
              message="Tap the bookmark on a post to keep it here."
            />
          }
        />
      )}
    </Screen>
  );
}
