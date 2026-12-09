import type { ReactElement } from 'react'
import type { ReactionType } from './feedData'
import { REACTIONS } from './feedData'

const GLYPHS: Record<ReactionType, ReactElement> = {
  like: <path d="M7 11v9H4v-9h3zm0 0 4-7a2 2 0 0 1 2 2v3h5a2 2 0 0 1 2 2.3l-1 6A2 2 0 0 1 17 19H7" />,
  love: <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />,
  care: <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10zM9 11h6" />,
  haha: <><circle cx="12" cy="12" r="8" /><path d="M8.5 12.5c.8 2.2 2 3 3.5 3s2.7-.8 3.5-3zM9 9.5h.01M15 9.5h.01" /></>,
  wow: <><circle cx="12" cy="12" r="8" /><circle cx="12" cy="15.5" r="1.8" /><path d="M9 9.5h.01M15 9.5h.01" /></>,
  sad: <><circle cx="12" cy="12" r="8" /><path d="M8.5 16c.8-1.4 2-2 3.5-2s2.7.6 3.5 2M9 9.5h.01M15 9.5h.01" /></>,
  angry: <><circle cx="12" cy="12" r="8" /><path d="M8 8.5l2.5 1M16 8.5l-2.5 1M8.5 16c.8-1.4 2-2 3.5-2s2.7.6 3.5 2" /></>,
}

/** Vector reaction badge. Replaces the system emoji so it renders identically on every device. */
export default function ReactionIcon({ type, size = 22 }: { type: ReactionType; size?: number }) {
  const color = REACTIONS.find(r => r.key === type)?.color ?? '#64748b'
  const inner = Math.round(size * 0.62)
  return (
    <span className="reaction-glyph" style={{ width: size, height: size, background: color }}>
      <svg width={inner} height={inner} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {GLYPHS[type]}
      </svg>
    </span>
  )
}
