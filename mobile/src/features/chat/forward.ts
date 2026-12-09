export type ForwardResult = {
  forwardedCount: number;
  skippedGroupIds: number[];
};

export function parseForwardResult(raw: unknown): ForwardResult {
  const r = (raw ?? {}) as { forwarded_count?: unknown; skipped_group_ids?: unknown };
  return {
    forwardedCount: typeof r.forwarded_count === 'number' ? r.forwarded_count : 0,
    skippedGroupIds: Array.isArray(r.skipped_group_ids)
      ? r.skipped_group_ids.filter((n): n is number => typeof n === 'number')
      : [],
  };
}

/** Honest summary: never claims "forwarded" for chats the server skipped. */
export function forwardSummary(result: ForwardResult, requested: number): string {
  const { forwardedCount: sent, skippedGroupIds: skipped } = result;
  if (sent === 0) return 'The message could not be forwarded to the selected chats.';
  const chats = (n: number) => `${n} chat${n === 1 ? '' : 's'}`;
  if (skipped.length === 0 && sent === requested) return `Forwarded to ${chats(sent)}.`;
  return `Forwarded to ${chats(sent)}. ${chats(skipped.length)} could not receive it.`;
}
