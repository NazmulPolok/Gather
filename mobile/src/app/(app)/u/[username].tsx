import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';

import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { EmptyState } from '@/components/ui/EmptyState';
import { isValidUsername } from '@/lib/links';

export default function UserProfileScreen() {
  const router = useRouter();
  const { username } = useLocalSearchParams<{ username: string }>();
  // Deep-link input is untrusted: reject anything that is not a valid username before using it.
  if (!isValidUsername(username)) return <Redirect href="/+not-found" />;
  return (
    <Screen edges={['top']}>
      <ScreenHeader title={`@${username}`} onBack={() => router.back()} />
      <EmptyState
        icon="user"
        title="Profiles are coming soon"
        message="Public profiles will open here in an upcoming update."
      />
    </Screen>
  );
}
