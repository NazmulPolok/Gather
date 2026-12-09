import NetInfo from '@react-native-community/netinfo';
import { AppState } from 'react-native';

import type { ReconnectingSocket } from './ReconnectingSocket';

/** Reconnects on foreground and pauses/resumes with connectivity. Returns a cleanup function. */
export function attachSocketLifecycle(socket: ReconnectingSocket): () => void {
  const appSub = AppState.addEventListener('change', (state) => {
    if (state === 'active') socket.reconnectNow();
  });
  const unsubscribeNet = NetInfo.addEventListener((s) => {
    socket.setOnline(s.isConnected !== false && s.isInternetReachable !== false);
  });
  return () => {
    appSub.remove();
    unsubscribeNet();
  };
}
