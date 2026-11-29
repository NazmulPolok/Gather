import { useState } from 'react'

export interface StaffMember {
  id: string
  name: string
  email: string
  role: 'owner' | 'manager' | 'fulfillment' | 'support'
  joinedDate: string
  avatar?: string
}

interface StaffManagementModalProps {
  staffList: StaffMember[]
  onAddStaff: (staff: StaffMember) => void
  onRemoveStaff: (id: string) => void
  onClose: () => void
}

export function StaffManagementModal({
  staffList,
  onAddStaff,
  onRemoveStaff,
  onClose,
}: StaffManagementModalProps) {
  const [showAddForm, setShowAddForm] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<StaffMember['role']>('manager')

  function handleAdd(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim() || !email.trim()) return
    onAddStaff({
      id: `staff_${Date.now()}`,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      role,
      joinedDate: 'Today',
    })
    setName('')
    setEmail('')
    setShowAddForm(false)
  }

  const roleLabels = {
    owner: { title: 'Store Owner', color: 'bg-purple-50 text-purple-700 border-purple-200' },
    manager: { title: 'Store Manager', color: 'bg-blue-50 text-blue-700 border-blue-200' },
    fulfillment: { title: 'Order Fulfillment', color: 'bg-amber-50 text-amber-700 border-amber-200' },
    support: { title: 'Customer Support', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="relative w-full max-w-lg overflow-hidden rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 sm:p-7 text-slate-800 dark:text-slate-100 flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
              </svg>
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Staff & Team Permissions</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Collaborator access & role-based permissions</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            aria-label="Close"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Content list */}
        <div className="flex-1 overflow-y-auto space-y-3 py-3 pr-1 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-700 dark:text-slate-300">Team Members ({staffList.length})</span>
            <button
              type="button"
              onClick={() => setShowAddForm(v => !v)}
              className="px-3 py-1 bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 font-semibold rounded-xl hover:bg-blue-100 transition"
            >
              + Invite Collaborator
            </button>
          </div>

          {showAddForm && (
            <form onSubmit={handleAdd} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-2.5">
              <span className="font-bold text-slate-800 dark:text-slate-200 block">Invite New Staff Member</span>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Full Name</label>
                  <input
                    type="text"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="e.g. Sarah Jenkins"
                    required
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Email Address</label>
                  <input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="sarah@brand.com"
                    required
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Store Role</label>
                <select
                  value={role}
                  onChange={e => setRole(e.target.value as any)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                >
                  <option value="manager">Store Manager (Products, Orders, Builder)</option>
                  <option value="fulfillment">Fulfillment Specialist (Pack, Dispatch, Track)</option>
                  <option value="support">Customer Support (Order Status, Inquiries)</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="px-3 py-1.5 text-slate-500 hover:text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-blue-600 text-white font-semibold rounded-xl hover:bg-blue-700 transition shadow-xs"
                >
                  Send Invitation
                </button>
              </div>
            </form>
          )}

          {/* Members List */}
          <div className="space-y-2">
            {staffList.map(s => {
              const rMeta = roleLabels[s.role] || roleLabels.support
              return (
                <div
                  key={s.id}
                  className="flex items-center justify-between p-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                >
                  <div className="flex items-center gap-3">
                    <div className="h-9 w-9 rounded-xl bg-gradient-to-tr from-blue-500 to-indigo-600 text-white font-bold flex items-center justify-center text-xs shrink-0 shadow-xs">
                      {s.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <span className="font-bold text-slate-900 dark:text-white block text-xs">
                        {s.name}
                      </span>
                      <span className="text-[11px] text-slate-400 block">{s.email}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${rMeta.color}`}>
                      {rMeta.title}
                    </span>
                    {s.role !== 'owner' && (
                      <button
                        type="button"
                        onClick={() => onRemoveStaff(s.id)}
                        className="p-1 text-slate-400 hover:text-rose-600 transition"
                        title="Remove staff access"
                        aria-label="Remove staff access"
                      >
                        <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <line x1="18" y1="6" x2="6" y2="18" />
                          <line x1="6" y1="6" x2="18" y2="18" />
                        </svg>
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
