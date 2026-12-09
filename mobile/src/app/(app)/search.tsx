import { useRouter } from 'expo-router';

import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { EmptyState } from '@/components/ui/EmptyState';

export default function SearchScreen() {
  const router = useRouter();
  return (
    <Screen edges={['top']}>
      <ScreenHeader title="Search" onBack={() => router.back()} />
      <EmptyState
        icon="search"
        title="Search is coming soon"
        message="Find people and groups here in an upcoming update."
      />
    </Screen>
  );
}
