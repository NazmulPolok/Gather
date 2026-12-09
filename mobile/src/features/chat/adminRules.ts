import type { Group } from '@/api/types/chat';

// Mirrors backend/app/services/permissions.py and routers/members.py. The server stays the authority;
// these rules only decide which controls to show or disable.
export type Role = 'admin' | 'moderator' | 'contributor' | 'member';

export type Member = {
  userId: number;
  firstName: string;
  lastName: string;
  username: string;
  avatarUrl: string | null;
  role: Role;
  status: 'active' | 'pending';
  nickname: string | null;
  isOnline: boolean;
};

type Ctx = {
  group: Pick<Group, 'ownerId' | 'groupType'>;
  selfId: number;
  members: readonly Member[];
};

export function isOwner(ctx: Ctx, userId: number): boolean {
  return ctx.group.ownerId === userId;
}

export function isAdmin(ctx: Ctx): boolean {
  const me = ctx.members.find((m) => m.userId === ctx.selfId);
  return isOwner(ctx, ctx.selfId) || me?.role === 'admin';
}

export function isDirect(ctx: Ctx): boolean {
  return ctx.group.groupType === 'direct';
}

/** Pins and the disappearing timer: both people in a direct chat, admins only elsewhere. */
export function canChangeChatSettings(ctx: Ctx): boolean {
  return isDirect(ctx) || isAdmin(ctx);
}

export function canEditGroup(ctx: Ctx): boolean {
  return !isDirect(ctx) && isAdmin(ctx);
}

export function canApprove(ctx: Ctx): boolean {
  const me = ctx.members.find((m) => m.userId === ctx.selfId);
  return isAdmin(ctx) || me?.role === 'moderator';
}

export type RemoveCheck = { allowed: true } | { allowed: false; reason: string };

export function canRemoveMember(ctx: Ctx, target: Member): RemoveCheck {
  if (isDirect(ctx))
    return { allowed: false, reason: 'Members cannot be removed from a direct chat.' };
  if (!isAdmin(ctx)) return { allowed: false, reason: 'Only admins can remove members.' };
  if (target.userId === ctx.selfId)
    return { allowed: false, reason: 'Use Leave group to remove yourself.' };
  if (isOwner(ctx, target.userId))
    return { allowed: false, reason: 'The group owner cannot be removed.' };
  if (target.role === 'admin' && target.status === 'active' && !isOwner(ctx, ctx.selfId)) {
    return { allowed: false, reason: 'Only the group owner can remove another admin.' };
  }
  return { allowed: true };
}

export function canChangeRole(ctx: Ctx, target: Member): boolean {
  return isAdmin(ctx) && !isOwner(ctx, target.userId) && target.status === 'active';
}

export function roleLabel(ctx: Ctx, m: Member): string | null {
  if (isOwner(ctx, m.userId)) return 'Owner';
  if (m.role === 'admin') return 'Admin';
  if (m.role === 'moderator') return 'Moderator';
  return null;
}
