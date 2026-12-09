/** Small trailing chevron for call-to-action buttons (replaces typed "→" characters). */
export default function ForwardIcon({ size = 14 }: { size?: number }) {
  return (
    <svg className="ui-forward-icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="9 18 15 12 9 6" />
    </svg>
  )
}
