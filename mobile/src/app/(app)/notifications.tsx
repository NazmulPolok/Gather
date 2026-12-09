import { useRouter } from 'expo-router';

import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { EmptyState } from '@/components/ui/EmptyState';

export default function NotificationsScreen() {
  const router = useRouter();
  return (
    <Screen edges={['top']}>
      <ScreenHeader title="Notifications" onBack={() => router.back()} />
      <EmptyState
        icon="bell"
        title="Notifications are coming soon"
        message="Friend requests and group updates will appear here."
      />
    </Screen>
  );
}
