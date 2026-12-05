import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { api, type NotificationFeed, type NotificationItem } from '../api/client'

const EMPTY_FEED: NotificationFeed = { items: [], unread_count: 0 }

export function NotificationCenter({ token, onSelect, onUnreadGroups, refreshSignal = 0, realtimeConnected = false }: { token: string; onSelect: (item: NotificationItem) => void; onUnreadGroups: (counts: Record<number, number>) => void; refreshSignal?: number; realtimeConnected?: boolean }) {
  const [feed, setFeed] = useState<NotificationFeed>(EMPTY_FEED)
  const [open, setOpen] = useState(false)
  const [problem, setProblem] = useState('')
  const [liveAlert, setLiveAlert] = useState<NotificationItem | null>(null)
  const [respondingId, setRespondingId] = useState<number | null>(null)
  const loadedOnce = useRef(false)
  const seenIds = useRef(new Set<number>())
  const alertTimer = useRef<number | undefined>(undefined)

  const refresh = useCallback(async () => {
    try {
      const next = await api.notifications(token)
      const fresh = next.items.filter(item => item.read_at === null && !seenIds.current.has(item.id))
      if (loadedOnce.current && fresh.length > 0) {
        setLiveAlert(fresh[0])
        if (alertTimer.current) window.clearTimeout(alertTimer.current)
        alertTimer.current = window.setTimeout(() => setLiveAlert(null), 6000)
      }
      next.items.forEach(item => seenIds.current.add(item.id))
      loadedOnce.current = true
      setFeed(next)
      const unreadGroups: Record<number, number> = {}
      next.items.filter(item => item.read_at === null && (item.notification_type === 'message' || item.notification_type === 'mention') && item.group_id !== null).forEach(item => { if (item.group_id) unreadGroups[item.group_id] = (unreadGroups[item.group_id] ?? 0) + 1 })
      onUnreadGroups(unreadGroups)
      setProblem('')
    } catch (error) {
      setProblem(error instanceof Error ? error.message : 'Notifications could not be loaded')
    }
  }, [token, onUnreadGroups])

  useEffect(() => {
    void refresh()
    // With the live socket connected, polling is only a safety net; without it, poll fast as before.
    const timer = window.setInterval(() => { void refresh() }, realtimeConnected ? 60000 : 5000)
    return () => {
      window.clearInterval(timer)
      if (alertTimer.current) window.clearTimeout(alertTimer.current)
    }
  }, [refresh, realtimeConnected])

  // The server announced a new notification: fetch immediately.
  useEffect(() => {
    if (refreshSignal > 0) void refresh()
  }, [refreshSignal, refresh])

  async function selectNotification(item: NotificationItem) {
    try {
      if (item.read_at === null) {
        await api.markNotificationRead(token, item.id)
        const readAt = new Date().toISOString()
        setFeed(current => ({
          unread_count: Math.max(0, current.unread_count - 1),
          items: current.items.map(notification => notification.id === item.id ? { ...notification, read_at: readAt } : notification),
        }))
      }
      setOpen(false)
      setLiveAlert(null)
      onSelect(item)
    } catch (error) {
      setProblem(error instanceof Error ? error.message : 'Notification could not be opened')
    }
  }

  async function markAllRead() {
    try {
      await api.markAllNotificationsRead(token)
      const readAt = new Date().toISOString()
      setFeed(current => ({ unread_count: 0, items: current.items.map(item => ({ ...item, read_at: item.read_at ?? readAt })) }))
    } catch (error) {
      setProblem(error instanceof Error ? error.message : 'Notifications could not be marked as read')
    }
  }

  async function respondToRequest(item: NotificationItem, action: 'accept' | 'decline') {
    setRespondingId(item.id)
    setProblem('')
    try {
      const result = await api.respondToJoinRequest(token, item.id, action)
      const resolution = result.status as 'accepted' | 'declined'
      const readAt = new Date().toISOString()
      setFeed(current => {
        let newlyRead = 0
        const items = current.items.map(notification => {
          if (notification.notification_type !== 'join_request' || notification.group_id !== item.group_id || notification.actor_id !== item.actor_id || notification.resolution !== null) return notification
          if (notification.read_at === null) newlyRead += 1
          return { ...notification, resolution, read_at: notification.read_at ?? readAt }
        })
        return { items, unread_count: Math.max(0, current.unread_count - newlyRead) }
      })
    } catch (error) {
      setProblem(error instanceof Error ? error.message : 'Could not respond to join request')
    } finally {
      setRespondingId(null)
    }
  }

  return <div className="notification-center">
    <button className={`notification-bell ${open ? 'notification-bell-open' : ''}`} aria-label={`Notifications${feed.unread_count ? `, ${feed.unread_count} unread` : ''}`} aria-expanded={open} onClick={() => setOpen(value => !value)}>
      <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
        <path d="M12 22c1.1 0 2-.9 2-2h-4c0 1.1.9 2 2 2zm6-6v-5c0-3.07-1.63-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.64 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z"/>
      </svg>
      {feed.unread_count > 0 && <b className="notification-count">{feed.unread_count > 99 ? '99+' : feed.unread_count}</b>}
    </button>
    {open && createPortal(<>
      <button className="notification-dismiss-layer" aria-label="Close notifications" onClick={() => setOpen(false)} />
      <section className="notification-panel" aria-label="Notifications">
        <header className="notification-panel-header"><div><strong>Notifications</strong><small>{feed.unread_count ? `${feed.unread_count} unread` : 'You’re all caught up'}</small></div>{feed.unread_count > 0 && <button onClick={() => void markAllRead()}>Mark all read</button>}</header>
        {problem && <p className="notification-problem" role="alert">{problem}</p>}
        <div className="notification-list">{feed.items.length ? feed.items.map(item => <article key={item.id} className={`notification-item ${item.read_at === null ? 'notification-unread' : ''}`}>
          <button className="notification-main" onClick={() => void selectNotification(item)}>
            <span className={`notification-symbol ${item.notification_type === 'mention' ? 'mention-symbol' : (item.notification_type === 'join_request' || item.notification_type === 'friend_request') ? 'request-symbol' : item.notification_type === 'friend_accepted' ? 'mention-symbol' : 'message-symbol'} flex items-center justify-center`}>
              {item.notification_type === 'mention' ? (
                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="4" />
                  <path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-3.92 7.94" />
                </svg>
              ) : item.notification_type === 'join_request' ? (
                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
              ) : item.notification_type === 'friend_request' ? (
                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="8.5" cy="7" r="4" />
                  <line x1="20" y1="8" x2="20" y2="14" />
                  <line x1="23" y1="11" x2="17" y2="11" />
                </svg>
              ) : item.notification_type === 'friend_accepted' ? (
                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                  <polyline points="22 4 12 14.01 9 11.01" />
                </svg>
              ) : (
                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="7" y1="17" x2="17" y2="7" />
                  <polyline points="7 7 17 7 17 17" />
                </svg>
              )}
            </span>
            <span className="notification-copy">
              <strong>
                {item.notification_type === 'mention'
                  ? 'Mentioned you'
                  : item.notification_type === 'join_request'
                  ? 'Join request'
                  : item.notification_type === 'friend_request'
                  ? 'Friend request'
                  : item.notification_type === 'friend_accepted'
                  ? 'Friend request accepted'
                  : 'New message'}
              </strong>
              <span>
                {item.notification_type === 'mention'
                  ? `${item.actor_name} (@${item.actor_username}) mentioned you in`
                  : item.notification_type === 'join_request'
                  ? `${item.actor_name} (@${item.actor_username}) asked to join`
                  : item.notification_type === 'friend_request'
                  ? `${item.actor_name} (@${item.actor_username}) sent you a friend request`
                  : item.notification_type === 'friend_accepted'
                  ? `${item.actor_name} (@${item.actor_username}) accepted your friend request!`
                  : `${item.actor_name} (@${item.actor_username}) sent a message in`} {item.group_name && <b>{item.group_name}</b>}
              </span>
              <small>{new Date(item.created_at).toLocaleString()}</small>
            </span>
            {item.read_at === null && <i className="unread-dot" />}
          </button>
          {(item.notification_type === 'join_request' || item.notification_type === 'friend_request') && (
            <div className="join-request-actions">
              {item.resolution === null ? (
                <>
                  <button className="request-accept-button" disabled={respondingId === item.id} onClick={() => void respondToRequest(item, 'accept')}>
                    {respondingId === item.id ? 'Saving…' : 'Accept'}
                  </button>
                  <button className="request-decline-button" disabled={respondingId === item.id} onClick={() => void respondToRequest(item, 'decline')}>
                    Decline
                  </button>
                </>
              ) : (
                <span className={`request-resolution ${item.resolution}`}>
                  {item.resolution === 'accepted' ? (
                    <span className="inline-flex items-center gap-1">
                      Accepted
                      <svg className="w-3 h-3 text-emerald-500 inline-block" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    </span>
                  ) : 'Declined'}
                </span>
              )}
            </div>
          )}
        </article>) : (
          <div className="notifications-empty">
            <span className="notifications-empty-icon inline-flex items-center justify-center">
              <svg className="w-8 h-8 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>
            </span>
            <strong>No notifications yet</strong>
            <p>Friend requests, join requests, mentions, and new messages will show up here.</p>
          </div>
        )}</div>
      </section>
    </>, document.body)}
    {liveAlert && (
      <button className="notification-toast" onClick={() => void selectNotification(liveAlert)}>
        <span className="toast-notification-icon flex items-center justify-center">
          {liveAlert.notification_type === 'mention' ? (
            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="4" />
              <path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-3.92 7.94" />
            </svg>
          ) : liveAlert.notification_type === 'join_request' ? (
            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
          ) : (
            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="7" y1="17" x2="17" y2="7" />
              <polyline points="7 7 17 7 17 17" />
            </svg>
          )}
        </span>
        <span>
          <strong>{liveAlert.notification_type === 'mention' ? 'Mentioned you' : liveAlert.notification_type === 'join_request' ? 'New join request' : 'New message'}</strong>
          <small>{liveAlert.actor_name} (@{liveAlert.actor_username}) · {liveAlert.group_name}</small>
        </span>
        <span className="toast-close" onClick={event => { event.stopPropagation(); setLiveAlert(null) }}>
          <svg className="w-3 h-3 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </span>
      </button>
    )}
  </div>
}
