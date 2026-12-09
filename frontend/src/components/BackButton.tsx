import type { ButtonHTMLAttributes } from 'react'

interface BackButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  label: string
  /** "pill" is a bordered button for page headers; "link" is a quiet inline control. */
  variant?: 'pill' | 'link'
}

/** One consistent "go back" control used by every feature, so navigation looks the same everywhere. */
export default function BackButton({ label, variant = 'pill', className = '', type = 'button', ...rest }: BackButtonProps) {
  return (
    <button type={type} className={`ui-back ui-back-${variant} ${className}`.trim()} {...rest}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <polyline points="15 18 9 12 15 6" />
      </svg>
      <span>{label}</span>
    </button>
  )
}
