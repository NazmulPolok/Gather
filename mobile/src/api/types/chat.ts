export type GroupType = 'group' | 'direct' | 'channel' | 'community';
export type JoinPolicy = 'open' | 'approval';

export type DirectPeer = {
  id: number;
  username: string;
  firstName: string;
  lastName: string;
  avatarUrl: string | null;
};

export type Group = {
  id: number;
  name: string;
  inviteCode: string;
  ownerId: number;
  joinPolicy: JoinPolicy;
  avatarUrl: string | null;
  groupType: GroupType;
  disappearingTimer: number;
  isArchived: boolean;
  isMuted: boolean;
  pinnedMessageId: number | null;
  directPeer: DirectPeer | null;
};

export type InboxLastMessage = {
  id: number;
  preview: string;
  senderName: string;
  isOwn: boolean;
  createdAt: string;
};

export type InboxSummary = {
  groupId: number;
  unreadCount: number;
  lastMessage: InboxLastMessage | null;
};

/** Delivery states. "delivered" is approximate (based on presence), so the UI never over-promises it. */
export type DeliveryStatus = 'sending' | 'failed' | 'sent' | 'delivered' | 'seen';

export type ReplySummary = {
  id: number;
  senderName: string;
  senderUsername: string;
  body: string | null;
  messageType: string;
  imageUrl: string | null;
};

export type Message = {
  /** Server id, or a temporary negative id while the message is pending. */
  id: number;
  groupId: number;
  senderId: number;
  senderName: string;
  senderUsername: string;
  senderAvatarUrl: string | null;
  /** Client-generated idempotency key. Anonymous senders keep ownership of their message through it. */
  clientMsgId: string | null;
  replyToId: number | null;
  replyTo: ReplySummary | null;
  messageType: string;
  body: string | null;
  imageUrl: string | null;
  fileUrl: string | null;
  fileName: string | null;
  fileSize: number | null;
  voiceDuration: number | null;
  isAnonymous: boolean;
  isEdited: boolean;
  isPinned: boolean;
  isForwarded: boolean;
  isE2ee: boolean;
  /** user id (as string) to emoji */
  reactions: Record<string, string>;
  createdAt: string;
  status: DeliveryStatus;
  /** True for messages this device sent (resolved by sender id or `clientMsgId`). */
  mine: boolean;
  /** Device-only: upload progress 0..1 while an attachment is being sent. */
  uploadProgress?: number;
  /** Device-only: local preview for a pending image. Never sent to the server. */
  localUri?: string;
  /** Device-only: waiting in the offline outbox. */
  queued?: boolean;
};

export type SendMessageInput = {
  clientMsgId: string;
  body: string;
  replyToId?: number | null;
  isAnonymous?: boolean;
};

export type UserSearchResult = {
  id: number;
  username: string;
  firstName: string;
  lastName: string;
  avatarUrl: string | null;
  friendStatus: string;
};

export type AttachmentUpload = {
  fileUrl: string;
  fileName: string;
  fileSize: number;
  fileType: string;
};

export type SendAttachmentInput = {
  clientMsgId: string;
  messageType: 'image' | 'video' | 'voice' | 'file';
  imageUrl?: string | null;
  fileUrl?: string | null;
  fileName?: string | null;
  fileSize?: number | null;
  fileType?: string | null;
  voiceDuration?: number | null;
  body?: string | null;
  replyToId?: number | null;
};
