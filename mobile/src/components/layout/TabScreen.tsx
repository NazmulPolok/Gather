import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useUnreadCount } from '@/features/social/queries';

import { CountBadge } from '../ui/Badge';
import { IconButton } from '../ui/IconButton';

import { Screen } from './Screen';
import { ScreenHeader } from './ScreenHeader';

/** Standard tab page: large title with search and notifications actions. Unread count arrives in Phase 6. */
export function TabScreen({ title, children }: { title: string; children: ReactNode }) {
  const router = useRouter();
  const unread = useUnreadCount();
  return (
    <Screen edges={['top']}>
      <ScreenHeader
        title={title}
        large
        trailing={
          <View style={{ flexDirection: 'row' }}>
            <IconButton icon="search" label="Search" onPress={() => router.push('/search')} />
            <View>
              <IconButton
                icon="bell"
                label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
                onPress={() => router.push('/notifications')}
              />
              {unread > 0 ? (
                <View style={{ position: 'absolute', top: 2, right: 2 }} pointerEvents="none">
                  <CountBadge count={unread} />
                </View>
              ) : null}
            </View>
          </View>
        }
      />
      {children}
    </Screen>
  );
}
