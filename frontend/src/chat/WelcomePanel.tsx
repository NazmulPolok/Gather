import {
  type Group,
} from '../api/client'
import { GroupAvatar } from '../components/GroupAvatar'
import { LockIcon, ArrowUpRightIcon } from './icons'

export function WelcomePanel({
  groups,
  unreadGroups,
  loadingGroups,
  onSelectGroup,
}: {
  groups: Group[]
  unreadGroups: Record<number, number>
  loadingGroups: boolean
  onSelectGroup: (group: Group) => void
}) {
  return (
    <div className="dashboard">
      <div className="dashboard-heading">
        <div>
          <p className="eyebrow">A PLACE FOR YOUR PEOPLE</p>
          <h1>Your chats & groups</h1>
          <p>End-to-end encrypted messaging, calls, voice notes, and group spaces.</p>
        </div>
      </div>
      <div className="dashboard-section-title">
        <h2>My conversations</h2>
        <span>{groups.length}</span>
      </div>
      {loadingGroups ? (
        <div className="dashboard-empty">
          <span className="spinner" /> Loading groups…
        </div>
      ) : groups.length ? (
        <div className="dashboard-group-grid">
          {groups.map((group, index) => (
            <button
              key={group.id}
              className={`dashboard-group-card tone-card-${index % 5} ${
                unreadGroups[group.id] ? 'group-unread' : ''
              }`}
              onClick={() => onSelectGroup(group)}
            >
              <span className={`group-avatar tone-${index % 5}`}>
                <GroupAvatar avatarUrl={group.avatar_url} name={group.name} />
              </span>
              <span className="dashboard-group-info">
                <strong>{group.name}</strong>
                <small>
                  Invite code · <b>{group.invite_code}</b>
                </small>
                <small>
                  {group.group_type ? `${group.group_type.toUpperCase()} · ` : ''}
                  {group.join_policy === 'open' ? 'Open group' : 'Admin approval'}
                </small>
              </span>
              {unreadGroups[group.id] ? (
                <span className="group-unread-count">
                  {unreadGroups[group.id] > 99 ? '99+' : unreadGroups[group.id]}
                </span>
              ) : (
                <span className="dashboard-card-arrow">
                  <ArrowUpRightIcon className="w-3.5 h-3.5" />
                </span>
              )}
            </button>
          ))}
        </div>
      ) : (
        <div className="dashboard-empty">
          <span className="empty-mark">
            <LockIcon className="w-8 h-8 text-slate-400" />
          </span>
          <strong>No conversations yet</strong>
          <p>Start a direct message, create a group, or join with an invite code.</p>
        </div>
      )}
    </div>
  )
}
