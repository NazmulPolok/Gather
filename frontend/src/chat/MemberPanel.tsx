import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  formatLastSeen,
  type Group,
  type Member,
} from '../api/client'
import { GroupAvatar } from '../components/GroupAvatar'
import { UserAvatar } from '../components/UserAvatar'
import { CameraIcon, PencilIcon, BackupIcon } from './icons'

export function MemberPanel({
  group,
  members,
  currentUserId,
  onlineUserIds,
  onApprove,
  onRemove,
  onLeave,
  onUpdateGroup,
  onUpdateNickname,
  onUpdateRole,
  onUploadPhoto,
  onRemovePhoto,
  photoBusy,
}: {
  group: Group
  members: Member[]
  currentUserId: number
  onlineUserIds: Set<number>
  onApprove: (member: Member) => void
  onRemove: (member: Member) => void
  onLeave: () => void
  onUpdateGroup: (name: string, policy?: Group['join_policy']) => Promise<void>
  onUpdateNickname: (member: Member, nickname: string | null) => Promise<void>
  onUpdateRole?: (member: Member, role: Member['role']) => Promise<void>
  onUploadPhoto?: (file: File) => Promise<void>
  onRemovePhoto?: () => Promise<void>
  photoBusy?: boolean
}) {
  const activeMembers = members.filter(member => member.status === 'active')
  const pending = members.filter(member => member.status === 'pending')
  const isAdmin =
    group.owner_id === currentUserId ||
    members.some(
      member => member.user_id === currentUserId && member.role === 'admin' && member.status === 'active'
    )
  const displayName = (member: Member) =>
    [member.first_name, member.last_name].filter(Boolean).join(' ') || member.username

  const [panelName, setPanelName] = useState(group.name)
  const [panelPolicy, setPanelPolicy] = useState<Group['join_policy']>(group.join_policy)
  const [panelBusy, setPanelBusy] = useState(false)
  const [editingNickUserId, setEditingNickUserId] = useState<number | null>(null)
  const [nicknameInput, setNicknameInput] = useState('')
  const [nickBusy, setNickBusy] = useState(false)
  const [pendingPanelFile, setPendingPanelFile] = useState<File | null>(null)
  const [pendingPanelPreview, setPendingPanelPreview] = useState<string | null>(null)
  const panelFileInputRef = useRef<HTMLInputElement | null>(null)

  function handlePanelFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    e.target.value = ''
    if (file.size > 10 * 1024 * 1024) {
      alert('Group photo cannot exceed 10MB.')
      return
    }
    setPendingPanelFile(file)
    setPendingPanelPreview(URL.createObjectURL(file))
  }

  async function handleSavePanelPhoto() {
    if (!pendingPanelFile || !onUploadPhoto) return
    try {
      await onUploadPhoto(pendingPanelFile)
      setPendingPanelFile(null)
      setPendingPanelPreview(null)
    } catch {
      // ignore
    }
  }

  function handleCancelPanelPhoto() {
    setPendingPanelFile(null)
    setPendingPanelPreview(null)
  }

  useEffect(() => {
    setPanelName(group.name)
    setPanelPolicy(group.join_policy)
  }, [group.name, group.join_policy])

  async function handleSaveSettings(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!panelName.trim()) return
    setPanelBusy(true)
    try {
      await onUpdateGroup(panelName.trim(), panelPolicy)
    } finally {
      setPanelBusy(false)
    }
  }

  function startEditNickname(member: Member) {
    setEditingNickUserId(member.user_id)
    setNicknameInput(member.nickname || '')
  }

  async function submitNickname(member: Member, val: string | null) {
    setNickBusy(true)
    try {
      await onUpdateNickname(member, val)
      setEditingNickUserId(null)
    } finally {
      setNickBusy(false)
    }
  }

  return (
    <div className="members-panel">
      <div className="members-title">
        <div>
          <p className="eyebrow">YOUR CIRCLE</p>
          <h2>Group details & members</h2>
          <p>{activeMembers.length} people in this group</p>
        </div>
        <div className="members-title-actions">
          <span className="member-count-large">{activeMembers.length}</span>
          <button className="leave-group-button" onClick={onLeave}>
            Leave group
          </button>
        </div>
      </div>

      {isAdmin && (
        <section className="group-settings-section">
          <div className="member-section-label">GROUP SETTINGS (ADMIN)</div>
          <div className="settings-field">
            <label>Group photo</label>
            <div className="group-photo-card">
              <div className="group-photo-preview">
                <GroupAvatar
                  avatarUrl={pendingPanelPreview || group.avatar_url}
                  name={group.name}
                  size={58}
                />
              </div>
              <div className="group-photo-actions">
                <input
                  ref={panelFileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  style={{ display: 'none' }}
                  onChange={handlePanelFileChange}
                />
                {pendingPanelFile ? (
                  <>
                    <div className="group-photo-btn-row">
                      <button
                        type="button"
                        className="button button-primary button-sm save-photo-btn"
                        onClick={() => void handleSavePanelPhoto()}
                        disabled={photoBusy}
                      >
                        <BackupIcon size={14} className="icon-mr" />
                        <span>{photoBusy ? 'Saving…' : 'Save'}</span>
                      </button>
                      <button
                        type="button"
                        className="outline-button button-sm"
                        onClick={handleCancelPanelPhoto}
                        disabled={photoBusy}
                      >
                        Cancel
                      </button>
                    </div>
                    <span className="pending-photo-hint">
                      Photo selected: <strong>{pendingPanelFile.name}</strong>. Click <b>Save</b> to
                      apply.
                    </span>
                  </>
                ) : (
                  <>
                    <div className="group-photo-btn-row">
                      <button
                        type="button"
                        className="button button-primary button-sm"
                        onClick={() => panelFileInputRef.current?.click()}
                        disabled={photoBusy}
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <CameraIcon className="w-4 h-4" /> Choose photo from PC
                        </span>
                      </button>
                      {group.avatar_url && onRemovePhoto && (
                        <button
                          type="button"
                          className="outline-button button-sm"
                          onClick={() => void onRemovePhoto()}
                          disabled={photoBusy}
                        >
                          Remove photo
                        </button>
                      )}
                    </div>
                    <span className="group-photo-hint">
                      Admins can upload any JPG, PNG, WebP or GIF from their PC (up to 10MB).
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>
          <form className="rename-group-form" onSubmit={handleSaveSettings}>
            <div className="settings-field">
              <label htmlFor="member-panel-group-name">Group name</label>
              <input
                id="member-panel-group-name"
                value={panelName}
                onChange={e => setPanelName(e.target.value)}
                maxLength={100}
                placeholder="Group name"
                required
              />
            </div>
            <div className="settings-field">
              <label htmlFor="member-panel-join-policy">Who can join?</label>
              <select
                id="member-panel-join-policy"
                value={panelPolicy}
                onChange={e => setPanelPolicy(e.target.value as Group['join_policy'])}
              >
                <option value="open">Anyone with the code</option>
                <option value="approval">Admin approval</option>
              </select>
            </div>
            <button
              className="button button-primary"
              type="submit"
              disabled={
                panelBusy ||
                !panelName.trim() ||
                (panelName.trim() === group.name && panelPolicy === group.join_policy)
              }
            >
              {panelBusy ? 'Saving changes…' : 'Save group settings'}
            </button>
          </form>
        </section>
      )}

      {isAdmin && pending.length > 0 && (
        <section className="pending-section">
          <div className="member-section-label">
            WAITING FOR APPROVAL <span>{pending.length}</span>
          </div>
          {pending.map(member => (
            <div className="member-line" key={member.user_id}>
              <span className="avatar">
                <UserAvatar avatarUrl={member.avatar_url} fallback={displayName(member)} />
              </span>
              <div className="member-info">
                <strong>{displayName(member)}</strong>
                <small>@{member.username} · Requested to join</small>
              </div>
              <button className="approve-button" onClick={() => onApprove(member)}>
                Approve
              </button>
              <button className="remove-member-button" onClick={() => onRemove(member)}>
                Remove
              </button>
            </div>
          ))}
        </section>
      )}

      <section className="active-members">
        <div className="member-section-label">MEMBERS ({activeMembers.length})</div>
        {activeMembers.map(member => {
          const isEditingThis = editingNickUserId === member.user_id
          const hasNickname = Boolean(member.nickname)
          const isSelf = member.user_id === currentUserId
          const memberAvatar = member.avatar_url
          const isOnline = onlineUserIds.has(member.user_id) || isSelf

          return (
            <div className="member-line" key={member.user_id}>
              <span className="avatar">
                <UserAvatar
                  avatarUrl={memberAvatar}
                  fallback={member.nickname || displayName(member)}
                  isOnline={isOnline}
                />
              </span>
              <div className="member-info">
                <div className="member-info-header">
                  <strong>{member.nickname || displayName(member)}</strong>
                  {isOnline ? (
                    <span className="online-badge-pill" title="Active now">
                      <span className="online-green-dot" /> Active now
                    </span>
                  ) : (
                    <span
                      className="last-seen-badge"
                      title={
                        member.last_seen_at
                          ? `Last active: ${new Date(member.last_seen_at).toLocaleString()}`
                          : 'Offline'
                      }
                    >
                      {formatLastSeen(member.last_seen_at)}
                    </span>
                  )}
                  {hasNickname && <span className="nickname-tag">Nickname</span>}
                  {member.role === 'admin' && (
                    <span className="admin-pill" title="Group Admin">
                      ADMIN
                    </span>
                  )}
                  {member.role === 'moderator' && (
                    <span className="mod-pill" title="Group Moderator">
                      MODERATOR
                    </span>
                  )}
                  {member.role === 'contributor' && (
                    <span className="contrib-pill" title="Contributor">
                      CONTRIBUTOR
                    </span>
                  )}
                  {isSelf && <span className="you-pill">YOU</span>}
                </div>
                <small>
                  {hasNickname
                    ? `${displayName(member)} (@${member.username})`
                    : `@${member.username}`}
                  {` · ${
                    member.role === 'admin'
                      ? 'Group admin'
                      : member.role === 'moderator'
                      ? 'Group moderator'
                      : member.role === 'contributor'
                      ? 'Contributor'
                      : 'Member'
                  }`}
                </small>

                {isEditingThis && (
                  <form
                    className="member-nick-edit-form"
                    onSubmit={e => {
                      e.preventDefault()
                      void submitNickname(member, nicknameInput.trim() || null)
                    }}
                  >
                    <input
                      type="text"
                      className="member-nick-input"
                      value={nicknameInput}
                      onChange={e => setNicknameInput(e.target.value)}
                      placeholder={`Nickname for ${displayName(member)}`}
                      maxLength={64}
                      autoFocus
                      disabled={nickBusy}
                    />
                    <button type="submit" className="button button-primary button-sm" disabled={nickBusy}>
                      Save
                    </button>
                    {hasNickname && (
                      <button
                        type="button"
                        className="outline-button button-sm"
                        onClick={() => void submitNickname(member, null)}
                        disabled={nickBusy}
                      >
                        Clear
                      </button>
                    )}
                    <button
                      type="button"
                      className="outline-button button-sm"
                      onClick={() => setEditingNickUserId(null)}
                      disabled={nickBusy}
                    >
                      Cancel
                    </button>
                  </form>
                )}
              </div>

              {!isEditingThis && (
                <div className="member-line-actions">
                  {isAdmin && onUpdateRole && !isSelf && member.user_id !== group.owner_id && (
                    <select
                      className="member-role-select"
                      value={member.role}
                      onChange={e => onUpdateRole(member, e.target.value as Member['role'])}
                      title="Assign group role"
                    >
                      <option value="admin">Admin</option>
                      <option value="moderator">Moderator</option>
                      <option value="contributor">Contributor</option>
                      <option value="member">Member</option>
                    </select>
                  )}
                  <button
                    type="button"
                    className="nickname-action-button"
                    onClick={() => startEditNickname(member)}
                    title={hasNickname ? 'Change nickname' : 'Set nickname'}
                  >
                    <span className="inline-flex items-center gap-1">
                      <PencilIcon className="w-3 h-3" /> {hasNickname ? 'Change Nick' : 'Set Nick'}
                    </span>
                  </button>
                  {isAdmin && member.user_id !== currentUserId && (
                    <button className="remove-member-button" onClick={() => onRemove(member)}>
                      Remove
                    </button>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </section>
      <div className="invite-note">
        <svg className="w-4 h-4 text-blue-500 shrink-0 inline-block" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="16" x2="12" y2="12" />
          <line x1="12" y1="8" x2="12.01" y2="8" />
        </svg>
        <p>
          Invite someone by sharing invite code <strong>{group.invite_code}</strong>. They can enter it from
          their Groups panel.
        </p>
      </div>
    </div>
  )
}
