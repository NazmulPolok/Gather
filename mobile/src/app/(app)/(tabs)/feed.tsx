import { TabScreen } from '@/components/layout/TabScreen';
import { EmptyState } from '@/components/ui/EmptyState';

export default function FeedScreen() {
  return (
    <TabScreen title="News Feed">
      <EmptyState
        icon="news"
        title="Feed is coming soon"
        message="Posts from your friends and communities will appear here."
      />
    </TabScreen>
  );
}
