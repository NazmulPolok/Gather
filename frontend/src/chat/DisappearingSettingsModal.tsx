import { useState } from 'react'
import { api, type Group } from '../api/client'

interface DisappearingSettingsModalProps {
  token: string
  group: Group
  onClose: () => void
  onUpdate: (timerSeconds: number) => void
}

export function DisappearingSettingsModal({
  token,
  group,
  onClose,
  onUpdate,
}: DisappearingSettingsModalProps) {
  const [selectedTimer, setSelectedTimer] = useState<number>(group.disappearing_timer || 0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const options = [
    { label: 'Off', seconds: 0, desc: 'Messages stay in the chat forever unless manually deleted' },
    { label: '24 Hours', seconds: 86400, desc: 'New messages disappear 24 hours after they are sent' },
    { label: '7 Days', seconds: 604800, desc: 'New messages disappear 7 days after they are sent' },
    { label: '90 Days', seconds: 7776000, desc: 'New messages disappear 90 days after they are sent' },
  ]

  async function handleSave() {
    setBusy(true)
    setError('')
    try {
      await api.setDisappearingTimer(token, group.id, selectedTimer)
      onUpdate(selectedTimer)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update disappearing timer')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="relative w-full max-w-md overflow-hidden rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 text-slate-800 dark:text-slate-100">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Disappearing Messages</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Automated ephemerality for privacy</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Options list */}
        <div className="my-5 space-y-2">
          {options.map(opt => {
            const isSelected = selectedTimer === opt.seconds
            return (
              <button
                key={opt.seconds}
                type="button"
                onClick={() => setSelectedTimer(opt.seconds)}
                className={`w-full flex items-start gap-3 p-3.5 rounded-2xl transition text-left border ${
                  isSelected
                    ? 'border-blue-600 bg-blue-50/60 dark:bg-blue-950/40 ring-1 ring-blue-600/30'
                    : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
              >
                <div className={`mt-0.5 h-4 w-4 rounded-full border flex items-center justify-center shrink-0 ${
                  isSelected ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-300 dark:border-slate-600'
                }`}>
                  {isSelected && (
                    <div className="w-1.5 h-1.5 rounded-full bg-white" />
                  )}
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    {opt.label}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {opt.desc}
                  </div>
                </div>
              </button>
            )
          })}
        </div>

        {error && <p className="text-xs text-rose-500 mb-3 text-center">{error}</p>}

        {/* Action buttons */}
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleSave}
            className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-xl transition shadow-xs"
          >
            {busy ? 'Saving...' : 'Apply Timer'}
          </button>
        </div>
      </div>
    </div>
  )
}
