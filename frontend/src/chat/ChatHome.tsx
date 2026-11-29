import { Fragment, useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import {
  api,
  formatLastSeen,
  getMediaUrl,
  getWebSocketUrl,
  type AuthUser,
  type Group,
  type Member,
  type Message,
  type NotificationItem,
  type ApiProduct,
} from '../api/client'
import { GroupAvatar } from '../components/GroupAvatar'
import { UserAvatar } from '../components/UserAvatar'
import { CallModal } from './CallModal'
import { SafetyNumberModal } from './SafetyNumberModal'
import { ChatBackupModal } from './ChatBackupModal'
import { VoiceRecorder } from './VoiceRecorder'
import { VoicePlayer } from './VoicePlayer'
import { ForwardModal } from './ForwardModal'
import { DisappearingSettingsModal } from './DisappearingSettingsModal'
import { DirectChatStarterModal } from './DirectChatStarterModal'
import { StoreCatalogShareModal } from './StoreCatalogShareModal'
import { OfflineQueueManager, type QueuedMessage } from './offlineQueue'
import { getOrCreateDeviceKeys, encryptE2EEMessage, decryptE2EEMessage, getSharedChannelSecret } from './crypto'

function formatChatDateDivider(dateStr: string): string {
  const d = new Date(dateStr)
  if (isNaN(d.getTime())) return ''
  const now = new Date()

  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const msgStart = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const diffDays = Math.round((todayStart - msgStart) / (1000 * 60 * 60 * 24))

  if (diffDays <= 0) return 'Today'
  if (diffDays === 1) return 'Yesterday'

  if (d.getFullYear() === now.getFullYear()) {
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  }

  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

function getMessageDateKey(dateStr: string): string {
  const d = new Date(dateStr)
  if (isNaN(d.getTime())) return ''
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
}

export function ChatHome({
  token,
  user,
  notificationTarget,
  onNotificationHandled,
  unreadGroups,
  onUnreadGroups,
}: {
  token: string
  user: AuthUser
  notificationTarget: NotificationItem | null
  onNotificationHandled: () => void
  unreadGroups: Record<number, number>
  onUnreadGroups: (counts: Record<number, number>) => void
}) {
  const [groups, setGroups] = useState<Group[]>([])
  const [activeGroup, setActiveGroup] = useState<Group | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [members, setMembers] = useState<Member[]>([])
  const [messageText, setMessageText] = useState('')
  const [attachedImage, setAttachedImage] = useState<File | null>(null)
  const [attachedPreview, setAttachedPreview] = useState<string | null>(null)
  const [groupName, setGroupName] = useState('')
  const [joinId, setJoinId] = useState('')
  const [joinPolicy, setJoinPolicy] = useState<'open' | 'approval'>('open')
  const [createType, setCreateType] = useState<'group' | 'channel' | 'community'>('group')
  const [busy, setBusy] = useState(false)
  const [sendAsAnonymous, setSendAsAnonymous] = useState(false)
  const [showEmojiPicker, setShowEmojiPicker] = useState(false)
  const emojiList = ['😀', '😂', '🥰', '👍', '🎉', '❤️', '🚀', '👎', '😢', '😎', '🔥', '👏', '🙏', '💯']
  const [loadingGroups, setLoadingGroups] = useState(true)
  const [loadingMessages, setLoadingMessages] = useState(false)
  const [showCreate, setShowCreate] = useState(false)
  const [showMembers, setShowMembers] = useState(false)
  const [isEditingName, setIsEditingName] = useState(false)
  const [editName, setEditName] = useState('')
  const [renameBusy, setRenameBusy] = useState(false)
  const groupFileInputRef = useRef<HTMLInputElement | null>(null)
  const [savingGroupPhoto, setSavingGroupPhoto] = useState(false)
  const [pendingHeaderPhoto, setPendingHeaderPhoto] = useState<File | null>(null)
  const [pendingHeaderPreview, setPendingHeaderPreview] = useState<string | null>(null)
  const [typingUsers, setTypingUsers] = useState<Record<number, { name: string; avatar_url?: string | null; is_anonymous?: boolean; lastActive: number }>>({})
  const [onlineUserIds, setOnlineUserIds] = useState<Set<number>>(new Set())
  const wsRef = useRef<WebSocket | null>(null)
  const typingTimeoutRef = useRef<number | null>(null)
  const isCurrentlyTypingRef = useRef(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [chatError, setChatError] = useState('')
  const [messageToDelete, setMessageToDelete] = useState<Message | null>(null)
  const [deletingMessage, setDeletingMessage] = useState(false)
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)
  const chatImageInputRef = useRef<HTMLInputElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const composerTextareaRef = useRef<HTMLTextAreaElement | null>(null)
  const [mentionQuery, setMentionQuery] = useState<string | null>(null)
  const [mentionIndex, setMentionIndex] = useState(0)
  const [mentionRange, setMentionRange] = useState<{ start: number; end: number } | null>(null)
  const [showGroupSwitcher, setShowGroupSwitcher] = useState(false)

  // 16-Module Communication State
  const [inboxTab, setInboxTab] = useState<'all' | 'unread' | 'archived' | 'favorites' | 'requests'>('all')
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'direct' | 'group' | 'channel' | 'community'>('all')
  const [starredGroupIds, setStarredGroupIds] = useState<Set<number>>(() => {
    try {
      const saved = localStorage.getItem(`gather_starred_chats_${user.id}`)
      return saved ? new Set(JSON.parse(saved)) : new Set()
    } catch {
      return new Set()
    }
  })

  // Modals & Active actions
  const [activeCall, setActiveCall] = useState<{ callType: 'audio' | 'video'; peerUser?: any; isIncoming?: boolean; callId?: string } | null>(null)
  const [showSafetyModal, setShowSafetyModal] = useState(false)
  const [showBackupModal, setShowBackupModal] = useState(false)
  const [showDisappearingModal, setShowDisappearingModal] = useState(false)
  const [showDirectStarterModal, setShowDirectStarterModal] = useState(false)
  const [showStoreCatalogShareModal, setShowStoreCatalogShareModal] = useState(false)
  const [messageToForward, setMessageToForward] = useState<Message | null>(null)
  const [replyingToMessage, setReplyingToMessage] = useState<Message | null>(null)
  const [isRecordingVoice, setIsRecordingVoice] = useState(false)
  const [showAttachmentMenu, setShowAttachmentMenu] = useState(false)
  const [isE2EEActive, setIsE2EEActive] = useState(true)

  // Offline queue manager
  const offlineQueueRef = useRef<OfflineQueueManager>(new OfflineQueueManager(user.id))
  const [isOffline, setIsOffline] = useState(!navigator.onLine)

  // Auto-init E2EE device keys
  useEffect(() => {
    async function initE2EE() {
      try {
        const keys = await getOrCreateDeviceKeys(user.id)
        await api.registerE2EEKeys(token, {
          device_id: keys.deviceId,
          identity_key: keys.publicKeyHex,
        }).catch(() => undefined)
      } catch (err) {
        console.warn('E2EE key init notice:', err)
      }
    }
    void initE2EE()
  }, [user.id, token])

  // Sync offline queue on network reconnect
  useEffect(() => {
    const handleOnline = () => {
      setIsOffline(false)
      void offlineQueueRef.current.drain(async msg => {
        return api.sendMessage(token, msg.group_id, {
          client_msg_id: msg.client_msg_id,
          message_type: msg.message_type,
          body: msg.body,
          reply_to_id: msg.reply_to_id,
          is_e2ee: msg.is_e2ee,
          e2ee_ciphertext: msg.e2ee_ciphertext,
          e2ee_iv: msg.e2ee_iv,
          file_url: msg.file_url,
          file_name: msg.file_name,
          file_size: msg.file_size,
          file_type: msg.file_type,
          voice_duration: msg.voice_duration,
          location_lat: msg.location_lat,
          location_lng: msg.location_lng,
          location_name: msg.location_name,
          is_anonymous: msg.is_anonymous,
        })
      })
    }
    const handleOffline = () => setIsOffline(true)

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [token])

  // Star / Favorite chat toggle
  function toggleStarChat(groupId: number) {
    setStarredGroupIds(current => {
      const next = new Set(current)
      if (next.has(groupId)) next.delete(groupId)
      else next.add(groupId)
      localStorage.setItem(`gather_starred_chats_${user.id}`, JSON.stringify(Array.from(next)))
      return next
    })
  }

  // Toggle archive
  async function toggleArchiveGroup(group: Group) {
    const isCurrentlyArchived = Boolean(group.is_archived_by?.includes(user.id))
    try {
      const res = await api.toggleArchiveChat(token, group.id, !isCurrentlyArchived)
      setGroups(current =>
        current.map(g => {
          if (g.id !== group.id) return g
          const prevArchived = g.is_archived_by || []
          const nextArchived = res.is_archived
            ? [...prevArchived, user.id]
            : prevArchived.filter(id => id !== user.id)
          return { ...g, is_archived_by: nextArchived }
        })
      )
      if (activeGroup?.id === group.id) {
        setActiveGroup(prev => (prev ? { ...prev, is_archived_by: res.is_archived ? [user.id] : [] } : null))
      }
      setNotice(res.is_archived ? `“${group.name}” moved to Archive.` : `“${group.name}” unarchived.`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not archive chat')
    }
  }

  // Toggle mute
  async function toggleMuteGroup(group: Group) {
    const isCurrentlyMuted = Boolean(group.is_muted_by?.includes(user.id))
    try {
      const res = await api.toggleMuteChat(token, group.id, !isCurrentlyMuted)
      setGroups(current =>
        current.map(g => {
          if (g.id !== group.id) return g
          const prevMuted = g.is_muted_by || []
          const nextMuted = res.is_muted
            ? [...prevMuted, user.id]
            : prevMuted.filter(id => id !== user.id)
          return { ...g, is_muted_by: nextMuted }
        })
      )
      if (activeGroup?.id === group.id) {
        setActiveGroup(prev => (prev ? { ...prev, is_muted_by: res.is_muted ? [user.id] : [] } : null))
      }
      setNotice(res.is_muted ? `Notifications muted for “${group.name}”.` : `Notifications unmuted for “${group.name}”.`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update mute state')
    }
  }

  // React to message
  async function handleReact(msg: Message, emoji: string) {
    if (!activeGroup) return
    try {
      const res = await api.reactMessage(token, activeGroup.id, msg.id, emoji)
      setMessages(current =>
        current.map(m => (m.id === msg.id ? { ...m, reactions: res.reactions } : m))
      )
    } catch (err) {
      console.warn('Failed to react:', err)
    }
  }

  // Pin message
  async function handlePin(msg: Message) {
    if (!activeGroup) return
    const nextPin = !msg.is_pinned
    try {
      await api.pinMessage(token, activeGroup.id, msg.id, nextPin)
      setMessages(current =>
        current.map(m => (m.id === msg.id ? { ...m, is_pinned: nextPin } : m))
      )
      setActiveGroup(prev =>
        prev ? { ...prev, pinned_message_id: nextPin ? msg.id : null } : null
      )
      setNotice(nextPin ? 'Message pinned to chat header.' : 'Message unpinned.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not pin message')
    }
  }

  async function handleDeleteMessage(msg: Message) {
    if (!activeGroup || deletingMessage) return
    setDeletingMessage(true)
    setError('')
    try {
      await api.deleteMessage(token, activeGroup.id, msg.id)
      setMessages(current => current.filter(m => m.id !== msg.id))
      setMessageToDelete(null)
      setNotice('Message deleted for everyone.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not delete message')
    } finally {
      setDeletingMessage(false)
    }
  }

  async function handleEditMessage(messageId: number, newBody: string) {
    if (!activeGroup) return
    try {
      const updated = await api.editMessage(token, activeGroup.id, messageId, newBody)
      setMessages(current => current.map(m => (m.id === messageId ? updated : m)))
      setNotice('Message edited.')
      setChatError('')
    } catch (cause) {
      const msg = cause instanceof Error ? cause.message : 'Could not edit message'
      setChatError(msg)
      throw cause
    }
  }

  const refreshGroups = useCallback(async (): Promise<Group[]> => {
    setLoadingGroups(true)
    try {
      const result = await api.groups(token)
      setGroups(result)
      setActiveGroup(current => (current ? result.find(g => g.id === current.id) ?? null : null))
      setError('')
      return result
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load groups')
      return []
    } finally {
      setLoadingGroups(false)
    }
  }, [token])

  useEffect(() => {
    void refreshGroups()
  }, [refreshGroups])

  // Periodic user presence heartbeat
  useEffect(() => {
    void api.heartbeat(token).catch(() => undefined)
    const interval = window.setInterval(() => {
      void api.heartbeat(token).catch(() => undefined)
    }, 20000)
    return () => window.clearInterval(interval)
  }, [token])

  useEffect(() => {
    if (!notificationTarget || loadingGroups) return
    const group = groups.find(item => item.id === notificationTarget.group_id)
    if (!group) {
      setError('That notification belongs to a group you can no longer access.')
      onNotificationHandled()
      return
    }
    setActiveGroup(group)
    setShowMembers(notificationTarget.notification_type === 'join_request')
    setMobileSidebarOpen(false)
    setNotice(
      notificationTarget.notification_type === 'join_request'
        ? `Review the new request to join “${group.name}”.`
        : `New message in “${group.name}”.`
    )
    onNotificationHandled()
  }, [notificationTarget, groups, loadingGroups, onNotificationHandled])

  const loadMessages = useCallback(
    async (groupId: number, quiet = false) => {
      if (!quiet) setLoadingMessages(true)
      try {
        const result = await api.messages(token, groupId)
        setMessages(current => {
          const pending = current.filter(m => m.id < 0)
          const seenIds = new Set<number>()
          const uniqueResult: Message[] = []
          for (const m of result) {
            if (!seenIds.has(m.id)) {
              seenIds.add(m.id)
              uniqueResult.push(m)
            }
          }
          return [...uniqueResult, ...pending]
        })
        setChatError('')
      } catch (cause) {
        if (!quiet) setChatError(cause instanceof Error ? cause.message : 'Could not load messages')
      } finally {
        if (!quiet) setLoadingMessages(false)
      }
    },
    [token]
  )

  // Load messages and members polling
  useEffect(() => {
    setIsEditingName(false)
    setTypingUsers({})
    setReplyingToMessage(null)
    setIsRecordingVoice(false)
    setShowAttachmentMenu(false)

    if (typingTimeoutRef.current) {
      window.clearTimeout(typingTimeoutRef.current)
    }

    if (!activeGroup) {
      setMessages([])
      setMembers([])
      return
    }
    const groupId = activeGroup.id
    void loadMessages(groupId)

    const fetchMembers = () => {
      api.members(token, groupId).then(setMembers).catch(() => undefined)
    }
    fetchMembers()

    const interval = window.setInterval(() => {
      void loadMessages(groupId, true)
      fetchMembers()
    }, 5000)
    return () => window.clearInterval(interval)
  }, [activeGroup?.id, token, loadMessages])

  // Automatically ACK unread messages when viewing active group
  useEffect(() => {
    if (!activeGroup || messages.length === 0) return
    const unreadMsgs = messages.filter(
      m => m.sender_id !== user.id && m.delivery_status !== 'read' && m.id > 0
    )
    for (const msg of unreadMsgs) {
      api.ackDelivery(token, activeGroup.id, msg.id, 'read').catch(() => undefined)
    }
  }, [messages, activeGroup?.id, user.id, token])

  const isAdmin = Boolean(
    activeGroup &&
      (activeGroup.owner_id === user.id ||
        members.some(
          member => member.user_id === user.id && member.role === 'admin' && member.status === 'active'
        ))
  )

  async function updateGroupSettings(newName: string, newPolicy?: Group['join_policy']) {
    if (!activeGroup) return
    const trimmed = newName.trim()
    if (!trimmed) {
      setError('Group name cannot be empty')
      return
    }
    setRenameBusy(true)
    setError('')
    try {
      const updated = await api.updateGroup(token, activeGroup.id, {
        name: trimmed,
        ...(newPolicy ? { join_policy: newPolicy } : {}),
      })
      setActiveGroup(updated)
      setGroups(current => current.map(item => (item.id === updated.id ? updated : item)))
      setIsEditingName(false)
      setNotice(`Group updated to “${updated.name}”.`)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update group')
      throw cause
    } finally {
      setRenameBusy(false)
    }
  }

  async function uploadGroupPhoto(file: File) {
    if (!activeGroup || !token) return
    if (file.size > 10 * 1024 * 1024) {
      setError('Group photo cannot exceed 10MB.')
      return
    }
    setSavingGroupPhoto(true)
    setError('')
    try {
      const updated = await api.uploadGroupAvatar(token, activeGroup.id, file)
      setActiveGroup(updated)
      setGroups(current => current.map(item => (item.id === updated.id ? updated : item)))
      setNotice('Group photo updated successfully!')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update group photo')
    } finally {
      setSavingGroupPhoto(false)
    }
  }

  async function removeGroupPhoto() {
    if (!activeGroup || !token) return
    setSavingGroupPhoto(true)
    setError('')
    try {
      const updated = await api.removeGroupAvatar(token, activeGroup.id)
      setActiveGroup(updated)
      setGroups(current => current.map(item => (item.id === updated.id ? updated : item)))
      setNotice('Group photo removed.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not remove group photo')
    } finally {
      setSavingGroupPhoto(false)
    }
  }

  async function handleSaveHeaderPhoto() {
    if (!pendingHeaderPhoto) return
    await uploadGroupPhoto(pendingHeaderPhoto)
    handleCancelHeaderPhoto()
  }

  function handleCancelHeaderPhoto() {
    if (pendingHeaderPreview) {
      URL.revokeObjectURL(pendingHeaderPreview)
    }
    setPendingHeaderPhoto(null)
    setPendingHeaderPreview(null)
  }

  function sendTypingEvent(isTyping: boolean) {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return
    if (isCurrentlyTypingRef.current === isTyping) return
    isCurrentlyTypingRef.current = isTyping
    try {
      wsRef.current.send(JSON.stringify({ type: 'typing', is_typing: isTyping }))
    } catch {
      // ignore
    }
  }

  function checkMentionTrigger(text: string) {
    const el = composerTextareaRef.current
    if (!el) return
    const cursor = el.selectionStart ?? text.length
    const textBefore = text.slice(0, cursor)
    const match = /(?:^|\s)@([a-zA-Z0-9_.-]*)$/.exec(textBefore)
    if (match) {
      const query = match[1]
      const startIndex = cursor - query.length - 1
      setMentionQuery(query)
      setMentionIndex(0)
      setMentionRange({ start: startIndex, end: cursor })
    } else {
      setMentionQuery(null)
      setMentionRange(null)
    }
  }

  function handleComposerInput(val: string) {
    setMessageText(val)
    checkMentionTrigger(val)
    if (val.trim()) {
      sendTypingEvent(true)
      if (typingTimeoutRef.current) {
        window.clearTimeout(typingTimeoutRef.current)
      }
      typingTimeoutRef.current = window.setTimeout(() => {
        sendTypingEvent(false)
      }, 2500)
    } else {
      if (typingTimeoutRef.current) {
        window.clearTimeout(typingTimeoutRef.current)
      }
      sendTypingEvent(false)
    }
  }

  // Connect group WebSocket for real-time messaging, ACK ticks, calling, reactions
  useEffect(() => {
    if (!activeGroup) {
      if (wsRef.current) {
        wsRef.current.close()
        wsRef.current = null
      }
      setTypingUsers({})
      return
    }
    let active = true
    let reconnectTimer: number | null = null

    function connect() {
      if (!active || !activeGroup) return
      const wsUrl = getWebSocketUrl(`/api/groups/${activeGroup.id}/ws`, token)
      const ws = new WebSocket(wsUrl)
      wsRef.current = ws

      ws.onmessage = event => {
        try {
          const data = JSON.parse(event.data)
          if (data.type === 'presence_state') {
            const ids = new Set<number>(data.online_user_ids || [])
            setOnlineUserIds(ids)
            setMembers(current =>
              current.map(m => ({
                ...m,
                is_online: ids.has(m.user_id),
              }))
            )
          } else if (data.type === 'presence') {
            const { user_id, is_online, last_seen_at } = data
            setOnlineUserIds(current => {
              const next = new Set(current)
              if (is_online) next.add(user_id)
              else next.delete(user_id)
              return next
            })
            setMembers(current =>
              current.map(m =>
                m.user_id === user_id
                  ? {
                      ...m,
                      is_online,
                      ...(last_seen_at ? { last_seen_at } : {}),
                    }
                  : m
              )
            )
          } else if (data.type === 'typing') {
            const { user_id, name, avatar_url, is_typing, is_anonymous } = data
            setTypingUsers(current => {
              const next = { ...current }
              if (is_typing) {
                next[user_id] = { name, avatar_url, is_anonymous, lastActive: Date.now() }
              } else {
                delete next[user_id]
              }
              return next
            })
          } else if (data.type === 'new_message') {
            const newMsg = data.message as Message
            setMessages(current => {
              if (current.some(m => m.id === newMsg.id)) {
                return current.map(m => (m.id === newMsg.id ? newMsg : m))
              }
              if (newMsg.sender_id === user.id) {
                const pendingIdx = current.findIndex(
                  m =>
                    m.id < 0 &&
                    ((newMsg.message_type === 'text' && m.body === newMsg.body) ||
                      (newMsg.message_type === 'image' &&
                        (m.image_url === newMsg.image_url || m.body === newMsg.body)))
                )
                if (pendingIdx !== -1) {
                  return current.map((m, idx) => (idx === pendingIdx ? newMsg : m))
                }
              }
              return [...current, newMsg]
            })
            setTypingUsers(current => {
              if (!current[newMsg.sender_id]) return current
              const next = { ...current }
              delete next[newMsg.sender_id]
              return next
            })
          } else if (data.type === 'reaction') {
            const { message_id, reactions } = data
            setMessages(current =>
              current.map(m => (m.id === message_id ? { ...m, reactions } : m))
            )
          } else if (data.type === 'message_pinned') {
            const { message_id, is_pinned } = data
            setMessages(current =>
              current.map(m => (m.id === message_id ? { ...m, is_pinned } : m))
            )
            setActiveGroup(prev =>
              prev ? { ...prev, pinned_message_id: is_pinned ? message_id : null } : null
            )
          } else if (data.type === 'disappearing_timer') {
            const { disappearing_timer } = data
            setActiveGroup(prev => (prev ? { ...prev, disappearing_timer } : null))
          } else if (data.type === 'call_signal') {
            if (data.sender_id !== user.id) {
              setActiveCall({
                callType: data.signal?.call_type || 'audio',
                peerUser: {
                  id: data.sender_id,
                  name: data.signal?.caller_name || 'Member',
                  avatar_url: data.signal?.avatar_url,
                },
                isIncoming: true,
              })
            }
          } else if (data.type === 'ack') {
            const { message_id, delivery_status } = data
            setMessages(current =>
              current.map(m => (m.id === message_id ? { ...m, delivery_status } : m))
            )
          } else if (data.type === 'messages_delivered') {
            const { user_id: deliveredUserId } = data
            if (deliveredUserId !== user.id) {
              setMessages(current =>
                current.map(m =>
                  m.sender_id === user.id && (!m.status || m.status === 'sent')
                    ? { ...m, status: 'delivered', delivery_status: 'delivered' }
                    : m
                )
              )
            }
          } else if (data.type === 'messages_read') {
            const { user_id: readerId, name, username, avatar_url, read_at } = data
            if (readerId !== user.id) {
              setMessages(current =>
                current.map(m => {
                  if (m.sender_id === user.id) {
                    const existing = m.seen_by || []
                    const updatedSeen = existing.some(s => s.user_id === readerId)
                      ? existing
                      : [...existing, { user_id: readerId, name, username, avatar_url, read_at }]
                    return {
                      ...m,
                      status: 'seen',
                      delivery_status: 'read',
                      seen_by: updatedSeen,
                    }
                  }
                  return m
                })
              )
            }
          } else if (data.type === 'delete_message') {
            const deletedId = data.message_id as number
            setMessages(current => current.filter(m => m.id !== deletedId))
          } else if (data.type === 'edit_message') {
            const { message_id, body, is_edited, edited_at } = data
            setMessages(current =>
              current.map(m =>
                m.id === message_id ? { ...m, body, is_edited: Boolean(is_edited), edited_at } : m
              )
            )
          }
        } catch (err) {
          console.error('WS message error:', err)
        }
      }

      ws.onclose = () => {
        if (!active) return
        reconnectTimer = window.setTimeout(connect, 2500)
      }
    }

    connect()

    return () => {
      active = false
      if (reconnectTimer) window.clearTimeout(reconnectTimer)
      if (wsRef.current) {
        wsRef.current.close()
        wsRef.current = null
      }
      setTypingUsers({})
      isCurrentlyTypingRef.current = false
      if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current)
    }
  }, [activeGroup?.id, token, user.id])

  // Periodic typing cleanup
  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = Date.now()
      setTypingUsers(current => {
        let changed = false
        const next = { ...current }
        for (const [idStr, info] of Object.entries(next)) {
          if (now - info.lastActive > 4000) {
            delete next[Number(idStr)]
            changed = true
          }
        }
        return changed ? next : current
      })
    }, 1000)
    return () => window.clearInterval(timer)
  }, [])

  const typingCount = Object.keys(typingUsers).length
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages.length, activeGroup?.id, typingCount])

  // Create Group / Channel / Community
  async function createGroup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!groupName.trim()) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const group = await api.createGroup(token, groupName.trim(), joinPolicy)
      setGroupName('')
      setShowCreate(false)
      await refreshGroups()
      setActiveGroup(group)
      setNotice(
        `“${group.name}” is ready. Share invite code ${group.invite_code} with people you want to invite.`
      )
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not create group')
    } finally {
      setBusy(false)
    }
  }

  async function joinGroup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const inviteCode = joinId.trim().toUpperCase()
    if (!/^[A-Z0-9]{8}$/.test(inviteCode)) {
      setError('Enter the 8-character group invite code.')
      return
    }
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await api.joinGroup(token, inviteCode)
      setJoinId('')
      if (result.status === 'pending') {
        setNotice('Request sent. A group admin needs to approve you before you can see the conversation.')
      } else {
        const refreshed = await refreshGroups()
        const group = refreshed.find(item => item.invite_code === inviteCode)
        if (group) setActiveGroup(group)
        setNotice('You joined the group.')
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not join group')
    } finally {
      setBusy(false)
    }
  }

  function handleChatImageSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    e.target.value = ''
    if (file.size > 10 * 1024 * 1024) {
      setChatError('Image size cannot exceed 10MB.')
      return
    }
    setAttachedImage(file)
    setAttachedPreview(URL.createObjectURL(file))
  }

  function clearAttachedImage() {
    if (attachedPreview) {
      URL.revokeObjectURL(attachedPreview)
    }
    setAttachedImage(null)
    setAttachedPreview(null)
  }

  // Voice message handler
  async function handleSendVoice(audioBlob: Blob, durationSeconds: number) {
    if (!activeGroup || busy) return
    setBusy(true)
    setIsRecordingVoice(false)
    try {
      const voiceFile = new File([audioBlob], `voice_${Date.now()}.webm`, { type: 'audio/webm' })
      const uploadRes = await api.uploadAttachment(token, activeGroup.id, voiceFile)

      const sent = await api.sendMessage(token, activeGroup.id, {
        message_type: 'voice',
        file_url: uploadRes.file_url,
        file_name: uploadRes.file_name,
        file_size: uploadRes.file_size,
        file_type: 'audio/webm',
        voice_duration: durationSeconds,
        reply_to_id: replyingToMessage ? replyingToMessage.id : null,
        is_anonymous: sendAsAnonymous,
      })
      setMessages(curr => [...curr, sent])
      setReplyingToMessage(null)
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Failed to send voice message')
    } finally {
      setBusy(false)
    }
  }

  // File document upload handler
  async function handleSendFile(file: File) {
    if (!activeGroup || busy) return
    setBusy(true)
    setShowAttachmentMenu(false)
    try {
      const uploadRes = await api.uploadAttachment(token, activeGroup.id, file)
      const sent = await api.sendMessage(token, activeGroup.id, {
        message_type: 'file',
        file_url: uploadRes.file_url,
        file_name: uploadRes.file_name,
        file_size: uploadRes.file_size,
        file_type: uploadRes.file_type,
        reply_to_id: replyingToMessage ? replyingToMessage.id : null,
        is_anonymous: sendAsAnonymous,
      })
      setMessages(curr => [...curr, sent])
      setReplyingToMessage(null)
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Failed to upload attachment')
    } finally {
      setBusy(false)
    }
  }

  // Share Location
  function handleShareLocation() {
    if (!activeGroup) return
    setShowAttachmentMenu(false)
    if (!navigator.geolocation) {
      setChatError('Geolocation is not supported by your browser.')
      return
    }

    navigator.geolocation.getCurrentPosition(
      async pos => {
        try {
          const lat = pos.coords.latitude
          const lng = pos.coords.longitude
          const sent = await api.sendMessage(token, activeGroup.id, {
            message_type: 'location',
            location_lat: lat,
            location_lng: lng,
            location_name: `Location (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
            body: `Shared location: https://maps.google.com/?q=${lat},${lng}`,
            reply_to_id: replyingToMessage ? replyingToMessage.id : null,
            is_anonymous: sendAsAnonymous,
          })
          setMessages(curr => [...curr, sent])
          setReplyingToMessage(null)
        } catch (err) {
          setChatError('Could not send location')
        }
      },
      err => {
        setChatError('Could not retrieve current location')
      }
    )
  }

  // Share Product Card
  async function handleShareProduct(product: ApiProduct) {
    if (!activeGroup) return
    setShowAttachmentMenu(false)
    try {
      const sent = await api.sendMessage(token, activeGroup.id, {
        message_type: 'text',
        body: `🛍️ [Product: ${product.name} | $${product.price.toFixed(2)}] - ${product.image_url ? product.image_url : ''}`,
        reply_to_id: replyingToMessage ? replyingToMessage.id : null,
        is_anonymous: sendAsAnonymous,
      })
      setMessages(curr => [...curr, sent])
      setReplyingToMessage(null)
    } catch (err) {
      setChatError('Could not share product')
    }
  }

  // Send Message (Text / Image / Quoted / Offline Queued)
  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!activeGroup || busy) return
    const body = messageText.trim()
    if (!body && !attachedImage) return

    if (typingTimeoutRef.current) {
      window.clearTimeout(typingTimeoutRef.current)
    }
    sendTypingEvent(false)
    setBusy(true)
    setChatError('')

    const tempId = -Date.now()
    const clientMsgId = `client_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`

    const optimisticMsg: Message = {
      id: tempId,
      client_msg_id: clientMsgId,
      group_id: activeGroup.id,
      sender_id: user.id,
      sender_name: sendAsAnonymous
        ? 'Anonymous'
        : activeNickname ||
          user.nickname ||
          [user.first_name, user.last_name].filter(Boolean).join(' ') ||
          user.username,
      sender_username: sendAsAnonymous ? 'anonymous' : user.username,
      sender_avatar_url: sendAsAnonymous ? null : user.avatar_url,
      message_type: attachedImage ? 'image' : 'text',
      body: body || null,
      image_url: attachedPreview || null,
      is_anonymous: sendAsAnonymous,
      reply_to_id: replyingToMessage ? replyingToMessage.id : null,
      reply_to: replyingToMessage
        ? {
            id: replyingToMessage.id,
            sender_id: replyingToMessage.sender_id,
            sender_name: replyingToMessage.sender_name,
            body: replyingToMessage.body,
            message_type: replyingToMessage.message_type,
          }
        : null,
      created_at: new Date().toISOString(),
      status: isOffline ? 'sending' : 'sending',
      delivery_status: 'sent',
      seen_by: [],
    }

    setMessages(current => [...current, optimisticMsg])
    const currentReply = replyingToMessage
    setReplyingToMessage(null)

    // Handle offline queue if network disconnected
    if (isOffline) {
      offlineQueueRef.current.enqueue({
        group_id: activeGroup.id,
        body: body || undefined,
        message_type: attachedImage ? 'image' : 'text',
        is_anonymous: sendAsAnonymous,
        reply_to_id: currentReply ? currentReply.id : null,
        file_url: attachedPreview || null,
      })
      setMessageText('')
      clearAttachedImage()
      setBusy(false)
      return
    }

    try {
      if (attachedImage) {
        const uploadRes = await api.uploadGroupImage(token, activeGroup.id, attachedImage)
        const sent = await api.sendImage(
          token,
          activeGroup.id,
          uploadRes.image_url,
          body || undefined,
          sendAsAnonymous
        )
        setMessages(current => {
          if (current.some(m => m.id === sent.id)) {
            return current.filter(m => m.id !== tempId).map(m => (m.id === sent.id ? sent : m))
          }
          return current.map(m => (m.id === tempId ? sent : m))
        })
        clearAttachedImage()
        setMessageText('')
      } else {
        const sent = await api.sendMessage(token, activeGroup.id, {
          client_msg_id: clientMsgId,
          message_type: 'text',
          body,
          reply_to_id: currentReply ? currentReply.id : null,
          is_anonymous: sendAsAnonymous,
        })
        setMessages(current => {
          if (current.some(m => m.id === sent.id)) {
            return current.filter(m => m.id !== tempId).map(m => (m.id === sent.id ? sent : m))
          }
          return current.map(m => (m.id === tempId ? sent : m))
        })
        setMessageText('')
      }
    } catch (cause) {
      // Mark as failed in UI with retry capability
      setMessages(current =>
        current.map(m => (m.id === tempId ? { ...m, delivery_status: undefined, status: 'sending' } : m))
      )
      setChatError(cause instanceof Error ? cause.message : 'Message could not be sent')
    } finally {
      setBusy(false)
    }
  }

  async function approve(member: Member) {
    if (!activeGroup) return
    try {
      await api.approveMember(token, activeGroup.id, member.user_id)
      setMembers(current =>
        current.map(item => (item.user_id === member.user_id ? { ...item, status: 'active' } : item))
      )
    } catch (cause) {
      setChatError(cause instanceof Error ? cause.message : 'Could not approve member')
    }
  }

  async function removeMember(member: Member) {
    if (!activeGroup || !window.confirm(`Remove ${member.email} from this group?`)) return
    try {
      await api.removeMember(token, activeGroup.id, member.user_id)
      setMembers(current => current.filter(item => item.user_id !== member.user_id))
      setNotice(`${member.email} was removed from the group.`)
      setChatError('')
    } catch (cause) {
      setChatError(cause instanceof Error ? cause.message : 'Could not remove member')
    }
  }

  async function updateMemberRole(member: Member, role: Member['role']) {
    if (!activeGroup) return
    try {
      await api.updateMemberRole(token, activeGroup.id, member.user_id, role)
      setMembers(current => current.map(item => (item.user_id === member.user_id ? { ...item, role } : item)))
      const targetName = [member.first_name, member.last_name].filter(Boolean).join(' ') || member.username
      setNotice(`${targetName} role updated to ${role.toUpperCase()}.`)
      setChatError('')
    } catch (cause) {
      setChatError(cause instanceof Error ? cause.message : 'Could not update role')
    }
  }

  async function updateMemberNickname(member: Member, nickname: string | null) {
    if (!activeGroup) return
    try {
      const res = await api.updateNickname(token, activeGroup.id, member.user_id, nickname)
      setMembers(current =>
        current.map(item => (item.user_id === member.user_id ? { ...item, nickname: res.nickname } : item))
      )
      void loadMessages(activeGroup.id, true)
      const targetName = [member.first_name, member.last_name].filter(Boolean).join(' ') || member.username
      setNotice(
        res.nickname
          ? `${member.user_id === user.id ? 'Your' : `${targetName}’s`} nickname set to “${res.nickname}”.`
          : `${member.user_id === user.id ? 'Your' : `${targetName}’s`} nickname cleared.`
      )
      setChatError('')
    } catch (cause) {
      setChatError(cause instanceof Error ? cause.message : 'Could not update nickname')
    }
  }

  async function leaveGroup() {
    if (
      !activeGroup ||
      !window.confirm('Leave this group? If you are its last active member, the group will be deleted.')
    )
      return
    try {
      const result = await api.leaveGroup(token, activeGroup.id)
      const name = activeGroup.name
      setActiveGroup(null)
      setShowMembers(false)
      await refreshGroups()
      setNotice(
        result.status === 'group_deleted'
          ? `You were the last member, so “${name}” was deleted.`
          : `You left “${name}”.`
      )
    } catch (cause) {
      setChatError(cause instanceof Error ? cause.message : 'Could not leave group')
    }
  }

  const activeMembersForMention = members.filter(m => m.status === 'active' && m.user_id !== user.id)
  const mentionCandidates =
    mentionQuery === null
      ? []
      : activeMembersForMention.filter(m => {
          if (!mentionQuery) return true
          const q = mentionQuery.toLowerCase()
          const name = (m.nickname || `${m.first_name || ''} ${m.last_name || ''}`.trim() || m.username).toLowerCase()
          return m.username.toLowerCase().includes(q) || name.includes(q)
        })

  function insertMention(candidate: Member) {
    if (!mentionRange) return
    const before = messageText.slice(0, mentionRange.start)
    const after = messageText.slice(mentionRange.end)
    const insertion = `@${candidate.username} `
    const nextText = `${before}${insertion}${after}`
    setMessageText(nextText)
    setMentionQuery(null)
    setMentionRange(null)
    setTimeout(() => {
      if (composerTextareaRef.current) {
        composerTextareaRef.current.focus()
        const newCursor = before.length + insertion.length
        composerTextareaRef.current.setSelectionRange(newCursor, newCursor)
      }
    }, 0)
  }

  function onComposerKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (mentionQuery !== null && mentionCandidates.length > 0) {
      if (event.key === 'ArrowDown') {
        event.preventDefault()
        setMentionIndex(i => (i + 1) % mentionCandidates.length)
        return
      }
      if (event.key === 'ArrowUp') {
        event.preventDefault()
        setMentionIndex(i => (i - 1 + mentionCandidates.length) % mentionCandidates.length)
        return
      }
      if (event.key === 'Enter' || event.key === 'Tab') {
        event.preventDefault()
        insertMention(mentionCandidates[mentionIndex])
        return
      }
      if (event.key === 'Escape') {
        event.preventDefault()
        setMentionQuery(null)
        setMentionRange(null)
        return
      }
    }

    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      event.currentTarget.form?.requestSubmit()
    }
  }

  // Filter groups according to Inbox Subtab and Category Chips
  const filteredGroups = groups.filter(g => {
    // 1. Subtab filter
    if (inboxTab === 'unread') {
      if (!unreadGroups[g.id]) return false
    } else if (inboxTab === 'archived') {
      if (!g.is_archived_by?.includes(user.id)) return false
    } else if (inboxTab === 'favorites') {
      if (!starredGroupIds.has(g.id)) return false
    } else if (inboxTab === 'requests') {
      if (g.join_policy !== 'approval') return false
    } else {
      // In 'all', hide archived groups by default
      if (g.is_archived_by?.includes(user.id)) return false
    }

    // 2. Category filter
    if (categoryFilter === 'direct' && g.group_type !== 'direct') return false
    if (categoryFilter === 'group' && g.group_type && g.group_type !== 'group') return false
    if (categoryFilter === 'channel' && g.group_type !== 'channel') return false
    if (categoryFilter === 'community' && g.group_type !== 'community') return false

    return true
  })

  const pendingCount = members.filter(member => member.status === 'pending').length
  const currentMember = activeGroup ? members.find(m => m.user_id === user.id) : null
  const activeNickname = currentMember?.nickname

  // Find pinned message in active group
  const pinnedMessage = activeGroup?.pinned_message_id
    ? messages.find(m => m.id === activeGroup.pinned_message_id)
    : null

  const peerMember = activeGroup?.group_type === 'direct'
    ? members.find(m => m.user_id !== user.id)
    : null

  return (
    <main className="workspace">
      {/* SIDEBAR / INBOX PANEL */}
      <aside className={`sidebar ${mobileSidebarOpen ? 'sidebar-open' : ''}`}>
        
        {/* Inbox Header */}
        <div className="comm-inbox-header">
          <div className="comm-inbox-title-row">
            <h2>Chats</h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowDirectStarterModal(true)}
                className="p-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 hover:bg-blue-100 transition"
                title="Start 1-to-1 Direct Message"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
              </button>
              <button
                type="button"
                onClick={() => { setShowCreate(v => !v); setError('') }}
                className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 transition"
                title="Create Group or Channel"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                </svg>
              </button>
            </div>
          </div>

          {/* Sub-tabs: All, Unread, Archived, Favorites, Requests */}
          <div className="comm-inbox-subtabs">
            <button
              type="button"
              onClick={() => setInboxTab('all')}
              className={`comm-subtab-btn ${inboxTab === 'all' ? 'active' : ''}`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setInboxTab('unread')}
              className={`comm-subtab-btn ${inboxTab === 'unread' ? 'active' : ''}`}
            >
              Unread
              {Object.values(unreadGroups).reduce((a, b) => a + b, 0) > 0 && (
                <span className="comm-subtab-badge">
                  {Object.values(unreadGroups).reduce((a, b) => a + b, 0)}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setInboxTab('favorites')}
              className={`comm-subtab-btn ${inboxTab === 'favorites' ? 'active' : ''}`}
            >
              ★ Starred
            </button>
            <button
              type="button"
              onClick={() => setInboxTab('archived')}
              className={`comm-subtab-btn ${inboxTab === 'archived' ? 'active' : ''}`}
            >
              Archived
            </button>
            <button
              type="button"
              onClick={() => setInboxTab('requests')}
              className={`comm-subtab-btn ${inboxTab === 'requests' ? 'active' : ''}`}
            >
              Requests
            </button>
          </div>
        </div>

        {/* Create group popup form */}
        {showCreate && (
          <form className="sidebar-form" onSubmit={createGroup}>
            <label htmlFor="sidebar-group-name">Name</label>
            <input
              id="sidebar-group-name"
              value={groupName}
              onChange={e => setGroupName(e.target.value)}
              placeholder="e.g. Core Team or Announcements"
              maxLength={100}
              required
            />
            <label htmlFor="sidebar-create-type">Type</label>
            <select
              id="sidebar-create-type"
              value={createType}
              onChange={e => setCreateType(e.target.value as any)}
            >
              <option value="group">Standard Group</option>
              <option value="channel">Announcement Channel</option>
              <option value="community">Community Space</option>
            </select>
            <label htmlFor="sidebar-join-policy">Access</label>
            <select
              id="sidebar-join-policy"
              value={joinPolicy}
              onChange={e => setJoinPolicy(e.target.value as 'open' | 'approval')}
            >
              <option value="open">Open (Anyone with invite code)</option>
              <option value="approval">Approval (Admin must accept)</option>
            </select>
            <button className="button button-primary button-full" disabled={busy}>
              {busy ? 'Creating…' : 'Create Chat'}
            </button>
          </form>
        )}

        {/* Join form */}
        <form className="join-form" onSubmit={joinGroup}>
          <label htmlFor="sidebar-invite-code">Join with an invite code</label>
          <div className="join-row">
            <input
              id="sidebar-invite-code"
              autoComplete="off"
              maxLength={8}
              value={joinId}
              onChange={e => setJoinId(e.target.value.toUpperCase())}
              placeholder="8-character code"
            />
            <button aria-label="Join group" disabled={busy}>
              Join
            </button>
          </div>
        </form>

        {/* Scrollable list of chats */}
        <div className="flex-1 overflow-y-auto px-1 space-y-1">
          {loadingGroups ? (
            <div className="sidebar-loading">
              <span className="spinner" /> Loading chats…
            </div>
          ) : filteredGroups.length ? (
            filteredGroups.map(group => {
              const isActive = activeGroup?.id === group.id
              const isStarred = starredGroupIds.has(group.id)
              const isMuted = group.is_muted_by?.includes(user.id)
              const isArchived = group.is_archived_by?.includes(user.id)
              const unread = unreadGroups[group.id] || 0

              return (
                <div
                  key={group.id}
                  onClick={() => {
                    setActiveGroup(group)
                    setShowMembers(false)
                    setMobileSidebarOpen(false)
                  }}
                  className={`group-nav-item cursor-pointer relative group ${
                    isActive ? 'active' : ''
                  } ${unread > 0 ? 'group-unread' : ''}`}
                >
                  <GroupAvatar avatarUrl={group.avatar_url} name={group.name} size={38} />
                  <div className="group-nav-copy">
                    <div className="flex items-center justify-between gap-1">
                      <strong className="truncate">{group.name}</strong>
                      {isStarred && <span className="text-[10px] text-amber-500">★</span>}
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                      <span
                        className={`comm-group-type-badge ${
                          group.group_type === 'direct'
                            ? 'badge-direct'
                            : group.group_type === 'channel'
                            ? 'badge-channel'
                            : group.group_type === 'community'
                            ? 'badge-community'
                            : 'badge-group'
                        }`}
                      >
                        {group.group_type || 'Group'}
                      </span>
                      {isMuted && <span title="Muted">🔕</span>}
                      {group.disappearing_timer ? (
                        <span title="Disappearing messages enabled">⏳</span>
                      ) : null}
                    </div>
                  </div>
                  {unread > 0 ? (
                    <span className="group-unread-count">{unread > 99 ? '99+' : unread}</span>
                  ) : (
                    <span className="nav-arrow">›</span>
                  )}
                </div>
              )
            })
          ) : (
            <div className="no-groups">No chats found in this tab.</div>
          )}
        </div>

        {/* Profile Card / Identity Switcher */}
        <div className="sidebar-bottom">
          <button
            type="button"
            className={`profile-card profile-card-clickable ${sendAsAnonymous ? 'profile-card-anon' : ''}`}
            onClick={() => setSendAsAnonymous(v => !v)}
            title={
              sendAsAnonymous
                ? 'Currently texting as Anonymous. Click to switch to your name/nickname.'
                : 'Currently texting as yourself. Click to switch to Anonymous.'
            }
          >
            <span className={`avatar ${sendAsAnonymous ? 'avatar-anon' : ''}`}>
              {sendAsAnonymous ? (
                '🎭'
              ) : (
                <UserAvatar
                  avatarUrl={user.avatar_url}
                  fallback={activeNickname || user.nickname || user.first_name || user.username}
                  isOnline={true}
                />
              )}
            </span>
            <div className="profile-copy">
              <strong>
                {sendAsAnonymous
                  ? 'Anonymous'
                  : activeNickname ||
                    user.nickname ||
                    [user.first_name, user.last_name].filter(Boolean).join(' ') ||
                    user.username}
              </strong>
              <small>
                {sendAsAnonymous
                  ? '@anonymous · Incognito'
                  : activeNickname
                  ? `Nick: ${activeNickname} · @${user.username}`
                  : user.nickname
                  ? `Nick: ${user.nickname} · @${user.username}`
                  : `@${user.username}`}
              </small>
            </div>
            <span className="profile-switch-badge">Switch ⇄</span>
          </button>
        </div>
      </aside>

      {/* MAIN CHAT VIEW */}
      <section className="main-panel">
        {error && (
          <div className="toast toast-error" role="alert">
            <span>!</span>
            {error}
            <button onClick={() => setError('')} aria-label="Dismiss">
              ×
            </button>
          </div>
        )}
        {notice && (
          <div className="toast toast-success" role="status">
            <span>✓</span>
            {notice}
            <button onClick={() => setNotice('')} aria-label="Dismiss">
              ×
            </button>
          </div>
        )}

        {activeGroup ? (
          <>
            {/* CHAT HEADER */}
            <header className="chat-header">
              <div className="group-avatar-wrapper">
                <span className="group-avatar header-group-avatar">
                  <GroupAvatar
                    avatarUrl={pendingHeaderPreview || activeGroup.avatar_url}
                    name={activeGroup.name}
                    size={42}
                  />
                </span>
                {isAdmin && (
                  <>
                    <input
                      ref={groupFileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      style={{ display: 'none' }}
                      onChange={e => {
                        const file = e.target.files?.[0]
                        if (!file) return
                        e.target.value = ''
                        if (file.size > 10 * 1024 * 1024) {
                          setError('Group photo cannot exceed 10MB.')
                          return
                        }
                        setPendingHeaderPhoto(file)
                        setPendingHeaderPreview(URL.createObjectURL(file))
                      }}
                    />
                    <button
                      type="button"
                      className="group-avatar-change-btn"
                      onClick={() => groupFileInputRef.current?.click()}
                      title="Change group photo from PC"
                      aria-label="Change group photo"
                      disabled={savingGroupPhoto}
                    >
                      {savingGroupPhoto ? '…' : '📷'}
                    </button>
                  </>
                )}
              </div>

              {/* Chat Title & Presence */}
              <div className="chat-heading">
                {isEditingName ? (
                  <form
                    className="inline-rename-form"
                    onSubmit={e => {
                      e.preventDefault()
                      void updateGroupSettings(editName)
                    }}
                  >
                    <input
                      className="rename-input"
                      value={editName}
                      onChange={e => setEditName(e.target.value)}
                      maxLength={100}
                      autoFocus
                      placeholder="Group name"
                    />
                    <button
                      className="button button-primary rename-save-btn"
                      type="submit"
                      disabled={renameBusy || !editName.trim()}
                    >
                      {renameBusy ? '…' : 'Save'}
                    </button>
                    <button
                      className="outline-button rename-cancel-btn"
                      type="button"
                      onClick={() => setIsEditingName(false)}
                      disabled={renameBusy}
                    >
                      Cancel
                    </button>
                  </form>
                ) : (
                  <div className="chat-title-row">
                    <h1>{activeGroup.name}</h1>
                    {isAdmin && (
                      <button
                        className="edit-group-name-btn"
                        onClick={() => {
                          setEditName(activeGroup.name)
                          setIsEditingName(true)
                        }}
                        title="Change group name"
                        aria-label="Change group name"
                      >
                        ✎
                      </button>
                    )}
                    {groups.length > 1 && (
                      <button
                        type="button"
                        className="header-quick-switch-trigger"
                        onClick={() => setShowGroupSwitcher(true)}
                        title="Switch to another group"
                      >
                        ⇄ Switch ▾
                      </button>
                    )}
                  </div>
                )}
                <p>
                  <span className="online-dot" />
                  {members.filter(
                    m => m.status === 'active' && (onlineUserIds.has(m.user_id) || m.user_id === user.id)
                  ).length > 0 && (
                    <strong className="online-active-label">
                      {
                        members.filter(
                          m => m.status === 'active' && (onlineUserIds.has(m.user_id) || m.user_id === user.id)
                        ).length
                      }{' '}
                      active now ·{' '}
                    </strong>
                  )}
                  {members.filter(member => member.status === 'active').length} members · Code{' '}
                  {activeGroup.invite_code}
                </p>
              </div>

              {/* Action Buttons: Audio Call, Video Call, E2EE Lock, Backup, Disappearing, Members */}
              <div className="chat-header-actions">
                {/* Voice Call */}
                <button
                  type="button"
                  className="outline-button"
                  onClick={() =>
                    setActiveCall({
                      callType: 'audio',
                      peerUser: peerMember
                        ? { id: peerMember.user_id, name: peerMember.first_name, avatar_url: peerMember.avatar_url }
                        : { id: 0, name: activeGroup.name },
                    })
                  }
                  title="Start Voice Call"
                >
                  <svg className="w-4 h-4 text-emerald-600" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M6.62 10.79a15.053 15.053 0 006.59 6.59l2.2-2.2a1 1 0 011.02-.24c1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20a1 1 0 01-1 1A17 17 0 013 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.25.2 2.45.57 3.57a1 1 0 01-.24 1.02l-2.21 2.2z" />
                  </svg>
                </button>

                {/* Video Call */}
                <button
                  type="button"
                  className="outline-button"
                  onClick={() =>
                    setActiveCall({
                      callType: 'video',
                      peerUser: peerMember
                        ? { id: peerMember.user_id, name: peerMember.first_name, avatar_url: peerMember.avatar_url }
                        : { id: 0, name: activeGroup.name },
                    })
                  }
                  title="Start Video Call"
                >
                  <svg className="w-4 h-4 text-blue-600" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M17 10.5V7a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h12a1 1 0 001-1v-3.5l4 4v-11l-4 4z" />
                  </svg>
                </button>

                {/* E2EE Safety Number Button */}
                <button
                  type="button"
                  className="outline-button"
                  onClick={() => setShowSafetyModal(true)}
                  title="End-to-End Encrypted. Click to verify 60-digit safety number."
                >
                  <span className="text-emerald-500 font-bold">🔒</span>
                  <span className="hidden sm:inline text-xs font-semibold text-emerald-600">E2EE</span>
                </button>

                {/* Disappearing Timer */}
                <button
                  type="button"
                  className="outline-button"
                  onClick={() => setShowDisappearingModal(true)}
                  title={
                    activeGroup.disappearing_timer
                      ? `Disappearing messages on (${activeGroup.disappearing_timer / 3600}h)`
                      : 'Set disappearing messages timer'
                  }
                >
                  <span>⏳</span>
                  {activeGroup.disappearing_timer ? (
                    <span className="text-[10px] font-bold text-amber-600">
                      {activeGroup.disappearing_timer >= 86400
                        ? `${Math.round(activeGroup.disappearing_timer / 86400)}d`
                        : `${Math.round(activeGroup.disappearing_timer / 3600)}h`}
                    </span>
                  ) : null}
                </button>

                {/* Encrypted Backup */}
                <button
                  type="button"
                  className="outline-button"
                  onClick={() => setShowBackupModal(true)}
                  title="Encrypted Chat Backup & Restore"
                >
                  <span>💾</span>
                </button>

                {/* Star / Favorite */}
                <button
                  type="button"
                  className="outline-button"
                  onClick={() => toggleStarChat(activeGroup.id)}
                  title={starredGroupIds.has(activeGroup.id) ? 'Remove from Starred' : 'Star this chat'}
                >
                  <span className={starredGroupIds.has(activeGroup.id) ? 'text-amber-500' : 'text-slate-400'}>
                    ★
                  </span>
                </button>

                {/* Mute */}
                <button
                  type="button"
                  className="outline-button"
                  onClick={() => toggleMuteGroup(activeGroup)}
                  title={activeGroup.is_muted_by?.includes(user.id) ? 'Unmute chat' : 'Mute chat'}
                >
                  <span>{activeGroup.is_muted_by?.includes(user.id) ? '🔔' : '🔕'}</span>
                </button>

                {/* Archive */}
                <button
                  type="button"
                  className="outline-button"
                  onClick={() => toggleArchiveGroup(activeGroup)}
                  title={activeGroup.is_archived_by?.includes(user.id) ? 'Unarchive chat' : 'Archive chat'}
                >
                  <span>📁</span>
                </button>

                {/* Members panel toggle */}
                <button
                  className={`outline-button ${showMembers ? 'pressed' : ''}`}
                  onClick={() => setShowMembers(v => !v)}
                >
                  <span>♙</span> Members
                  {pendingCount > 0 && <b className="pending-badge">{pendingCount}</b>}
                </button>
              </div>
            </header>

            {/* PINNED MESSAGE BANNER */}
            {pinnedMessage && (
              <div className="comm-pinned-banner">
                <span className="comm-pinned-icon">📌</span>
                <span className="comm-pinned-text">
                  <strong>{pinnedMessage.sender_name}:</strong> {pinnedMessage.body || '[Media attachment]'}
                </span>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => handlePin(pinnedMessage)}
                    className="comm-pinned-unpin-btn"
                  >
                    Unpin
                  </button>
                )}
              </div>
            )}

            {/* CHAT BODY */}
            <div className="chat-area">
              {showMembers ? (
                <MemberPanel
                  group={activeGroup}
                  members={members}
                  currentUserId={user.id}
                  onlineUserIds={onlineUserIds}
                  onApprove={approve}
                  onRemove={removeMember}
                  onLeave={leaveGroup}
                  onUpdateGroup={updateGroupSettings}
                  onUpdateNickname={updateMemberNickname}
                  onUpdateRole={updateMemberRole}
                  onUploadPhoto={uploadGroupPhoto}
                  onRemovePhoto={removeGroupPhoto}
                  photoBusy={savingGroupPhoto}
                />
              ) : (
                <>
                  <div className="conversation-intro">
                    <div className="intro-mark">🔒</div>
                    <h2>You’re in {activeGroup.name}</h2>
                    <p>
                      Messages and calls are end-to-end encrypted. No one outside of this chat, not even
                      Gather, can read or listen to them.
                    </p>
                  </div>

                  {loadingMessages && messages.length === 0 ? (
                    <div className="chat-loading">
                      <span className="spinner" />
                      Loading conversation…
                    </div>
                  ) : (
                    <div className="message-list">
                      {messages.map((message, index) => {
                        const prevMessage = index > 0 ? messages[index - 1] : null
                        const showDateDivider =
                          !prevMessage ||
                          getMessageDateKey(message.created_at) !== getMessageDateKey(prevMessage.created_at)

                        return (
                          <Fragment key={message.id}>
                            {showDateDivider && (
                              <div
                                className="date-divider"
                                role="separator"
                                aria-label={formatChatDateDivider(message.created_at)}
                              >
                                <span>{formatChatDateDivider(message.created_at)}</span>
                              </div>
                            )}
                            <MessageBubble
                              message={message}
                              own={message.sender_id === user.id}
                              canDelete={message.sender_id === user.id || isAdmin}
                              onDelete={setMessageToDelete}
                              onEdit={handleEditMessage}
                              onReact={emoji => handleReact(message, emoji)}
                              onReply={() => {
                                setReplyingToMessage(message)
                                composerTextareaRef.current?.focus()
                              }}
                              onForward={() => setMessageToForward(message)}
                              onPin={() => handlePin(message)}
                              currentUsername={user.username}
                              currentUserId={user.id}
                            />
                          </Fragment>
                        )
                      })}

                      {Object.keys(typingUsers).length > 0 && (
                        <div className="typing-indicator-row">
                          <span className="typing-dots">
                            <span />
                            <span />
                            <span />
                          </span>
                          <span className="typing-text">
                            {Object.values(typingUsers)
                              .map(u => (u.is_anonymous ? 'Anonymous' : u.name))
                              .join(', ')}{' '}
                            {Object.keys(typingUsers).length === 1 ? 'is' : 'are'} typing…
                          </span>
                        </div>
                      )}
                      <div ref={bottomRef} />
                    </div>
                  )}
                </>
              )}
            </div>

            {/* COMPOSER */}
            {!showMembers && (
              <form className="composer" onSubmit={sendMessage}>
                {/* Replying banner */}
                {replyingToMessage && (
                  <div className="comm-reply-bar">
                    <span className="comm-reply-bar-text">
                      <strong>Replying to {replyingToMessage.sender_name}:</strong>{' '}
                      {replyingToMessage.body || '[Attachment]'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setReplyingToMessage(null)}
                      className="comm-reply-dismiss-btn"
                      title="Cancel reply"
                    >
                      ✕
                    </button>
                  </div>
                )}

                {/* Attached preview */}
                {attachedPreview && (
                  <div className="composer-preview-bar">
                    <img src={attachedPreview} alt="Pending upload preview" />
                    <button
                      type="button"
                      className="composer-preview-clear"
                      onClick={clearAttachedImage}
                      title="Remove attachment"
                    >
                      ✕
                    </button>
                  </div>
                )}

                {/* Voice Recorder Overlay Mode */}
                {isRecordingVoice ? (
                  <VoiceRecorder
                    onSendVoice={handleSendVoice}
                    onCancel={() => setIsRecordingVoice(false)}
                  />
                ) : (
                  <>
                    {/* Mention Dropdown */}
                    {mentionQuery !== null && mentionCandidates.length > 0 && (
                      <div className="mention-dropdown-menu" role="listbox">
                        <div className="mention-dropdown-header">Group Members</div>
                        {mentionCandidates.slice(0, 6).map((m, idx) => {
                          const name =
                            m.nickname || `${m.first_name || ''} ${m.last_name || ''}`.trim() || m.username
                          return (
                            <button
                              key={m.user_id}
                              type="button"
                              className={`mention-candidate-item ${idx === mentionIndex ? 'active' : ''}`}
                              onClick={() => insertMention(m)}
                              onMouseEnter={() => setMentionIndex(idx)}
                            >
                              <UserAvatar avatarUrl={m.avatar_url} fallback={name} size={28} />
                              <div className="mention-candidate-info">
                                <span className="mention-candidate-name">{name}</span>
                                <span className="mention-candidate-username">@{m.username}</span>
                              </div>
                            </button>
                          )
                        })}
                      </div>
                    )}

                    <div className="composer-main-row">
                      {/* Hidden image input */}
                      <input
                        ref={chatImageInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        style={{ display: 'none' }}
                        onChange={handleChatImageSelect}
                      />

                      {/* Hidden general document file input */}
                      <input
                        ref={fileInputRef}
                        type="file"
                        style={{ display: 'none' }}
                        onChange={e => {
                          const f = e.target.files?.[0]
                          if (f) handleSendFile(f)
                        }}
                      />

                      {/* Attachment trigger button */}
                      <div className="relative">
                        <button
                          type="button"
                          className="attach-button"
                          onClick={() => setShowAttachmentMenu(v => !v)}
                          title="Attach files, media, product, or location"
                          aria-label="Attachments"
                        >
                          📎
                        </button>

                        {/* Attachment popup dropdown */}
                        {showAttachmentMenu && (
                          <div className="absolute bottom-12 left-0 z-30 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-2 w-48 space-y-1 animate-in fade-in duration-150">
                            <button
                              type="button"
                              onClick={() => {
                                setShowAttachmentMenu(false)
                                chatImageInputRef.current?.click()
                              }}
                              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition text-left"
                            >
                              <span>📷</span> Photo / Video
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setShowAttachmentMenu(false)
                                fileInputRef.current?.click()
                              }}
                              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition text-left"
                            >
                              <span>📄</span> Document / File
                            </button>
                            <button
                              type="button"
                              onClick={handleShareLocation}
                              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition text-left"
                            >
                              <span>📍</span> Share Location
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setShowAttachmentMenu(false)
                                setShowStoreCatalogShareModal(true)
                              }}
                              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded-xl transition text-left"
                            >
                              <span>🛍️</span> Share Product
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Text input */}
                      <textarea
                        ref={composerTextareaRef}
                        rows={1}
                        value={messageText}
                        onChange={e => handleComposerInput(e.target.value)}
                        onClick={() => checkMentionTrigger(messageText)}
                        onKeyUp={() => checkMentionTrigger(messageText)}
                        onBlur={() => {
                          setTimeout(() => {
                            setMentionQuery(null)
                          }, 200)
                          sendTypingEvent(false)
                        }}
                        onKeyDown={onComposerKeyDown}
                        placeholder={
                          attachedImage
                            ? `Add a caption for this photo…`
                            : sendAsAnonymous
                            ? `Message ${activeGroup.name} as Anonymous…`
                            : `Message ${activeGroup.name}…`
                        }
                        maxLength={10000}
                      />

                      <span className="composer-hint">
                        {sendAsAnonymous
                          ? '🎭 Posting as Anonymous · Identity hidden from members'
                          : 'Enter to send · Shift + Enter for a new line'}
                      </span>

                      {/* Voice record trigger button */}
                      <button
                        type="button"
                        className="attach-button"
                        onClick={() => setIsRecordingVoice(true)}
                        title="Record voice message"
                        aria-label="Record voice message"
                      >
                        🎙️
                      </button>

                      {/* Emoji button */}
                      <button
                        type="button"
                        className="emoji-button"
                        onClick={() => setShowEmojiPicker(v => !v)}
                        aria-label="Insert emoji"
                      >
                        😊
                      </button>

                      {showEmojiPicker && (
                        <div className="emoji-picker">
                          {emojiList.map(e => (
                            <button
                              key={e}
                              type="button"
                              className="emoji-item"
                              onClick={() => {
                                setMessageText(prev => prev + e)
                                setShowEmojiPicker(false)
                              }}
                            >
                              {e}
                            </button>
                          ))}
                        </div>
                      )}

                      {/* Send button */}
                      <button
                        className="send-button"
                        aria-label="Send message"
                        disabled={busy || (!messageText.trim() && !attachedImage)}
                      >
                        ↑
                      </button>
                    </div>
                  </>
                )}
              </form>
            )}
          </>
        ) : (
          <WelcomePanel
            groups={groups}
            unreadGroups={unreadGroups}
            loadingGroups={loadingGroups}
            onSelectGroup={group => {
              setActiveGroup(group)
              setShowMembers(false)
              setNotice('')
            }}
          />
        )}
      </section>

      {/* QUICK GROUP SWITCHER OVERLAY */}
      {showGroupSwitcher && (
        <div className="quick-switcher-overlay" onClick={() => setShowGroupSwitcher(false)}>
          <div className="quick-switcher-dialog" onClick={e => e.stopPropagation()}>
            <div className="quick-switcher-header">
              <h3>
                <span>⇄</span> Switch Group
              </h3>
              <button
                type="button"
                className="quick-switcher-close"
                onClick={() => setShowGroupSwitcher(false)}
                aria-label="Close"
              >
                ✕
              </button>
            </div>
            <div className="quick-switcher-list">
              {groups.map(g => {
                const isCurrent = activeGroup && g.id === activeGroup.id
                const unread = unreadGroups[g.id] || 0
                return (
                  <button
                    key={g.id}
                    type="button"
                    className={`quick-switch-item ${isCurrent ? 'current-group' : ''}`}
                    onClick={() => {
                      setActiveGroup(g)
                      setShowMembers(false)
                      setShowGroupSwitcher(false)
                      setNotice('')
                    }}
                  >
                    <GroupAvatar avatarUrl={g.avatar_url} name={g.name} size={34} />
                    <span className="quick-switch-name">{g.name}</span>
                    {unread > 0 && <span className="quick-switch-badge">{unread} unread</span>}
                    {isCurrent && <span className="quick-switch-current-tag">Active</span>}
                  </button>
                )
              })}
            </div>
            <div className="quick-switcher-footer">
              <button
                type="button"
                className="quick-switcher-exit-btn"
                onClick={() => {
                  setActiveGroup(null)
                  setShowMembers(false)
                  setShowGroupSwitcher(false)
                  setNotice('')
                }}
              >
                ‹ Exit to Groups Overview
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODALS */}
      {/* 1. Voice & Video Call Modal */}
      {activeCall && (
        <CallModal
          token={token}
          currentUser={user}
          peerUser={activeCall.peerUser}
          callType={activeCall.callType}
          isIncoming={activeCall.isIncoming}
          callId={activeCall.callId}
          onClose={() => setActiveCall(null)}
        />
      )}

      {/* 2. 60-digit E2EE Safety Number Modal */}
      {showSafetyModal && activeGroup && (
        <SafetyNumberModal
          token={token}
          currentUserId={user.id}
          peerUser={
            peerMember
              ? { id: peerMember.user_id, name: peerMember.first_name, username: peerMember.username, avatar_url: peerMember.avatar_url }
              : { id: activeGroup.id, name: activeGroup.name }
          }
          onClose={() => setShowSafetyModal(false)}
        />
      )}

      {/* 3. Encrypted Chat Backup & Restore Modal */}
      {showBackupModal && (
        <ChatBackupModal
          messages={messages}
          onRestore={restored => {
            setMessages(restored)
            setNotice('Encrypted backup successfully restored.')
          }}
          onClose={() => setShowBackupModal(false)}
        />
      )}

      {/* 4. Disappearing Messages Settings Modal */}
      {showDisappearingModal && activeGroup && (
        <DisappearingSettingsModal
          token={token}
          group={activeGroup}
          onClose={() => setShowDisappearingModal(false)}
          onUpdate={seconds => {
            setActiveGroup(prev => (prev ? { ...prev, disappearing_timer: seconds } : null))
            setNotice(seconds > 0 ? `Disappearing timer set to ${seconds / 3600}h.` : 'Disappearing messages turned off.')
          }}
        />
      )}

      {/* 5. Direct Chat Starter Modal */}
      {showDirectStarterModal && (
        <DirectChatStarterModal
          token={token}
          currentUser={user}
          onClose={() => setShowDirectStarterModal(false)}
          onChatSelected={newGroup => {
            void refreshGroups()
            setActiveGroup(newGroup)
            setShowMembers(false)
          }}
        />
      )}

      {/* 6. Forward Message Modal */}
      {messageToForward && (
        <ForwardModal
          token={token}
          message={messageToForward}
          groups={groups}
          onClose={() => setMessageToForward(null)}
          onSuccess={target => {
            setNotice(`Message forwarded to “${target.name}”.`)
          }}
        />
      )}

      {/* 7. Store Catalog Share Modal */}
      {showStoreCatalogShareModal && (
        <StoreCatalogShareModal
          token={token}
          onSelectProduct={handleShareProduct}
          onClose={() => setShowStoreCatalogShareModal(false)}
        />
      )}

      {/* Delete message modal confirmation */}
      {messageToDelete && (
        <div
          className="modal-backdrop"
          onClick={() => !deletingMessage && setMessageToDelete(null)}
        >
          <div className="photo-confirm-dialog" onClick={e => e.stopPropagation()}>
            <div className="photo-confirm-header">
              <h3>Delete message for everyone</h3>
              <button
                type="button"
                className="photo-confirm-close"
                onClick={() => setMessageToDelete(null)}
                aria-label="Close"
                disabled={deletingMessage}
              >
                ×
              </button>
            </div>
            <p className="photo-confirm-copy">
              Are you sure you want to permanently delete this message? It will be removed for everyone in{' '}
              <strong>{activeGroup?.name}</strong>.
            </p>
            {messageToDelete.body && (
              <div className="delete-message-preview">
                “
                {messageToDelete.body.length > 140
                  ? messageToDelete.body.slice(0, 140) + '…'
                  : messageToDelete.body}
                ”
              </div>
            )}
            <div className="photo-confirm-actions">
              <button
                type="button"
                className="button button-danger delete-confirm-btn"
                onClick={() => void handleDeleteMessage(messageToDelete)}
                disabled={deletingMessage}
              >
                {deletingMessage ? 'Deleting…' : '🗑 Delete for everyone'}
              </button>
              <button
                type="button"
                className="outline-button"
                onClick={() => setMessageToDelete(null)}
                disabled={deletingMessage}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}

function renderFormattedBody(text: string, currentUsername: string) {
  const parts = text.split(/(@[a-zA-Z0-9_.-]+)/g)
  return parts.map((part, index) => {
    if (part.startsWith('@')) {
      const username = part.slice(1)
      const isMe = username.toLowerCase() === currentUsername.toLowerCase()
      return (
        <span
          key={index}
          className={`mention-pill ${isMe ? 'mention-pill-me' : ''}`}
          title={isMe ? 'You were mentioned' : `@${username}`}
        >
          {part}
        </span>
      )
    }
    return <Fragment key={index}>{part}</Fragment>
  })
}

function MessageBubble({
  message,
  own,
  canDelete,
  onDelete,
  onEdit,
  onReact,
  onReply,
  onForward,
  onPin,
  currentUsername = '',
  currentUserId,
}: {
  message: Message
  own: boolean
  canDelete?: boolean
  onDelete?: (message: Message) => void
  onEdit?: (messageId: number, newBody: string) => Promise<void>
  onReact?: (emoji: string) => void
  onReply?: () => void
  onForward?: () => void
  onPin?: () => void
  currentUsername?: string
  currentUserId: number
}) {
  const [showStatusDetails, setShowStatusDetails] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const [editDraft, setEditDraft] = useState(message.body || '')
  const [isSavingEdit, setIsSavingEdit] = useState(false)
  const [editError, setEditError] = useState('')
  const [showReactionBar, setShowReactionBar] = useState(false)

  const quickEmojis = ['👍', '❤️', '😂', '😮', '😢', '🔥']

  const time = new Date(message.created_at).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  })
  const isAnon = Boolean(message.is_anonymous)
  const status = message.delivery_status || message.status || 'sent'
  const seenUsers = message.seen_by || []

  const messageAgeMinutes = (Date.now() - new Date(message.created_at).getTime()) / (1000 * 60)
  const canEdit = own && message.message_type === 'text' && message.id > 0 && messageAgeMinutes <= 15

  async function handleSaveEdit() {
    const trimmed = editDraft.trim()
    if (!trimmed || trimmed === message.body || !onEdit) {
      setIsEditing(false)
      return
    }
    setIsSavingEdit(true)
    setEditError('')
    try {
      await onEdit(message.id, trimmed)
      setIsEditing(false)
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Failed to save')
    } finally {
      setIsSavingEdit(false)
    }
  }

  function handleEditKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      void handleSaveEdit()
    } else if (e.key === 'Escape') {
      e.preventDefault()
      setIsEditing(false)
      setEditDraft(message.body || '')
      setEditError('')
    }
  }

  const seenText =
    seenUsers.length > 0
      ? `Seen by ${seenUsers.map(u => u.name).join(', ')}`
      : status === 'read' || status === 'seen'
      ? 'Read'
      : status === 'delivered'
      ? 'Delivered'
      : status === 'sent'
      ? 'Sent'
      : 'Sending…'

  const isMentionedMe = Boolean(
    !own &&
      message.body &&
      currentUsername &&
      new RegExp(`@${currentUsername}\\b`, 'i').test(message.body)
  )

  const reactions = message.reactions || {}

  // Parse product share card if present
  const isProductShare = Boolean(message.body?.startsWith('🛍️ [Product:'))
  let productCardData: { name: string; price: string; img: string } | null = null
  if (isProductShare && message.body) {
    const match = /🛍️ \[Product: (.*?) \| (\$.*?)\] - (.*)/.exec(message.body)
    if (match) {
      productCardData = { name: match[1], price: match[2], img: match[3] }
    }
  }

  return (
    <article
      className={`message-row relative group/msg ${own ? 'message-own' : ''} ${
        isAnon ? 'message-anon' : ''
      } ${isMentionedMe ? 'message-row-mentioned' : ''}`}
      onMouseEnter={() => setShowReactionBar(true)}
      onMouseLeave={() => setShowReactionBar(false)}
    >
      <div
        className={`message-avatar ${own ? 'my-message-avatar' : ''} ${
          isAnon ? 'avatar-anon-bubble' : ''
        }`}
      >
        {isAnon ? (
          '🎭'
        ) : (
          <UserAvatar avatarUrl={message.sender_avatar_url} fallback={message.sender_name} />
        )}
      </div>

      <div className="message-content">
        {/* Sender meta */}
        <div className="message-meta">
          <strong>
            {isAnon
              ? own
                ? 'You (Anonymous)'
                : 'Anonymous'
              : own
              ? `${message.sender_name} (You)`
              : message.sender_name}
          </strong>
          <small>{isAnon ? '@anonymous' : !own ? `@${message.sender_username}` : ''}</small>
          {message.is_forwarded && <span className="anon-tag">Forwarded</span>}
          {message.is_pinned && <span className="anon-tag text-blue-600">📌 Pinned</span>}
          {isAnon && <span className="anon-tag">Anonymous</span>}
          {isMentionedMe && (
            <span className="mentioned-badge" title="You were mentioned in this message">
              @ Mentioned you
            </span>
          )}
          <time>{time}</time>
          {message.is_edited && (
            <span
              className="edited-tag"
              title={
                message.edited_at
                  ? `Edited at ${new Date(message.edited_at).toLocaleTimeString([], {
                      hour: 'numeric',
                      minute: '2-digit',
                    })}`
                  : 'Edited'
              }
            >
              · Edited
            </span>
          )}
        </div>

        {/* Message bubble wrap */}
        <div className="message-bubble-wrap relative">
          {/* Reaction Bar on hover */}
          {showReactionBar && !isEditing && (
            <div className="comm-reaction-bar">
              {quickEmojis.map(emoji => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => onReact && onReact(emoji)}
                  className="comm-react-emoji-btn"
                  title={`React ${emoji}`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}

          {isEditing ? (
            <div className="message-edit-box">
              <textarea
                value={editDraft}
                onChange={e => setEditDraft(e.target.value)}
                onKeyDown={handleEditKeyDown}
                className="message-edit-input"
                autoFocus
                disabled={isSavingEdit}
                rows={Math.max(1, Math.min(6, editDraft.split('\n').length))}
              />
              {editError && <span className="edit-error-text">{editError}</span>}
              <div className="message-edit-actions">
                <button
                  type="button"
                  className="edit-cancel-btn"
                  onClick={() => {
                    setIsEditing(false)
                    setEditDraft(message.body || '')
                    setEditError('')
                  }}
                  disabled={isSavingEdit}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="edit-save-btn"
                  onClick={handleSaveEdit}
                  disabled={isSavingEdit || !editDraft.trim() || editDraft.trim() === message.body}
                >
                  {isSavingEdit ? 'Saving…' : 'Save'}
                </button>
              </div>
            </div>
          ) : (
            <div
              className={`message-bubble ${own ? 'bubble-own' : ''} ${isAnon ? 'bubble-anon' : ''}`}
              onClick={() => own && setShowStatusDetails(v => !v)}
              title={own ? `Status: ${seenText}` : undefined}
            >
              {/* Quoted Reply inside bubble */}
              {message.reply_to && (
                <div className="comm-msg-quoted">
                  <strong>{message.reply_to.sender_name}:</strong>{' '}
                  <span className="truncate">
                    {message.reply_to.body || `[${message.reply_to.message_type}]`}
                  </span>
                </div>
              )}

              {/* Photo Image attachment */}
              {message.message_type === 'image' && message.image_url && (
                <div className="message-image-wrap">
                  <img
                    src={getMediaUrl(message.image_url)}
                    alt="Shared attachment"
                    className="message-shared-image"
                    onClick={e => {
                      e.stopPropagation()
                      window.open(getMediaUrl(message.image_url), '_blank')
                    }}
                    title="Click to view full image"
                  />
                </div>
              )}

              {/* Voice Player */}
              {message.message_type === 'voice' && (
                <VoicePlayer
                  voiceUrl={getMediaUrl(message.file_url)}
                  durationSeconds={message.voice_duration}
                  isMyMessage={own}
                />
              )}

              {/* File Attachment card */}
              {message.message_type === 'file' && message.file_url && (
                <a
                  href={getMediaUrl(message.file_url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="comm-file-card"
                  onClick={e => e.stopPropagation()}
                >
                  <span className="comm-file-icon">📄</span>
                  <div className="comm-file-info">
                    <span className="comm-file-name">{message.file_name || 'Document'}</span>
                    <span className="comm-file-size">
                      {message.file_size ? `${Math.round(message.file_size / 1024)} KB` : 'File'}
                    </span>
                  </div>
                </a>
              )}

              {/* Location Card */}
              {message.message_type === 'location' && (
                <a
                  href={`https://maps.google.com/?q=${message.location_lat},${message.location_lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="comm-location-card"
                  onClick={e => e.stopPropagation()}
                >
                  <span className="text-xl">📍</span>
                  <div className="flex flex-col">
                    <span className="font-bold text-xs">{message.location_name || 'Location'}</span>
                    <span className="text-[10px] underline opacity-80">Open in Google Maps</span>
                  </div>
                </a>
              )}

              {/* Product Card Share */}
              {productCardData && (
                <div className="comm-product-card" onClick={e => e.stopPropagation()}>
                  {productCardData.img ? (
                    <img src={productCardData.img} alt="" className="comm-product-img" />
                  ) : (
                    <div className="comm-product-img flex items-center justify-center text-xl">🛍️</div>
                  )}
                  <div className="comm-product-info">
                    <span className="comm-product-title">{productCardData.name}</span>
                    <span className="comm-product-price">{productCardData.price}</span>
                  </div>
                </div>
              )}

              {/* Text Body */}
              {message.body && !isProductShare && (
                <div className="message-text-body">
                  {renderFormattedBody(message.body, currentUsername)}
                </div>
              )}

              {/* Message Tick Indicator for own messages inside bubble footer */}
              {own && (
                <span className="comm-tick" title={seenText}>
                  {status === 'sending' ? (
                    <span className="text-[10px] opacity-70">🕒</span>
                  ) : status === 'read' || status === 'seen' ? (
                    /* Double blue check */
                    <svg className="w-3.5 h-3.5 comm-tick-blue" viewBox="0 0 16 16" fill="currentColor">
                      <path d="M12.354 4.354a.5.5 0 0 0-.708-.708L5 10.293 1.854 7.146a.5.5 0 1 0-.708.708l3.5 3.5a.5.5 0 0 0 .708 0l7-7zm-3 0a.5.5 0 0 0-.708-.708L5 7.293 6.354 8.646l3-3z" />
                    </svg>
                  ) : status === 'delivered' ? (
                    /* Double gray check */
                    <svg className="w-3.5 h-3.5 comm-tick-gray" viewBox="0 0 16 16" fill="currentColor">
                      <path d="M12.354 4.354a.5.5 0 0 0-.708-.708L5 10.293 1.854 7.146a.5.5 0 1 0-.708.708l3.5 3.5a.5.5 0 0 0 .708 0l7-7zm-3 0a.5.5 0 0 0-.708-.708L5 7.293 6.354 8.646l3-3z" />
                    </svg>
                  ) : (
                    /* Single check (Sent) */
                    <svg className="w-3.5 h-3.5 comm-tick-gray" viewBox="0 0 16 16" fill="currentColor">
                      <path d="M13.854 3.646a.5.5 0 0 1 0 .708l-7 7a.5.5 0 0 1-.708 0l-3.5-3.5a.5.5 0 1 1 .708-.708L6.5 10.293l6.646-6.647a.5.5 0 0 1 .708 0z" />
                    </svg>
                  )}
                </span>
              )}
            </div>
          )}

          {/* Action buttons (Reply, Forward, Pin, Edit, Delete) */}
          {!isEditing && (
            <div className="msg-actions-group">
              {onReply && (
                <button
                  type="button"
                  className="msg-action-btn"
                  onClick={e => {
                    e.stopPropagation()
                    onReply()
                  }}
                  title="Reply to message"
                >
                  ↩
                </button>
              )}
              {onForward && (
                <button
                  type="button"
                  className="msg-action-btn"
                  onClick={e => {
                    e.stopPropagation()
                    onForward()
                  }}
                  title="Forward message"
                >
                  ↪
                </button>
              )}
              {onPin && (
                <button
                  type="button"
                  className="msg-action-btn"
                  onClick={e => {
                    e.stopPropagation()
                    onPin()
                  }}
                  title={message.is_pinned ? 'Unpin message' : 'Pin message'}
                >
                  📌
                </button>
              )}
              {canEdit && (
                <button
                  type="button"
                  className="msg-action-btn msg-edit-action-btn"
                  onClick={e => {
                    e.stopPropagation()
                    setIsEditing(true)
                    setEditDraft(message.body || '')
                    setEditError('')
                  }}
                  title="Edit message (within 15 min)"
                >
                  ✎
                </button>
              )}
              {canDelete && onDelete && message.id > 0 && (
                <button
                  type="button"
                  className="msg-action-btn msg-delete-action-btn"
                  onClick={e => {
                    e.stopPropagation()
                    onDelete(message)
                  }}
                  title="Delete message for everyone"
                >
                  🗑
                </button>
              )}
            </div>
          )}
        </div>

        {/* Reactions pills under bubble */}
        {Object.keys(reactions).length > 0 && (
          <div className="comm-reactions-list">
            {Object.entries(reactions).map(([emoji, userIds]) => {
              const reactedByMe = userIds.includes(currentUserId)
              return (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => onReact && onReact(emoji)}
                  className={`comm-reaction-pill ${reactedByMe ? 'reacted-by-me' : ''}`}
                >
                  <span>{emoji}</span>
                  <span>{userIds.length}</span>
                </button>
              )
            })}
          </div>
        )}
      </div>
    </article>
  )
}

function MemberPanel({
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
                        💾 {photoBusy ? 'Saving…' : 'Save'}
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
                        📷 Choose photo from PC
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
                      <option value="admin">🛡️ Admin</option>
                      <option value="moderator">⚔️ Moderator</option>
                      <option value="contributor">⭐ Contributor</option>
                      <option value="member">👤 Member</option>
                    </select>
                  )}
                  <button
                    type="button"
                    className="nickname-action-button"
                    onClick={() => startEditNickname(member)}
                    title={hasNickname ? 'Change nickname' : 'Set nickname'}
                  >
                    ✎ {hasNickname ? 'Change Nick' : 'Set Nick'}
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
        <span>ⓘ</span>
        <p>
          Invite someone by sharing invite code <strong>{group.invite_code}</strong>. They can enter it from
          their Groups panel.
        </p>
      </div>
    </div>
  )
}

function WelcomePanel({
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
                <span className="dashboard-card-arrow">↗</span>
              )}
            </button>
          ))}
        </div>
      ) : (
        <div className="dashboard-empty">
          <span className="empty-mark">🔒</span>
          <strong>No conversations yet</strong>
          <p>Start a direct message, create a group, or join with an invite code.</p>
        </div>
      )}
    </div>
  )
}
