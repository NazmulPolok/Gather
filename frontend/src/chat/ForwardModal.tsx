import { useState } from 'react'
import { api, type Group, type Message } from '../api/client'
import { GroupAvatar } from '../components/GroupAvatar'

interface ForwardModalProps {
  token: string
  message: Message
  groups: Group[]
  onClose: () => void
  onSuccess: (targetGroup: Group) => void
}

export function ForwardModal({
  token,
  message,
  groups,
  onClose,
  onSuccess,
}: ForwardModalProps) {
  const [selectedGroupId, setSelectedGroupId] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [searchQuery, setSearchQuery] = useState('')

  const filteredGroups = groups.filter(g =>
    g.name.toLowerCase().includes(searchQuery.toLowerCase())
  )

  async function handleForward() {
    if (!selectedGroupId) return
    setBusy(true)
    setError('')
    try {
      await api.forwardMessage(token, message.group_id, message.id, selectedGroupId)
      const target = groups.find(g => g.id === selectedGroupId)
      if (target) onSuccess(target)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to forward message')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="relative w-full max-w-md overflow-hidden rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 text-slate-800 dark:text-slate-100 flex flex-col max-h-[85vh]">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
              </svg>
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Forward Message</h3>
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

        {/* Message preview snippet */}
        <div className="my-3 p-3 bg-slate-50 dark:bg-slate-950/70 rounded-2xl border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 italic">
          <div className="font-semibold text-slate-700 dark:text-slate-300 not-italic mb-1">
            {message.sender_name}
          </div>
          <p className="line-clamp-2">{message.body || (message.message_type === 'image' ? '[Photo]' : message.message_type === 'voice' ? '[Voice Message]' : '[Attachment]')}</p>
        </div>

        {/* Search */}
        <div className="relative mb-3">
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search chats to forward to..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {/* Chat selection list */}
        <div className="flex-1 overflow-y-auto space-y-1.5 pr-1 py-1">
          {filteredGroups.map(group => {
            const isSelected = selectedGroupId === group.id
            return (
              <button
                key={group.id}
                type="button"
                onClick={() => setSelectedGroupId(group.id)}
                className={`w-full flex items-center gap-3 p-2.5 rounded-2xl transition text-left ${
                  isSelected
                    ? 'bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800'
                    : 'hover:bg-slate-100 dark:hover:bg-slate-800/60 border border-transparent'
                }`}
              >
                <GroupAvatar name={group.name} avatarUrl={group.avatar_url} size={36} />
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                    {group.name}
                  </div>
                  <div className="text-[11px] text-slate-400 capitalize">
                    {group.group_type || 'Group'}
                  </div>
                </div>
                <div className={`h-4 w-4 rounded-full border flex items-center justify-center ${
                  isSelected ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-300 dark:border-slate-600'
                }`}>
                  {isSelected && (
                    <svg className="w-2.5 h-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                </div>
              </button>
            )
          })}
          {filteredGroups.length === 0 && (
            <div className="text-center py-6 text-xs text-slate-400">No chats found.</div>
          )}
        </div>

        {error && <p className="text-xs text-rose-500 mt-2 text-center">{error}</p>}

        {/* Forward footer action */}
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
            disabled={!selectedGroupId || busy}
            onClick={handleForward}
            className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-xl transition shadow-xs"
          >
            {busy ? 'Forwarding...' : 'Forward'}
          </button>
        </div>
      </div>
    </div>
  )
}
