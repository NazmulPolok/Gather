import { TabScreen } from '@/components/layout/TabScreen';
import { EmptyState } from '@/components/ui/EmptyState';

export default function ChatsScreen() {
  return (
    <TabScreen title="Chats">
      <EmptyState
        icon="message"
        title="Chats are coming soon"
        message="Your groups and direct messages will appear here."
      />
    </TabScreen>
  );
}
