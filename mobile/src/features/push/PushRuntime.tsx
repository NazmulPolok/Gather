import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';

import { useAppActive } from '@/hooks/useAppActive';
import { useActiveChat } from '@/features/chat/activeChat';
import { useGroups, useInboxSummary } from '@/features/chat/queries';

import { ensureChannels } from './channels';
import { registerPushToken } from './pushToken';
import { routeForPush } from './routing';

// Foreground behavior: show pushes, except for the conversation that is open on screen.
Notifications.setNotificationHandler({
  handleNotification: async (notification) => {
    const data = notification.request.content.data as { groupId?: number } | undefined;
    const open = useActiveChat.getState().groupId;
    const hide = open !== null && data?.groupId === open;
    return {
      shouldShowBanner: !hide,
      shouldShowList: !hide,
      shouldPlaySound: !hide,
      shouldSetBadge: true,
    };
  },
});

/** Mounted once inside the signed-in app: channels, token registration, tap routing and badge sync. */
export function PushRuntime() {
  const router = useRouter();
  const active = useAppActive();
  const inbox = useInboxSummary();
  useGroups();
  const unread = (inbox.data ?? []).reduce((n, s) => n + s.unreadCount, 0);

  useEffect(() => {
    void ensureChannels();
  }, []);

  // Register on start and whenever the app returns to the foreground (covers token rotation).
  useEffect(() => {
    if (active) void registerPushToken().catch(() => undefined);
  }, [active]);

  useEffect(() => {
    const sub = Notifications.addPushTokenListener(
      () => void registerPushToken().catch(() => undefined),
    );
    return () => sub.remove();
  }, []);

  // Warm start: a tap while the app is running or in the background.
  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const route = routeForPush(response.notification.request.content.data);
      if (route) router.push(route as never);
    });
    return () => sub.remove();
  }, [router]);

  // Cold start: the app was opened by tapping a notification.
  const last = Notifications.useLastNotificationResponse();
  const lastId = last?.notification.request.identifier;
  useEffect(() => {
    if (!last) return;
    const route = routeForPush(last.notification.request.content.data);
    if (route) router.push(route as never);
    // Only react to a new notification identifier.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastId]);

  useEffect(() => {
    void Notifications.setBadgeCountAsync(unread).catch(() => undefined);
  }, [unread]);

  return null;
}
