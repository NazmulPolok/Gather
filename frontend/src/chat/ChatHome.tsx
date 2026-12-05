import { Fragment, useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import {
  api,
  getWebSocketUrl,
  type AuthUser,
  type Group,
  type Member,
  type Message,
  type NotificationItem,
  type ApiProduct,
  type UserSearchResult,
} from '../api/client'
import { GroupAvatar } from '../components/GroupAvatar'
import { UserAvatar } from '../components/UserAvatar'
import { CallModal } from './CallModal'
import { SafetyNumberModal } from './SafetyNumberModal'
import { ChatBackupModal } from './ChatBackupModal'
import { VoiceRecorder } from './VoiceRecorder'
import { ForwardModal } from './ForwardModal'
import { DisappearingSettingsModal } from './DisappearingSettingsModal'
import { DirectChatStarterModal } from './DirectChatStarterModal'
import { StoreCatalogShareModal } from './StoreCatalogShareModal'
import { OfflineQueueManager } from './offlineQueue'
import { getOrCreateDeviceKeys } from './crypto'
import { ChatIcon, StarIcon, BellIcon, BellOffIcon, TimerIcon, AnonAvatarIcon, CameraIcon, PencilIcon, LockIcon, BackupIcon, FolderIcon, UsersIcon, PinIcon, PaperclipIcon, DocumentIcon, MapPinIcon, ShoppingBagIcon, MicIcon, SmileIcon, SendIcon, TrashIcon, CloseIcon, CheckIcon, SwitchIcon } from './icons'
import { formatChatDateDivider, getMessageDateKey } from './format'
import { MessageBubble } from './MessageBubble'
import { MemberPanel } from './MemberPanel'
import { WelcomePanel } from './WelcomePanel'



export function ChatHome({
  token,
  user,
  notificationTarget,
  onNotificationHandled,
  unreadGroups,
  onUnreadGroups: _onUnreadGroups,
  pendingDirectChatPeer,
  onPendingDirectChatHandled,
}: {
  token: string
  user: AuthUser
  notificationTarget: NotificationItem | null
  onNotificationHandled: () => void
  unreadGroups: Record<number, number>
  onUnreadGroups?: (counts: Record<number, number>) => void
  pendingDirectChatPeer?: AuthUser | null
  onPendingDirectChatHandled?: () => void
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
  const [typingUsers, setTypingUsers] = useState<Record<number, { name: string; avatar_url?: string | null; is_anonymous?: boolean; lastActive: number }>>({})
  const [onlineUserIds, setOnlineUserIds] = useState<Set<number>>(new Set())
  const wsRef = useRef<WebSocket | null>(null)
  const typingTimeoutRef = useRef<number | null>(null)
  const isCurrentlyTypingRef = useRef(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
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

  // Confirmed Profile Friends & Platform-Wide User Search
  const [confirmedFriends, setConfirmedFriends] = useState<AuthUser[]>([])
  const [chatSearchQuery, setChatSearchQuery] = useState('')
  const [matchingUsers, setMatchingUsers] = useState<UserSearchResult[]>([])
  const [isSearchingUsers, setIsSearchingUsers] = useState(false)

  useEffect(() => {
    let live = true
    api.getFriendsList(token)
      .then(list => {
        if (live) setConfirmedFriends(list)
      })
      .catch(() => {})
    return () => { live = false }
  }, [token])

  // Real-time platform-wide user discovery in chat search
  useEffect(() => {
    const q = chatSearchQuery.trim()
    if (!q) {
      setMatchingUsers([])
      setIsSearchingUsers(false)
      return
    }

    setIsSearchingUsers(true)
    const timer = setTimeout(async () => {
      try {
        const results = await api.searchUsers(token, q, 10)
        setMatchingUsers(results.filter(r => r.id !== user.id))
      } catch {
        setMatchingUsers([])
      } finally {
        setIsSearchingUsers(false)
      }
    }, 200)

    return () => clearTimeout(timer)
  }, [chatSearchQuery, token, user.id])

  // Automatically open 1-to-1 inbox when navigated from profile or user card
  useEffect(() => {
    if (!pendingDirectChatPeer) return
    let active = true

    async function openDirectChatWithPeer(peer: AuthUser) {
      setBusy(true)
      try {
        const directChat = await api.getOrCreateDirectChat(token, peer.id)
        if (!active) return
        setGroups(curr => {
          const exists = curr.some(g => g.id === directChat.id)
          return exists ? curr.map(g => g.id === directChat.id ? directChat : g) : [directChat, ...curr]
        })
        setInboxTab('all')
        setCategoryFilter('all')
        setActiveGroup(directChat)
        setShowMembers(false)
        setMobileSidebarOpen(false)
        setChatSearchQuery('')
        onPendingDirectChatHandled?.()
        setTimeout(() => {
          composerTextareaRef.current?.focus()
        }, 150)
      } catch (err) {
        if (!active) return
        setError(err instanceof Error ? err.message : 'Could not open direct chat')
        onPendingDirectChatHandled?.()
      } finally {
        if (active) setBusy(false)
      }
    }

    void openDirectChatWithPeer(pendingDirectChatPeer)
    return () => { active = false }
  }, [pendingDirectChatPeer, token])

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
      setError('')
    } catch (cause) {
      const msg = cause instanceof Error ? cause.message : 'Could not edit message'
      setError(msg)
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
          const msgMap = new Map<number, Message>()
          // Preserve all existing confirmed and pending messages so they never vanish
          for (const m of current) {
            msgMap.set(m.id, m)
          }
          // Merge newly fetched messages from server
          for (const m of result) {
            msgMap.set(m.id, m)
            // If server returned a matching message for our optimistic pending message, clear the pending one
            if (m.sender_id === user.id) {
              for (const [id, ex] of msgMap.entries()) {
                if (
                  id < 0 &&
                  ((ex.message_type === m.message_type && ex.body === m.body) ||
                    (ex.client_msg_id && ex.client_msg_id === m.client_msg_id))
                ) {
                  msgMap.delete(id)
                }
              }
            }
          }
          const merged = Array.from(msgMap.values()).sort((a, b) => {
            if (a.id < 0 && b.id > 0) return 1
            if (a.id > 0 && b.id < 0) return -1
            return new Date(a.created_at).getTime() - new Date(b.created_at).getTime() || a.id - b.id
          })
          return merged
        })
        setError('')
      } catch (cause) {
        if (!quiet) setError(cause instanceof Error ? cause.message : 'Could not load messages')
      } finally {
        if (!quiet) setLoadingMessages(false)
      }
    },
    [token, user.id]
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
    setMessages([])
    const groupId = activeGroup.id
    void loadMessages(groupId)

    const fetchMembers = () => {
      api.members(token, groupId).then(setMembers).catch(() => undefined)
    }
    fetchMembers()

    // New messages arrive over the group WebSocket; polling is only a fallback while it is down.
    let tick = 0
    const interval = window.setInterval(() => {
      tick += 1
      if (wsRef.current?.readyState === WebSocket.OPEN && tick % 6 !== 0) return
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
      setError('Image size cannot exceed 10MB.')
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
      setError(err instanceof Error ? err.message : 'Failed to send voice message')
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
      setError(err instanceof Error ? err.message : 'Failed to upload attachment')
    } finally {
      setBusy(false)
    }
  }

  // Share Location
  function handleShareLocation() {
    if (!activeGroup) return
    setShowAttachmentMenu(false)
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.')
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
          setError('Could not send location')
        }
      },
      () => {
        setError('Could not retrieve current location')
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
      setError('Could not share product')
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
    setError('')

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
          const hasSent = current.some(m => m.id === sent.id)
          const hasTemp = current.some(m => m.id === tempId)
          if (hasSent) {
            return current.filter(m => m.id !== tempId).map(m => (m.id === sent.id ? sent : m))
          }
          if (hasTemp) {
            return current.map(m => (m.id === tempId ? sent : m))
          }
          return [...current, sent]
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
          const hasSent = current.some(m => m.id === sent.id)
          const hasTemp = current.some(m => m.id === tempId)
          if (hasSent) {
            return current.filter(m => m.id !== tempId).map(m => (m.id === sent.id ? sent : m))
          }
          if (hasTemp) {
            return current.map(m => (m.id === tempId ? sent : m))
          }
          return [...current, sent]
        })
        setMessageText('')
      }
    } catch (cause) {
      // Mark as failed in UI with retry capability
      setMessages(current =>
        current.map(m => (m.id === tempId ? { ...m, delivery_status: undefined, status: 'sending' } : m))
      )
      setError(cause instanceof Error ? cause.message : 'Message could not be sent')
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
      setError(cause instanceof Error ? cause.message : 'Could not approve member')
    }
  }

  async function removeMember(member: Member) {
    if (!activeGroup || !window.confirm(`Remove ${member.email} from this group?`)) return
    try {
      await api.removeMember(token, activeGroup.id, member.user_id)
      setMembers(current => current.filter(item => item.user_id !== member.user_id))
      setNotice(`${member.email} was removed from the group.`)
      setError('')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not remove member')
    }
  }

  async function updateMemberRole(member: Member, role: Member['role']) {
    if (!activeGroup) return
    try {
      await api.updateMemberRole(token, activeGroup.id, member.user_id, role)
      setMembers(current => current.map(item => (item.user_id === member.user_id ? { ...item, role } : item)))
      const targetName = [member.first_name, member.last_name].filter(Boolean).join(' ') || member.username
      setNotice(`${targetName} role updated to ${role.toUpperCase()}.`)
      setError('')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update role')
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
      setError('')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update nickname')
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
      setError(cause instanceof Error ? cause.message : 'Could not leave group')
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

  async function handleStartDirectWithUser(peer: { id: number; username?: string; first_name?: string; last_name?: string; nickname?: string | null; avatar_url?: string | null }) {
    setBusy(true)
    try {
      const directGroup = await api.getOrCreateDirectChat(token, peer.id)
      setGroups(curr => {
        const exists = curr.some(g => g.id === directGroup.id)
        return exists ? curr.map(g => g.id === directGroup.id ? directGroup : g) : [directGroup, ...curr]
      })
      setInboxTab('all')
      setCategoryFilter('all')
      setActiveGroup(directGroup)
      setShowMembers(false)
      setMobileSidebarOpen(false)
      setChatSearchQuery('')
      setMatchingUsers([])
      setTimeout(() => {
        composerTextareaRef.current?.focus()
      }, 150)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start direct chat')
    } finally {
      setBusy(false)
    }
  }

  const matchingFriends = chatSearchQuery.trim()
    ? confirmedFriends.filter(f => {
        const q = chatSearchQuery.toLowerCase().trim()
        const full = `${f.first_name} ${f.last_name}`.toLowerCase()
        const nick = (f.nickname || '').toLowerCase()
        const uname = f.username.toLowerCase()
        return full.includes(q) || nick.includes(q) || uname.includes(q)
      })
    : []

  const otherMatchingUsers = matchingUsers.filter(u => !matchingFriends.some(f => f.id === u.id))

  const searchFilteredGroups = filteredGroups.filter(g => {
    if (!chatSearchQuery.trim()) return true
    const q = chatSearchQuery.toLowerCase().trim()
    return g.name.toLowerCase().includes(q)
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
              style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="2">
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
              </svg>
              <span>Starred</span>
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

          {/* Search friends & chats */}
          <div className="comm-search-box-wrap" style={{ padding: '8px 4px 2px' }}>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <svg style={{ position: 'absolute', left: '10px', width: '14px', height: '14px', color: '#94a3b8' }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                type="text"
                placeholder="Search friends & chats..."
                value={chatSearchQuery}
                onChange={e => setChatSearchQuery(e.target.value)}
                style={{
                  width: '100%',
                  padding: '7px 28px 7px 32px',
                  borderRadius: '16px',
                  border: '1px solid var(--border-color, #e2e8f0)',
                  background: 'var(--surface-subtle, #f8fafc)',
                  fontSize: '12px',
                  color: 'var(--text-color, #1e293b)',
                  outline: 'none',
                }}
              />
              {chatSearchQuery && (
                <button
                  type="button"
                  onClick={() => setChatSearchQuery('')}
                  style={{ position: 'absolute', right: '8px', background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
                  aria-label="Clear search"
                >
                  <CloseIcon className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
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
          {/* Searching Status Indicator */}
          {chatSearchQuery.trim() && isSearchingUsers && (
            <div style={{ padding: '6px 8px', fontSize: '11.5px', color: '#64748b', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span className="spinner" style={{ width: '12px', height: '12px' }} /> Searching users & contacts…
            </div>
          )}

          {/* Confirmed Friends Search Results */}
          {chatSearchQuery.trim() && matchingFriends.length > 0 && (
            <div style={{ marginBottom: '10px', padding: '4px' }}>
              <div style={{ fontSize: '10.5px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#64748b', marginBottom: '6px', paddingLeft: '4px' }}>
                Friends ({matchingFriends.length})
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                {matchingFriends.map(f => {
                  const fName = f.nickname || `${f.first_name} ${f.last_name}`.trim() || f.username
                  const isOnline = onlineUserIds.has(f.id)
                  return (
                    <div
                      key={f.id}
                      onClick={() => handleStartDirectWithUser(f)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '6px 8px',
                        borderRadius: '10px',
                        cursor: 'pointer',
                        background: 'var(--surface-bg, #ffffff)',
                        border: '1px solid var(--border-color, #e2e8f0)',
                      }}
                      className="hover:bg-blue-50 dark:hover:bg-slate-800 transition"
                      title={`Open direct inbox with ${fName}`}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                        <div style={{ position: 'relative' }}>
                          <UserAvatar avatarUrl={f.avatar_url} fallback={fName} size={32} />
                          {isOnline && (
                            <span style={{ position: 'absolute', bottom: 0, right: 0, width: '8px', height: '8px', background: '#22c55e', borderRadius: '50%', border: '1.5px solid white' }} />
                          )}
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <strong style={{ display: 'block', fontSize: '12.5px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {fName}
                          </strong>
                          <span style={{ fontSize: '11px', color: '#64748b' }}>@{f.username}</span>
                        </div>
                      </div>
                      <span style={{ fontSize: '11px', fontWeight: 600, color: '#2563eb', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        Chat <ChatIcon className="w-3 h-3 text-blue-600" />
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* Other Registered Platform Users */}
          {chatSearchQuery.trim() && otherMatchingUsers.length > 0 && (
            <div style={{ marginBottom: '10px', padding: '4px' }}>
              <div style={{ fontSize: '10.5px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#64748b', marginBottom: '6px', paddingLeft: '4px' }}>
                People / Contacts ({otherMatchingUsers.length})
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                {otherMatchingUsers.map(u => {
                  const uName = u.nickname || `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.username
                  return (
                    <div
                      key={u.id}
                      onClick={() => handleStartDirectWithUser(u)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '6px 8px',
                        borderRadius: '10px',
                        cursor: 'pointer',
                        background: 'var(--surface-bg, #ffffff)',
                        border: '1px solid var(--border-color, #e2e8f0)',
                      }}
                      className="hover:bg-blue-50 dark:hover:bg-slate-800 transition"
                      title={`Send message to ${uName}`}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                        <UserAvatar avatarUrl={u.avatar_url} fallback={uName} size={32} />
                        <div style={{ minWidth: 0 }}>
                          <strong style={{ display: 'block', fontSize: '12.5px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {uName}
                          </strong>
                          <span style={{ fontSize: '11px', color: '#64748b' }}>@{u.username}</span>
                        </div>
                      </div>
                      <span style={{ fontSize: '11px', fontWeight: 600, color: '#2563eb', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        Message <ChatIcon className="w-3 h-3 text-blue-600" />
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {chatSearchQuery.trim() && (matchingFriends.length > 0 || otherMatchingUsers.length > 0) && searchFilteredGroups.length > 0 && (
            <div style={{ fontSize: '10.5px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#64748b', margin: '8px 0 4px', paddingLeft: '4px' }}>
              Conversations
            </div>
          )}

          {loadingGroups ? (
            <div className="sidebar-loading">
              <span className="spinner" /> Loading chats…
            </div>
          ) : searchFilteredGroups.length ? (
            searchFilteredGroups.map(group => {
              const isActive = activeGroup?.id === group.id
              const isStarred = starredGroupIds.has(group.id)
              const isMuted = group.is_muted_by?.includes(user.id)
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
                      {isStarred && <StarIcon filled className="w-3 h-3 text-amber-500 shrink-0" />}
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
                      {isMuted && <span title="Muted"><BellOffIcon className="w-3 h-3 text-slate-400 inline-block" /></span>}
                      {group.disappearing_timer ? (
                        <span title="Disappearing messages enabled"><TimerIcon className="w-3 h-3 text-amber-500 inline-block" /></span>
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
            <div className="no-groups">
              {chatSearchQuery.trim()
                ? (matchingFriends.length === 0 && otherMatchingUsers.length === 0 && searchFilteredGroups.length === 0
                    ? (isSearchingUsers ? 'Searching…' : `No contacts or chats found matching "${chatSearchQuery}".`)
                    : '')
                : 'No chats found in this tab.'}
            </div>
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
            <span className={`avatar ${sendAsAnonymous ? 'avatar-anon flex items-center justify-center' : ''}`}>
              {sendAsAnonymous ? (
                <AnonAvatarIcon className="w-5 h-5 text-indigo-500" />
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
            <CheckIcon className="w-4 h-4 text-emerald-500 inline-block" />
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
                    avatarUrl={activeGroup.avatar_url}
                    name={activeGroup.name}
                    size={42}
                  />
                </span>
                {activeGroup.group_type !== 'direct' && isAdmin && (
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
                        void uploadGroupPhoto(file)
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
                      {savingGroupPhoto ? '…' : <CameraIcon className="w-4 h-4" />}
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
                    {activeGroup.group_type !== 'direct' && isAdmin && (
                      <button
                        className="edit-group-name-btn"
                        onClick={() => {
                          setEditName(activeGroup.name)
                          setIsEditingName(true)
                        }}
                        title="Change group name"
                        aria-label="Change group name"
                      >
                        <PencilIcon className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {groups.length > 1 && (
                      <button
                        type="button"
                        className="header-quick-switch-trigger"
                        onClick={() => setShowGroupSwitcher(true)}
                        title="Switch to another conversation"
                      >
                        <span className="inline-flex items-center gap-1"><SwitchIcon className="w-3 h-3" /> Switch ▾</span>
                      </button>
                    )}
                  </div>
                )}
                {activeGroup.group_type === 'direct' ? (
                  <p>
                    <span className="online-dot" />
                    {peerMember && onlineUserIds.has(peerMember.user_id) ? (
                      <strong className="online-active-label">Active now · </strong>
                    ) : null}
                    <span>Direct Message · End-to-end encrypted</span>
                  </p>
                ) : (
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
                )}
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
                  <LockIcon className="w-3.5 h-3.5 text-emerald-500" />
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
                  <TimerIcon className="w-3.5 h-3.5 text-amber-500" />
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
                  <BackupIcon className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
                </button>

                {/* Star / Favorite */}
                <button
                  type="button"
                  className="outline-button"
                  onClick={() => toggleStarChat(activeGroup.id)}
                  title={starredGroupIds.has(activeGroup.id) ? 'Remove from Starred' : 'Star this chat'}
                >
                  <StarIcon
                    filled={starredGroupIds.has(activeGroup.id)}
                    className={`w-3.5 h-3.5 ${starredGroupIds.has(activeGroup.id) ? 'text-amber-500' : 'text-slate-400'}`}
                  />
                </button>

                {/* Mute */}
                <button
                  type="button"
                  className="outline-button"
                  onClick={() => toggleMuteGroup(activeGroup)}
                  title={activeGroup.is_muted_by?.includes(user.id) ? 'Unmute chat' : 'Mute chat'}
                >
                  {activeGroup.is_muted_by?.includes(user.id) ? (
                    <BellIcon className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
                  ) : (
                    <BellOffIcon className="w-3.5 h-3.5 text-slate-400" />
                  )}
                </button>

                {/* Archive */}
                <button
                  type="button"
                  className="outline-button"
                  onClick={() => toggleArchiveGroup(activeGroup)}
                  title={activeGroup.is_archived_by?.includes(user.id) ? 'Unarchive chat' : 'Archive chat'}
                >
                  <FolderIcon className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
                </button>

                {/* Members panel toggle */}
                {activeGroup.group_type !== 'direct' && (
                  <button
                    className={`outline-button ${showMembers ? 'pressed' : ''}`}
                    onClick={() => setShowMembers(v => !v)}
                  >
                    <span className="inline-flex items-center gap-1.5"><UsersIcon className="w-3.5 h-3.5" /> Members</span>
                    {pendingCount > 0 && <b className="pending-badge">{pendingCount}</b>}
                  </button>
                )}
              </div>
            </header>

            {/* PINNED MESSAGE BANNER */}
            {pinnedMessage && (
              <div className="comm-pinned-banner">
                <span className="comm-pinned-icon"><PinIcon className="w-3.5 h-3.5 text-blue-600" /></span>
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
                    <div className="intro-mark">
                      <LockIcon className="w-8 h-8 text-emerald-500 inline-block" />
                    </div>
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
                      aria-label="Cancel reply"
                    >
                      <CloseIcon className="w-3.5 h-3.5" />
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
                      aria-label="Remove attachment"
                    >
                      <CloseIcon className="w-3.5 h-3.5" />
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
                          <PaperclipIcon className="w-4 h-4 text-slate-500" />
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
                              <CameraIcon className="w-4 h-4 text-blue-500 shrink-0" /> Photo / Video
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setShowAttachmentMenu(false)
                                fileInputRef.current?.click()
                              }}
                              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition text-left"
                            >
                              <DocumentIcon className="w-4 h-4 text-amber-500 shrink-0" /> Document / File
                            </button>
                            <button
                              type="button"
                              onClick={handleShareLocation}
                              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition text-left"
                            >
                              <MapPinIcon className="w-4 h-4 text-rose-500 shrink-0" /> Share Location
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setShowAttachmentMenu(false)
                                setShowStoreCatalogShareModal(true)
                              }}
                              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded-xl transition text-left"
                            >
                              <ShoppingBagIcon className="w-4 h-4 text-emerald-500 shrink-0" /> Share Product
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
                          ? 'Posting as Anonymous · Identity hidden from members'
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
                        <MicIcon className="w-4 h-4 text-slate-500" />
                      </button>

                      {/* Emoji button */}
                      <button
                        type="button"
                        className="emoji-button"
                        onClick={() => setShowEmojiPicker(v => !v)}
                        aria-label="Insert emoji"
                      >
                        <SmileIcon className="w-4 h-4 text-slate-500" />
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
                        <SendIcon className="w-4 h-4 inline-block" />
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
                <span className="inline-flex items-center gap-1.5"><SwitchIcon className="w-4 h-4 text-blue-600" /> Switch Group</span>
              </h3>
              <button
                type="button"
                className="quick-switcher-close"
                onClick={() => setShowGroupSwitcher(false)}
                aria-label="Close"
              >
                <CloseIcon className="w-3.5 h-3.5" />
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
                {deletingMessage ? 'Deleting…' : (
                  <span className="inline-flex items-center gap-1.5">
                    <TrashIcon className="w-4 h-4" /> Delete for everyone
                  </span>
                )}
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



