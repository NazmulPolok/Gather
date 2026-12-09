import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { IconButton } from '../ui/IconButton';

import { Screen } from './Screen';
import { ScreenHeader } from './ScreenHeader';

/** Standard tab page: large title with search and notifications actions. Unread count arrives in Phase 6. */
export function TabScreen({ title, children }: { title: string; children: ReactNode }) {
  const router = useRouter();
  return (
    <Screen edges={['top']}>
      <ScreenHeader
        title={title}
        large
        trailing={
          <View style={{ flexDirection: 'row' }}>
            <IconButton icon="search" label="Search" onPress={() => router.push('/search')} />
            <IconButton
              icon="bell"
              label="Notifications"
              onPress={() => router.push('/notifications')}
            />
          </View>
        }
      />
      {children}
    </Screen>
  );
}
