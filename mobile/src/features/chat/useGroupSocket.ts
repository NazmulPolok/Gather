import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';

import { mapMessage } from '@/api/chatMappers';
import { queryKeys } from '@/api/queryKeys';
import { chatApi, ensureFreshToken } from '@/auth/session';
import { useSessionStore } from '@/auth/sessionStore';
import { env } from '@/config/env';
import { decodeFrame, parseGroupEvent, type GroupEvent } from '@/realtime/events';
import { attachSocketLifecycle } from '@/realtime/lifecycle';
import { ReconnectingSocket, type ConnectionState } from '@/realtime/ReconnectingSocket';
import { toWebSocketUrl } from '@/realtime/wsUrl';

import { applyMessageEvent, type MessageEvent } from './messageMerge';
import { updateConversation } from './queries';

const TYPING_TTL_MS = 5_000;

export type GroupSocketState = {
  connection: ConnectionState;
  onlineUserIds: ReadonlySet<number>;
  /** Display names of people currently typing (anonymous typers appear as "Someone"). */
  typing: readonly string[];
  sendTyping: (isTyping: boolean) => void;
  /** Tells the server (and the other side) that this conversation was read. Falls back to REST. */
  markRead: () => void;
};

function toMessageEvent(event: GroupEvent, selfId: number): MessageEvent | null {
  switch (event.type) {
    case 'new_message':
      return { type: 'new_message', message: mapMessage(event.message, selfId) };
    case 'message_ack':
      return {
        type: 'message_ack',
        messageId: event.message_id,
        status: event.delivery_status === 'seen' ? 'seen' : 'delivered',
      };
    case 'messages_delivered':
      return { type: 'messages_delivered' };
    case 'messages_read':
      return { type: 'messages_read', byUserId: event.user_id };
    case 'message_reaction':
      return { type: 'message_reaction', messageId: event.message_id, reactions: event.reactions };
    case 'delete_message':
      return { type: 'delete_message', messageId: event.message_id };
    case 'edit_message':
      return {
        type: 'edit_message',
        messageId: event.message_id,
        body: event.body ?? null,
        editedAt: event.edited_at ?? null,
      };
    case 'message_pinned':
      return { type: 'message_pinned', messageId: event.message_id };
    case 'message_unpinned':
      return { type: 'message_unpinned', messageId: event.message_id };
    default:
      return null;
  }
}

/** Live updates for one open conversation. Events are written straight into the query cache. */
export function useGroupSocket(groupId: number, direct: boolean): GroupSocketState {
  const queryClient = useQueryClient();
  const socketRef = useRef<ReconnectingSocket | null>(null);
  const [connection, setConnection] = useState<ConnectionState>('idle');
  const [onlineUserIds, setOnline] = useState<ReadonlySet<number>>(new Set());
  const [typing, setTyping] = useState<Record<string, number>>({});

  useEffect(() => {
    const selfId = () => useSessionStore.getState().user?.id ?? 0;
    const typingTimers = new Map<string, ReturnType<typeof setTimeout>>();

    const clearTyping = (name: string) => {
      const timer = typingTimers.get(name);
      if (timer) clearTimeout(timer);
      typingTimers.delete(name);
      setTyping((t) => {
        const { [name]: _removed, ...rest } = t;
        return rest;
      });
    };

    const socket = new ReconnectingSocket({
      url: toWebSocketUrl(env.apiUrl, `/api/groups/${groupId}/ws`),
      getToken: ensureFreshToken,
      decode: decodeFrame,
      onState: setConnection,
      onOpen: ({ reconnect }) => {
        // WebSocket delivery is not durable: after a reconnect, refetch the latest page and merge it.
        if (reconnect)
          void queryClient.invalidateQueries({ queryKey: queryKeys.messages(groupId) });
      },
      onMessage: (frame) => {
        const event = parseGroupEvent(frame);
        switch (event.type) {
          case 'presence_state':
            setOnline(new Set(event.online_user_ids));
            return;
          case 'presence':
            setOnline((prev) => {
              const next = new Set(prev);
              if (event.is_online) next.add(event.user_id);
              else next.delete(event.user_id);
              return next;
            });
            return;
          case 'typing': {
            const name = event.is_anonymous ? 'Someone' : event.name;
            if (!event.is_typing) {
              clearTyping(name);
              return;
            }
            const existing = typingTimers.get(name);
            if (existing) clearTimeout(existing);
            typingTimers.set(
              name,
              setTimeout(() => clearTyping(name), TYPING_TTL_MS),
            );
            setTyping((t) => ({ ...t, [name]: Date.now() }));
            return;
          }
          default: {
            const messageEvent = toMessageEvent(event, selfId());
            if (!messageEvent) return;
            updateConversation(queryClient, groupId, (list) =>
              applyMessageEvent(list, messageEvent, { selfId: selfId(), direct }),
            );
            if (
              messageEvent.type === 'message_pinned' ||
              messageEvent.type === 'message_unpinned'
            ) {
              void queryClient.invalidateQueries({ queryKey: queryKeys.groups });
            }
            if (messageEvent.type === 'new_message') {
              void queryClient.invalidateQueries({ queryKey: queryKeys.inbox });
              clearTyping(messageEvent.message.senderName);
            }
          }
        }
      },
    });
    socketRef.current = socket;
    const detach = attachSocketLifecycle(socket);
    socket.start();
    return () => {
      detach();
      socket.stop();
      socketRef.current = null;
      typingTimers.forEach((t) => clearTimeout(t));
    };
  }, [groupId, direct, queryClient]);

  const sendTyping = useCallback((isTyping: boolean) => {
    socketRef.current?.send({ type: 'typing', is_typing: isTyping, is_anonymous: false });
  }, []);

  const markRead = useCallback(() => {
    const sent = socketRef.current?.send({ type: 'mark_read' }) ?? false;
    if (!sent) void chatApi.markRead(groupId).catch(() => undefined);
    void queryClient.invalidateQueries({ queryKey: queryKeys.inbox });
  }, [groupId, queryClient]);

  return { connection, onlineUserIds, typing: Object.keys(typing), sendTyping, markRead };
}
