import type { BottomTabBarProps } from 'expo-router/js-tabs';

import type { IconName } from '../icons/Icon';

import { TabBar, type TabItem } from './TabBar';

const TAB_META: Record<string, { label: string; icon: IconName }> = {
  feed: { label: 'Feed', icon: 'news' },
  chats: { label: 'Chats', icon: 'message' },
  watch: { label: 'Watch', icon: 'play' },
  shop: { label: 'Shop', icon: 'shop' },
  profile: { label: 'Profile', icon: 'user' },
};

/** Adapts router tab state to the presentational `TabBar`. */
export function AppTabBar({ state, navigateToTab }: BottomTabBarProps) {
  const items: TabItem[] = state.routes.flatMap((route) => {
    const meta = TAB_META[route.name];
    return meta ? [{ key: route.name, ...meta }] : [];
  });
  const activeKey = state.routes[state.index]?.name ?? 'feed';
  return (
    <TabBar
      items={items}
      activeKey={activeKey}
      onSelect={(key) => {
        const route = state.routes.find((r) => r.name === key);
        if (route) navigateToTab(route.key);
      }}
    />
  );
}
