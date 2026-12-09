import type { Message } from '@/api/types/chat';

export function msg(over: Partial<Message> & { id: number }): Message {
  return {
    groupId: 1,
    senderId: 2,
    senderName: 'Sam Lee',
    senderUsername: 'sam',
    senderAvatarUrl: null,
    clientMsgId: null,
    replyToId: null,
    replyTo: null,
    messageType: 'text',
    body: `m${over.id}`,
    imageUrl: null,
    fileUrl: null,
    fileName: null,
    fileSize: null,
    voiceDuration: null,
    isAnonymous: false,
    isEdited: false,
    isPinned: false,
    isForwarded: false,
    isE2ee: false,
    reactions: {},
    createdAt: `2026-12-09T10:${String(Math.abs(over.id) % 60).padStart(2, '0')}:00Z`,
    status: 'sent',
    mine: false,
    ...over,
  };
}
