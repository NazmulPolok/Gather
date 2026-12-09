import { z } from 'zod';

// Events sent by the backend (see mobile/docs/API_CONTRACT.md). Unknown or malformed frames become
// `{ type: 'unknown' }` so a new server event can never crash the app.

const id = z.number();

const groupEventSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('new_message'), message: z.unknown() }),
  z.object({ type: z.literal('message_ack'), message_id: id, delivery_status: z.string() }),
  z.object({ type: z.literal('messages_delivered'), user_id: id }),
  z.object({ type: z.literal('messages_read'), user_id: id }),
  z.object({
    type: z.literal('typing'),
    user_id: id,
    name: z.string(),
    is_typing: z.boolean(),
    is_anonymous: z.boolean().default(false),
  }),
  z.object({ type: z.literal('presence'), user_id: id, is_online: z.boolean() }),
  z.object({ type: z.literal('presence_state'), online_user_ids: z.array(id) }),
  z.object({
    type: z.literal('message_reaction'),
    message_id: id,
    reactions: z.record(z.string(), z.string()),
  }),
  z.object({ type: z.literal('delete_message'), message_id: id }),
  z.object({
    type: z.literal('edit_message'),
    message_id: id,
    body: z.string().nullable().optional(),
    edited_at: z.string().optional(),
  }),
  z.object({ type: z.literal('message_pinned'), message_id: id }),
  z.object({ type: z.literal('message_unpinned'), message_id: id }),
]);

export type GroupEvent = z.infer<typeof groupEventSchema> | { type: 'unknown' };

export function parseGroupEvent(raw: unknown): GroupEvent {
  const parsed = groupEventSchema.safeParse(raw);
  return parsed.success ? parsed.data : { type: 'unknown' };
}

const userEventSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('hello') }),
  z.object({ type: z.literal('pong') }),
  z.object({
    type: z.literal('notification'),
    notification_type: z.string().optional(),
    group_id: z.number().nullable().optional(),
  }),
]);

export type UserEvent = z.infer<typeof userEventSchema> | { type: 'unknown' };

export function parseUserEvent(raw: unknown): UserEvent {
  const parsed = userEventSchema.safeParse(raw);
  return parsed.success ? parsed.data : { type: 'unknown' };
}

/** Decodes a text frame; returns undefined for anything that is not a JSON object. */
export function decodeFrame(data: unknown): unknown {
  if (typeof data !== 'string') return undefined;
  try {
    const value: unknown = JSON.parse(data);
    return typeof value === 'object' && value !== null ? value : undefined;
  } catch {
    return undefined;
  }
}
