import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { queryKeys } from '@/api/queryKeys';
import { ensureFreshToken } from '@/auth/session';
import { env } from '@/config/env';

import { decodeFrame, parseUserEvent } from './events';
import { attachSocketLifecycle } from './lifecycle';
import { ReconnectingSocket } from './ReconnectingSocket';
import { useRealtimeStore } from './realtimeStore';
import { toWebSocketUrl } from './wsUrl';

const HEARTBEAT_MS = 25_000;

/** Account-wide socket: tells the inbox when something happened in any conversation. */
export function useUserSocket(): void {
  const queryClient = useQueryClient();

  useEffect(() => {
    const refreshInbox = () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.inbox });
      void queryClient.invalidateQueries({ queryKey: queryKeys.groups });
      void queryClient.invalidateQueries({ queryKey: queryKeys.notifications });
      void queryClient.invalidateQueries({ queryKey: queryKeys.friendRequests });
    };
    const socket = new ReconnectingSocket({
      url: toWebSocketUrl(env.apiUrl, '/api/ws'),
      getToken: ensureFreshToken,
      decode: decodeFrame,
      heartbeatMs: HEARTBEAT_MS,
      onState: (s) => useRealtimeStore.getState().setUserSocket(s),
      onOpen: ({ reconnect }) => {
        // Frames missed while disconnected are gone for good, so refetch instead of trusting the socket.
        if (reconnect) refreshInbox();
      },
      onMessage: (frame) => {
        const event = parseUserEvent(frame);
        if (event.type === 'notification') refreshInbox();
      },
    });
    const detach = attachSocketLifecycle(socket);
    socket.start();
    return () => {
      detach();
      socket.stop();
      useRealtimeStore.getState().setUserSocket('idle');
    };
  }, [queryClient]);
}
