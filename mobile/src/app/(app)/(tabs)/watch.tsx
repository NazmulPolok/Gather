import { TabScreen } from '@/components/layout/TabScreen';
import { EmptyState } from '@/components/ui/EmptyState';

export default function WatchScreen() {
  return (
    <TabScreen title="Watch">
      <EmptyState
        icon="play"
        title="Watch is coming soon"
        message="Videos and channels will appear here in a later release."
      />
    </TabScreen>
  );
}
