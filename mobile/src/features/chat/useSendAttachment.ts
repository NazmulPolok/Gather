import { useQueryClient } from '@tanstack/react-query';
import * as Crypto from 'expo-crypto';
import * as ImageManipulator from 'expo-image-manipulator';
import { useCallback } from 'react';

import { isApiError, userMessage } from '@/api/errors';
import { queryKeys } from '@/api/queryKeys';
import type { AttachmentUpload, Message } from '@/api/types/chat';
import { uploadFile, type UploadHandle } from '@/api/upload';
import { chatApi, ensureFreshToken } from '@/auth/session';
import { useSessionStore } from '@/auth/sessionStore';
import { useToast } from '@/components/ui/Toast';
import { env } from '@/config/env';
import { useOnline } from '@/hooks/useOnline';

import {
  confirmSent,
  createPendingMessage,
  markByClientId,
  removeMessage,
  updateMessage,
} from './messageMerge';
import { updateConversation } from './queries';
import {
  extensionOf,
  validateAttachment,
  type AttachmentKind,
  type PickedFile,
} from './uploadRules';

const OFFLINE_COPY = "Photos, videos and files can't be sent offline. Connect and try again.";
const IMAGE_MAX_EDGE = 1600;
const IMAGE_QUALITY = 0.8;
const SIZE_BEFORE_COMPRESS = 400 * 1024;

type Job = {
  groupId: number;
  file: PickedFile;
  kind: AttachmentKind;
  replyToId: number | null;
  voiceDuration: number | null;
  handle?: UploadHandle;
};

// Files for in-flight or failed uploads, keyed by clientMsgId, so "tap to retry" can upload again.
const jobs = new Map<string, Job>();

export function hasUploadJob(clientMsgId: string | null | undefined): boolean {
  return !!clientMsgId && jobs.has(clientMsgId);
}

const MESSAGE_TYPE = { image: 'image', video: 'video', voice: 'voice', document: 'file' } as const;

function mimeFor(kind: AttachmentKind, name: string, given?: string | null): string {
  if (given) return given;
  const ext = extensionOf(name);
  if (kind === 'image')
    return ext === '.png'
      ? 'image/png'
      : ext === '.gif'
        ? 'image/gif'
        : ext === '.webp'
          ? 'image/webp'
          : 'image/jpeg';
  if (kind === 'video') return ext === '.mov' ? 'video/quicktime' : 'video/mp4';
  if (kind === 'voice')
    return ext === '.mp3' ? 'audio/mpeg' : ext === '.wav' ? 'audio/wav' : 'audio/mp4';
  return 'application/octet-stream';
}

/** Resizes and recompresses photos (not GIFs) so uploads are fast and under the server limit. */
async function prepareImage(file: PickedFile): Promise<PickedFile> {
  const ext = extensionOf(file.name);
  if (ext === '.gif' || (file.size !== null && file.size < SIZE_BEFORE_COMPRESS && ext !== '.png'))
    return file;
  try {
    const out = await ImageManipulator.manipulateAsync(
      file.uri,
      [{ resize: { width: IMAGE_MAX_EDGE } }],
      { compress: IMAGE_QUALITY, format: ImageManipulator.SaveFormat.JPEG },
    );
    return {
      uri: out.uri,
      name: file.name.replace(/\.[^.]+$/, '') + '.jpg',
      size: null,
      mimeType: 'image/jpeg',
    };
  } catch {
    return file;
  }
}

export function useAttachmentSender(groupId: number) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const online = useOnline();
  const user = useSessionStore((s) => s.user);

  const update = useCallback(
    (fn: (messages: Message[]) => Message[]) => updateConversation(queryClient, groupId, fn),
    [queryClient, groupId],
  );

  const run = useCallback(
    async (clientMsgId: string, pendingId: number) => {
      const job = jobs.get(clientMsgId);
      if (!job) return;
      update((list) => markByClientId(list, clientMsgId, 'sending'));
      update((list) => updateMessage(list, pendingId, { uploadProgress: 0 }));
      try {
        const prepared = job.kind === 'image' ? await prepareImage(job.file) : job.file;
        const isImage = job.kind === 'image';
        const handle = uploadFile({
          url: `${env.apiUrl}/api/groups/${job.groupId}/${isImage ? 'upload-image' : 'upload-attachment'}`,
          token: await ensureFreshToken(),
          file: {
            uri: prepared.uri,
            name: prepared.name,
            mimeType: mimeFor(job.kind, prepared.name, prepared.mimeType),
          },
          onProgress: (f) =>
            update((list) => updateMessage(list, pendingId, { uploadProgress: f })),
        });
        job.handle = handle;
        const result = (await handle.promise) as Record<string, unknown>;
        const upload: AttachmentUpload | null = isImage
          ? null
          : {
              fileUrl: String(result.file_url),
              fileName: String(result.file_name),
              fileSize: Number(result.file_size),
              fileType: String(result.file_type),
            };
        const saved = await chatApi.sendAttachment(job.groupId, {
          clientMsgId,
          messageType: MESSAGE_TYPE[job.kind],
          imageUrl: isImage ? String(result.image_url) : null,
          fileUrl: upload?.fileUrl ?? null,
          fileName: upload?.fileName ?? job.file.name,
          fileSize: upload?.fileSize ?? null,
          fileType: upload?.fileType ?? null,
          voiceDuration: job.voiceDuration,
          replyToId: job.replyToId,
        });
        jobs.delete(clientMsgId);
        update((list) => confirmSent(list, clientMsgId, saved));
        void queryClient.invalidateQueries({ queryKey: queryKeys.inbox });
      } catch (e) {
        if (isApiError(e) && e.code === 'aborted') {
          jobs.delete(clientMsgId);
          update((list) => removeMessage(list, pendingId));
          return;
        }
        update((list) => markByClientId(list, clientMsgId, 'failed'));
        toast.show(
          isApiError(e) && e.status === 429 ? 'Slow down a little and try again.' : userMessage(e),
          'error',
        );
      }
    },
    [update, queryClient, toast],
  );

  const send = useCallback(
    async (
      file: PickedFile,
      options: {
        replyTo?: Message | null;
        kind?: AttachmentKind;
        voiceDuration?: number | null;
      } = {},
    ) => {
      if (!user) return;
      if (!online) {
        toast.show(OFFLINE_COPY, 'error');
        return;
      }
      const check = validateAttachment(file);
      if (!check.ok) {
        toast.show(check.message, 'error');
        return;
      }
      const kind = options.kind ?? check.kind;
      const clientMsgId = Crypto.randomUUID();
      const pending: Message = {
        ...createPendingMessage({
          groupId,
          clientMsgId,
          body: '',
          replyTo: options.replyTo ?? null,
          isAnonymous: false,
          sender: {
            id: user.id,
            name: `${user.firstName} ${user.lastName}`.trim(),
            username: user.username,
            avatarUrl: user.avatarUrl,
          },
        }),
        body: null,
        messageType: MESSAGE_TYPE[kind],
        fileName: file.name,
        fileSize: file.size,
        voiceDuration: options.voiceDuration ?? null,
        localUri: kind === 'image' ? file.uri : undefined,
        uploadProgress: 0,
      };
      jobs.set(clientMsgId, {
        groupId,
        file,
        kind,
        replyToId: options.replyTo?.id ?? null,
        voiceDuration: options.voiceDuration ?? null,
      });
      update((list) => [...list, pending]);
      await run(clientMsgId, pending.id);
    },
    [user, online, groupId, toast, update, run],
  );

  const retry = useCallback(
    async (message: Message) => {
      if (!message.clientMsgId) return;
      if (!online) {
        toast.show(OFFLINE_COPY, 'error');
        return;
      }
      await run(message.clientMsgId, message.id);
    },
    [online, toast, run],
  );

  const cancel = useCallback(
    (message: Message) => {
      const id = message.clientMsgId;
      const job = id ? jobs.get(id) : undefined;
      if (job?.handle) job.handle.cancel();
      else {
        if (id) jobs.delete(id);
        update((list) => removeMessage(list, message.id));
      }
    },
    [update],
  );

  return { send, retry, cancel };
}
