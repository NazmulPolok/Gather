import { useEffect, useState } from 'react'
import { api, type AuthUser, type Group } from '../api/client'
import { UserAvatar } from '../components/UserAvatar'

interface DirectChatStarterModalProps {
  token: string
  currentUser: AuthUser
  onClose: () => void
  onChatSelected: (group: Group) => void
}

export function DirectChatStarterModal({
  token,
  currentUser,
  onClose,
  onChatSelected,
}: DirectChatStarterModalProps) {
  const [users, setUsers] = useState<AuthUser[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    async function loadUsers() {
      setLoading(true)
      try {
        const friends = await api.getFriendsList(token)
        if (friends && friends.length > 0) {
          setUsers(friends.filter(u => u.id !== currentUser.id))
        } else {
          const list = await api.getUserRecommendations(token, 20)
          setUsers(list.filter(u => u.id !== currentUser.id))
        }
      } catch (err) {
        console.warn('Could not load user list:', err)
      } finally {
        setLoading(false)
      }
    }
    void loadUsers()
  }, [token, currentUser.id])

  // Live platform user search on search input change
  useEffect(() => {
    const q = searchQuery.trim()
    if (!q) return

    let active = true
    const timer = setTimeout(async () => {
      try {
        const found = await api.searchUsers(token, q, 15)
        if (!active) return
        setUsers(found.filter(u => u.id !== currentUser.id).map(u => ({
          id: u.id,
          email: '',
          first_name: u.first_name,
          last_name: u.last_name,
          username: u.username,
          nickname: u.nickname,
          avatar_url: u.avatar_url,
        })))
      } catch (err) {
        console.warn('Could not search users:', err)
      }
    }, 200)

    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [searchQuery, token, currentUser.id])

  const filteredUsers = searchQuery.trim()
    ? users
    : users.filter(u => {
        const q = searchQuery.toLowerCase()
        return (
          u.first_name.toLowerCase().includes(q) ||
          u.last_name.toLowerCase().includes(q) ||
          u.username.toLowerCase().includes(q)
        )
      })

  async function handleStartChat(peer: AuthUser) {
    setBusy(true)
    setError('')
    try {
      const directChat = await api.getOrCreateDirectChat(token, peer.id)
      onChatSelected(directChat)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not initiate chat')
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
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">New Direct Message</h3>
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

        {/* Search */}
        <div className="my-3 relative">
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search by name or @username..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {/* User list */}
        <div className="flex-1 overflow-y-auto space-y-1.5 pr-1 py-1">
          {loading ? (
            <div className="text-center py-8 text-xs text-slate-400">Loading contacts...</div>
          ) : filteredUsers.map(peer => (
            <button
              key={peer.id}
              type="button"
              disabled={busy}
              onClick={() => handleStartChat(peer)}
              className="w-full flex items-center gap-3 p-2.5 rounded-2xl hover:bg-slate-100 dark:hover:bg-slate-800/60 transition text-left border border-transparent hover:border-slate-200 dark:hover:border-slate-700/60"
            >
              <UserAvatar
                fallback={`${peer.first_name} ${peer.last_name}`}
                avatarUrl={peer.avatar_url}
                size={38}
              />
              <div className="flex-1 min-w-0">
                <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                  {peer.first_name} {peer.last_name}
                </div>
                <div className="text-[11px] text-slate-400">
                  @{peer.username}
                </div>
              </div>
              <div className="text-xs font-medium text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 px-2.5 py-1 rounded-xl">
                Chat
              </div>
            </button>
          ))}
          {!loading && filteredUsers.length === 0 && (
            <div className="text-center py-6 text-xs text-slate-400">No users found.</div>
          )}
        </div>

        {error && <p className="text-xs text-rose-500 mt-2 text-center">{error}</p>}
      </div>
    </div>
  )
}
