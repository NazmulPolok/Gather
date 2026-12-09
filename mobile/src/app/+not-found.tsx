import { useRouter } from 'expo-router';

import { Screen } from '@/components/layout/Screen';
import { EmptyState } from '@/components/ui/EmptyState';

export default function NotFound() {
  const router = useRouter();
  return (
    <Screen>
      <EmptyState
        icon="search"
        title="Page not found"
        message="This link does not lead anywhere in the app."
        actionLabel="Go to Gather"
        onAction={() => router.replace('/')}
      />
    </Screen>
  );
}
