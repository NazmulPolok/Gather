import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef } from 'react';

import { isApiError } from '@/api/errors';
import { queryKeys } from '@/api/queryKeys';
import { chatApi } from '@/auth/session';
import { useToast } from '@/components/ui/Toast';
import { useAppActive } from '@/hooks/useAppActive';
import { useOnline } from '@/hooks/useOnline';
import { useRealtimeStore } from '@/realtime/realtimeStore';

import { confirmSent } from './messageMerge';
import { flushOutbox, queued, type OutboxItem } from './outbox';
import { updateConversation } from './queries';

export function classifyFlushError(e: unknown): 'network' | 'retry-later' | 'permanent' {
  if (!isApiError(e)) return 'network';
  if (e.isNetwork || e.status >= 500 || e.status === 401) return 'network';
  if (e.status === 429) return 'retry-later';
  return 'permanent';
}

/**
 * Sends queued offline messages, in order, whenever the app is online and active (and after the account
 * socket reconnects). One run at a time; `client_msg_id` makes a repeated send harmless.
 */
export function useOutboxFlush(): void {
  const queryClient = useQueryClient();
  const toast = useToast();
  const online = useOnline();
  const active = useAppActive();
  const socket = useRealtimeStore((s) => s.userSocket);
  const running = useRef(false);

  const flush = useCallback(async () => {
    if (running.current || queued().length === 0) return;
    running.current = true;
    try {
      const result = await flushOutbox(
        async (item: OutboxItem) => {
          const saved = await chatApi.sendMessage(item.groupId, {
            clientMsgId: item.clientMsgId,
            body: item.body,
            replyToId: item.replyToId,
            isAnonymous: item.isAnonymous,
          });
          updateConversation(queryClient, item.groupId, (list) =>
            confirmSent(list, item.clientMsgId, saved),
          );
        },
        classifyFlushError,
        () => void queryClient.invalidateQueries({ queryKey: queryKeys.inbox }),
        () => toast.show("A message you wrote offline couldn't be sent and was removed.", 'error'),
      );
      if (result.sent > 0) void queryClient.invalidateQueries({ queryKey: queryKeys.inbox });
    } finally {
      running.current = false;
    }
  }, [queryClient, toast]);

  useEffect(() => {
    if (online && active) void flush();
  }, [online, active, socket, flush]);
}
