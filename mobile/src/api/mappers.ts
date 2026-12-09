import { z } from 'zod';

import type { AuthSession, AuthUser } from './types/auth';

// Zod guards the payloads most likely to drift; everything else is mapped structurally.
const userSchema = z.object({
  id: z.number(),
  email: z.string(),
  first_name: z.string(),
  last_name: z.string(),
  username: z.string(),
  avatar_url: z.string().nullable().optional(),
  nickname: z.string().nullable().optional(),
});

const tokenResponseSchema = z.object({ access_token: z.string().min(1), user: userSchema });

export function mapUser(raw: unknown): AuthUser {
  const u = userSchema.parse(raw);
  return {
    id: u.id,
    email: u.email,
    firstName: u.first_name,
    lastName: u.last_name,
    username: u.username,
    avatarUrl: u.avatar_url ?? null,
    nickname: u.nickname ?? null,
  };
}

export function mapSession(raw: unknown): AuthSession {
  const t = tokenResponseSchema.parse(raw);
  return { accessToken: t.access_token, user: mapUser(t.user) };
}
