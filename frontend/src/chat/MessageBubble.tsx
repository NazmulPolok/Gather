import { Fragment, useState, type KeyboardEvent } from 'react'
import {
  getMediaUrl,
  type Message,
} from '../api/client'
import { UserAvatar } from '../components/UserAvatar'
import { VoicePlayer } from './VoicePlayer'
import { TimerIcon, AnonAvatarIcon, PencilIcon, PinIcon, DocumentIcon, MapPinIcon, ShoppingBagIcon, SmileIcon, TrashIcon, ReplyIcon, ForwardIcon } from './icons'

export function renderFormattedBody(text: string, currentUsername: string) {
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

export function MessageBubble({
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
  const [isEditing, setIsEditing] = useState(false)
  const [editDraft, setEditDraft] = useState(message.body || '')
  const [isSavingEdit, setIsSavingEdit] = useState(false)
  const [editError, setEditError] = useState('')
  const [isHovered, setIsHovered] = useState(false)

  const quickEmojis = ['👍', '❤️', '😂', '😮', '😢', '🙏']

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
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div
        className={`message-avatar ${own ? 'my-message-avatar' : ''} ${
          isAnon ? 'avatar-anon-bubble flex items-center justify-center' : ''
        }`}
      >
        {isAnon ? (
          <AnonAvatarIcon className="w-5 h-5 text-indigo-500" />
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
          {message.is_pinned && (
            <span className="anon-tag text-blue-600 inline-flex items-center gap-1">
              <PinIcon className="w-3 h-3 text-blue-600" /> Pinned
            </span>
          )}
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
          {/* Reaction Bar on hover / toggle */}
          {isHovered && !isEditing && (
            <div
              className="comm-reaction-bar"
              role="toolbar"
              aria-label="Reactions"
              onMouseEnter={() => setIsHovered(true)}
            >
              {quickEmojis.map(emoji => (
                <button
                  key={emoji}
                  type="button"
                  onClick={e => {
                    e.stopPropagation()
                    onReact?.(emoji)
                    setIsHovered(false)
                  }}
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
                  <span className="comm-file-icon">
                    <DocumentIcon className="w-5 h-5 text-blue-500" />
                  </span>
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
                  <span className="text-xl">
                    <MapPinIcon className="w-5 h-5 text-rose-500" />
                  </span>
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
                    <div className="comm-product-img flex items-center justify-center text-xl">
                      <ShoppingBagIcon className="w-6 h-6 text-emerald-600" />
                    </div>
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
                    <span className="text-[10px] opacity-70 inline-flex items-center">
                      <TimerIcon className="w-3 h-3 text-slate-400" />
                    </span>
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

          {/* Action buttons (Reply, Forward, Pin, Edit, Delete, React) */}
          {!isEditing && (
            <div className="msg-actions-group">
              {onReact && (
                <button
                  type="button"
                  className="msg-action-btn flex items-center justify-center"
                  onClick={e => {
                    e.stopPropagation()
                    setIsHovered(v => !v)
                  }}
                  title="React to message"
                  aria-label="React"
                >
                  <SmileIcon className="w-3.5 h-3.5" />
                </button>
              )}
              {onReply && (
                <button
                  type="button"
                  className="msg-action-btn flex items-center justify-center"
                  onClick={e => {
                    e.stopPropagation()
                    onReply()
                  }}
                  title="Reply to message"
                  aria-label="Reply"
                >
                  <ReplyIcon className="w-3.5 h-3.5" />
                </button>
              )}
              {onForward && (
                <button
                  type="button"
                  className="msg-action-btn flex items-center justify-center"
                  onClick={e => {
                    e.stopPropagation()
                    onForward()
                  }}
                  title="Forward message"
                  aria-label="Forward"
                >
                  <ForwardIcon className="w-3.5 h-3.5" />
                </button>
              )}
              {onPin && (
                <button
                  type="button"
                  className="msg-action-btn flex items-center justify-center"
                  onClick={e => {
                    e.stopPropagation()
                    onPin()
                  }}
                  title={message.is_pinned ? 'Unpin message' : 'Pin message'}
                  aria-label="Pin"
                >
                  <PinIcon className="w-3.5 h-3.5" />
                </button>
              )}
              {canEdit && (
                <button
                  type="button"
                  className="msg-action-btn msg-edit-action-btn flex items-center justify-center"
                  onClick={e => {
                    e.stopPropagation()
                    setIsEditing(true)
                    setEditDraft(message.body || '')
                    setEditError('')
                  }}
                  title="Edit message (within 15 min)"
                  aria-label="Edit"
                >
                  <PencilIcon className="w-3.5 h-3.5" />
                </button>
              )}
              {canDelete && onDelete && message.id > 0 && (
                <button
                  type="button"
                  className="msg-action-btn msg-delete-action-btn flex items-center justify-center"
                  onClick={e => {
                    e.stopPropagation()
                    onDelete(message)
                  }}
                  title="Delete message for everyone"
                  aria-label="Delete"
                >
                  <TrashIcon className="w-3.5 h-3.5" />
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
