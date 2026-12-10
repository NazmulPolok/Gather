import { useQueryClient } from '@tanstack/react-query';
import * as Crypto from 'expo-crypto';
import { useCallback } from 'react';

import { isApiError, userMessage } from '@/api/errors';
import { queryKeys } from '@/api/queryKeys';
import type { Message } from '@/api/types/chat';
import { chatApi } from '@/auth/session';
import { useSessionStore } from '@/auth/sessionStore';
import { useToast } from '@/components/ui/Toast';

import {
  confirmSent,
  createPendingMessage,
  isPending,
  markByClientId,
  removeMessage,
  toggleReaction,
  updateMessage,
} from './messageMerge';
import { dequeue, enqueue } from './outbox';
import { updateConversation, type ConversationData } from './queries';

const RATE_LIMIT_COPY = "You're sending messages too fast. Wait a moment and try again.";

export function useMessageActions(groupId: number) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const user = useSessionStore((s) => s.user);

  const update = useCallback(
    (fn: (messages: Message[]) => Message[]) => updateConversation(queryClient, groupId, fn),
    [queryClient, groupId],
  );

  const failureToast = useCallback(
    (e: unknown) =>
      toast.show(isApiError(e) && e.status === 429 ? RATE_LIMIT_COPY : userMessage(e), 'error'),
    [toast],
  );

  const deliver = useCallback(
    async (pending: Message) => {
      const clientMsgId = pending.clientMsgId;
      if (!clientMsgId || !pending.body) return;
      update((list) => markByClientId(list, clientMsgId, 'sending'));
      try {
        const saved = await chatApi.sendMessage(groupId, {
          clientMsgId,
          body: pending.body,
          replyToId: pending.replyToId,
          isAnonymous: pending.isAnonymous,
        });
        update((list) => confirmSent(list, clientMsgId, saved));
        void queryClient.invalidateQueries({ queryKey: queryKeys.inbox });
      } catch (e) {
        if (isApiError(e) && e.isNetwork) {
          // Offline: keep the text in the persistent outbox; it is sent in order when the network returns.
          const saved = enqueue({
            clientMsgId,
            groupId,
            body: pending.body,
            replyToId: pending.replyToId,
            isAnonymous: pending.isAnonymous,
            createdAt: pending.createdAt,
          });
          if (saved) {
            update((list) =>
              updateMessage(markByClientId(list, clientMsgId, 'sending'), pending.id, {
                queued: true,
              }),
            );
            return;
          }
        }
        update((list) => markByClientId(list, clientMsgId, 'failed'));
        failureToast(e);
      }
    },
    [update, groupId, queryClient, failureToast],
  );

  const send = useCallback(
    async (body: string, options: { replyTo: Message | null; anonymous: boolean }) => {
      const text = body.trim();
      if (!text || !user) return;
      const pending = createPendingMessage({
        groupId,
        clientMsgId: Crypto.randomUUID(),
        body: text,
        replyTo: options.replyTo,
        isAnonymous: options.anonymous,
        sender: {
          id: user.id,
          name: `${user.firstName} ${user.lastName}`.trim(),
          username: user.username,
          avatarUrl: user.avatarUrl,
        },
      });
      update((list) => [...list, pending]);
      await deliver(pending);
    },
    [user, groupId, update, deliver],
  );

  const retry = useCallback((message: Message) => deliver(message), [deliver]);

  const remove = useCallback(
    async (message: Message) => {
      const key = queryKeys.messages(groupId);
      if (isPending(message)) {
        if (message.clientMsgId) dequeue(message.clientMsgId);
        update((list) => removeMessage(list, message.id));
        return;
      }
      const snapshot = queryClient.getQueryData<ConversationData>(key);
      update((list) => removeMessage(list, message.id));
      try {
        await chatApi.deleteMessage(groupId, message.id);
        void queryClient.invalidateQueries({ queryKey: queryKeys.inbox });
      } catch (e) {
        if (snapshot) queryClient.setQueryData(key, snapshot);
        failureToast(e);
      }
    },
    [groupId, queryClient, update, failureToast],
  );

  const react = useCallback(
    async (message: Message, emoji: string) => {
      if (!user || isPending(message)) return;
      const before = message.reactions;
      update((list) =>
        updateMessage(list, message.id, { reactions: toggleReaction(before, user.id, emoji) }),
      );
      try {
        await chatApi.react(groupId, message.id, emoji);
      } catch (e) {
        update((list) => updateMessage(list, message.id, { reactions: before }));
        failureToast(e);
      }
    },
    [user, groupId, update, failureToast],
  );

  /** Saves new text for one of your messages. Returns whether the server accepted it. */
  const edit = useCallback(
    async (message: Message, body: string): Promise<boolean> => {
      try {
        const saved = await chatApi.editMessage(groupId, message.id, body);
        update((list) => updateMessage(list, message.id, { body: saved.body, isEdited: true }));
        void queryClient.invalidateQueries({ queryKey: queryKeys.inbox });
        return true;
      } catch (e) {
        failureToast(e);
        return false;
      }
    },
    [groupId, queryClient, update, failureToast],
  );

  return { send, retry, remove, react, edit };
}
