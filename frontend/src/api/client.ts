const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, '')

export function getWebSocketUrl(path: string, token: string): string {
  const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  let base = `${wsProtocol}//${window.location.host}`
  if (API_URL.startsWith('http://') || API_URL.startsWith('https://')) {
    const url = new URL(API_URL)
    const protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
    base = `${protocol}//${url.host}`
  }
  const cleanPath = path.startsWith('/') ? path : `/${path}`
  return `${base}${cleanPath}?token=${encodeURIComponent(token)}`
}

export function getMediaUrl(path?: string | null): string {
  if (!path) return ''
  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('data:') || path.startsWith('blob:')) return path
  return `${API_URL}${path.startsWith('/') ? '' : '/'}${path}`
}

export type PresetAvatar = {
  id: string
  label: string
  emoji: string
  bg: string
  color: string
}

export const PRESET_AVATARS: PresetAvatar[] = [
  { id: 'preset:fox', label: 'Fox', emoji: '🦊', bg: '#feeed9', color: '#c25816' },
  { id: 'preset:panda', label: 'Panda', emoji: '🐼', bg: '#e8f3ea', color: '#2b5f3a' },
  { id: 'preset:lion', label: 'Lion', emoji: '🦁', bg: '#fff2d6', color: '#aa7119' },
  { id: 'preset:robot', label: 'Robot', emoji: '🤖', bg: '#e2f2f7', color: '#1e6884' },
  { id: 'preset:ninja', label: 'Ninja', emoji: '🥷', bg: '#efe8f7', color: '#5f358a' },
  { id: 'preset:astronaut', label: 'Astronaut', emoji: '🚀', bg: '#e4edf7', color: '#275283' },
  { id: 'preset:cat', label: 'Cat', emoji: '🐱', bg: '#fbe7ea', color: '#a0314b' },
  { id: 'preset:wizard', label: 'Wizard', emoji: '🧙', bg: '#f2e8fc', color: '#6d2db2' },
  { id: 'preset:bear', label: 'Bear', emoji: '🐻', bg: '#f5ebe3', color: '#7a4e2f' },
  { id: 'preset:tiger', label: 'Tiger', emoji: '🐯', bg: '#fdeee2', color: '#b3561a' },
  { id: 'preset:owl', label: 'Owl', emoji: '🦉', bg: '#e5f1f0', color: '#2a6a66' },
  { id: 'preset:frog', label: 'Frog', emoji: '🐸', bg: '#ebf5e7', color: '#38732e' },
]

export function getPresetAvatar(id?: string | null): PresetAvatar | undefined {
  if (!id || !id.startsWith('preset:')) return undefined
  return PRESET_AVATARS.find(a => a.id === id)
}

export function formatLastSeen(lastSeenAt?: string | null): string {
  if (!lastSeenAt) return 'Offline'
  const date = new Date(lastSeenAt)
  const now = new Date()
  const diffSec = Math.floor((now.getTime() - date.getTime()) / 1000)
  if (diffSec < 45) return 'Active now'
  if (diffSec < 120) return 'Active 1m ago'
  if (diffSec < 3600) return `Active ${Math.floor(diffSec / 60)}m ago`
  if (diffSec < 86400) return `Active ${Math.floor(diffSec / 3600)}h ago`
  if (diffSec < 172800) return 'Active yesterday'
  return `Active ${Math.floor(diffSec / 86400)}d ago`
}

export type AuthUser = {
  id: number
  email: string
  first_name: string
  last_name: string
  username: string
  avatar_url?: string | null
  nickname?: string | null
  created_at?: string | null
  last_seen_at?: string | null
  mutual_friends_count?: number
  mutual_friends_sample?: string[]
}

export type UserProfile = {
  id: number
  username: string
  first_name: string
  last_name: string
  nickname?: string | null
  avatar_url?: string | null
  created_at: string
  post_count: number
  total_upvotes: number
  community_count: number
}

export type AuthResponse = {
  access_token: string
  token_type: string
  user: AuthUser
}

export type DirectPeer = {
  id: number
  username: string
  first_name: string
  last_name: string
  avatar_url?: string | null
}

export type Group = {
  id: number
  name: string
  invite_code: string
  owner_id: number
  join_policy: 'open' | 'approval'
  avatar_url?: string | null
  group_type?: 'group' | 'direct' | 'channel' | 'community'
  disappearing_timer?: number
  is_archived_by?: number[]
  is_muted_by?: number[]
  pinned_message_id?: number | null
  direct_peer?: DirectPeer | null
}

export type Member = {
  user_id: number
  email: string
  first_name: string
  last_name: string
  username: string
  role: 'admin' | 'moderator' | 'contributor' | 'member'
  status: 'active' | 'pending' | 'rejected'
  nickname?: string | null
  avatar_url?: string | null
  last_seen_at?: string | null
  is_online?: boolean
}

export type SeenUser = {
  user_id: number
  name: string
  username: string
  avatar_url?: string | null
  read_at?: string | null
}

export type Message = {
  id: number
  group_id: number
  sender_id: number
  sender_name: string
  sender_username: string
  sender_avatar_url?: string | null
  message_type: 'text' | 'image' | 'voice' | 'file' | 'location'
  body?: string | null
  image_url?: string | null
  is_anonymous?: boolean
  is_edited?: boolean
  edited_at?: string | null
  created_at: string
  status?: 'sending' | 'sent' | 'delivered' | 'seen'
  seen_by?: SeenUser[]
  client_msg_id?: string | null
  reply_to_id?: number | null
  reply_to?: {
    id: number
    sender_id: number
    sender_name: string
    body?: string | null
    message_type: string
  } | null
  is_pinned?: boolean
  is_forwarded?: boolean
  disappearing_at?: string | null
  is_e2ee?: boolean
  e2ee_ciphertext?: string | null
  e2ee_iv?: string | null
  e2ee_key_id?: string | null
  file_url?: string | null
  file_name?: string | null
  file_size?: number | null
  file_type?: string | null
  voice_duration?: number | null
  location_lat?: number | null
  location_lng?: number | null
  location_name?: string | null
  delivery_status?: 'sent' | 'delivered' | 'read'
  reactions?: Record<string, number[]>
}

export type NotificationItem = {
  id: number
  group_id: number | null
  group_name: string | null
  actor_id: number
  actor_name: string
  actor_username: string
  notification_type: 'join_request' | 'message' | 'mention' | 'friend_request' | 'friend_accepted'
  resolution: 'accepted' | 'declined' | null
  message_id: number | null
  read_at: string | null
  created_at: string
}

export type NotificationFeed = { items: NotificationItem[]; unread_count: number }

export type AuthorSummary = {
  user_id: number
  name: string
  username: string
  avatar_url?: string | null
}

export type JoinRequestItem = {
  user_id: number
  name: string
  username: string
  avatar_url?: string | null
  requested_at: string
}

export type CommunitySummary = {
  id: number
  name: string
  slug: string
  description?: string | null
  avatar_url?: string | null
  banner_url?: string | null
  privacy_type?: 'public' | 'private'
  join_rule?: 'open' | 'approval'
  category?: string | null
  member_count: number
  is_member: boolean
  is_admin?: boolean
  is_pending?: boolean
  can_post?: boolean
  can_upload_video?: boolean
  pending_requests_count?: number
  creator_username?: string | null
  creator_name?: string | null
}

export type GroupSummary = {
  id: number
  name: string
  avatar_url?: string | null
}

export type CommentItem = {
  id: number
  post_id: number
  author: AuthorSummary
  content: string
  created_at: string
}

export type PostItem = {
  id: number
  community: CommunitySummary
  author: AuthorSummary
  title: string
  content?: string | null
  image_url?: string | null
  video_url?: string | null
  source?: string | null
  audience?: 'public' | 'friends' | 'only_me'
  allow_comments?: 'public' | 'friends' | 'mentioned'
  is_archived?: boolean
  is_deleted?: boolean
  deleted_at?: string | null
  scheduled_at?: string | null
  feeling?: string | null
  location?: string | null
  is_saved?: boolean
  is_snoozed?: boolean
  is_notifications_on?: boolean
  views_count?: number
  upvote_count: number
  has_upvoted: boolean
  comment_count: number
  created_at: string
  updated_at?: string | null
  comments: CommentItem[]
}

export type UserSettings = {
  who_can_see_posts: 'public' | 'friends' | 'only_me'
  who_can_comment: 'public' | 'friends' | 'mentioned'
  who_can_tag: 'everyone' | 'friends' | 'review'
  who_can_send_friend_requests: 'everyone' | 'friends_of_friends'
  who_can_see_friends_list: 'public' | 'friends' | 'only_me'
  post_notifications_enabled: boolean
  sound_enabled: boolean
  language: string
  font_size: 'standard' | 'compact' | 'comfortable'
  updated_at?: string | null
}

export type UserSession = {
  id: string
  device: string
  browser: string
  ip_address?: string | null
  location?: string | null
  is_current: boolean
  last_active_at: string
  created_at: string
}

export type ActivityItem = {
  id: string
  type: 'post' | 'comment' | 'reaction'
  action: string
  timestamp: string
  target_id: number
}

export interface FriendRequestItem {
  id: number
  user_id: number
  username: string
  name: string
  avatar_url?: string | null
  status: string
  created_at: string
  direction: 'incoming' | 'outgoing'
}

export interface FriendStatusResponse {
  target_user_id: number
  status: 'none' | 'pending_sent' | 'pending_received' | 'friends' | 'blocked'
  request_id?: number | null
}

export interface UserSearchResult {
  id: number
  username: string
  first_name: string
  last_name: string
  nickname?: string | null
  avatar_url?: string | null
  friend_status: 'none' | 'pending_sent' | 'pending_received' | 'friends' | 'blocked' | 'self'
  request_id?: number | null
}

export interface ApiShop {
  id: number
  owner_id: number
  owner_username: string
  name: string
  slug: string
  tagline: string | null
  category: string
  description: string | null
  email: string | null
  phone: string | null
  address: string | null
  city: string | null
  logo_url: string | null
  banner_gradient: string | null
  cover_url: string | null
  return_policy: string | null
  rating: number
  reviews_count: number
  status: string
  created_at: string
  products_count: number
}

export interface ApiProduct {
  id: number
  shop_id: number | null
  shop_name: string | null
  name: string
  category: string
  price: number
  original_price: number | null
  rating: number
  reviews_count: number
  badge: string | null
  description: string | null
  image_url: string
  in_stock: boolean
  created_at: string
}

export interface ApiOrderItem {
  id: number
  product_id: number | null
  product_name: string
  price: number
  quantity: number
  image_url: string | null
}

export interface ApiOrder {
  id: number
  order_code: string
  user_id: number
  total_amount: number
  shipping_name: string
  shipping_phone: string
  shipping_address: string
  shipping_city: string
  payment_method: string
  status: string
  created_at: string
  items: ApiOrderItem[]
}

export interface ApiMerchantOrderItem {
  id: number
  product_id: number | null
  product_name: string
  price: number
  quantity: number
  image_url: string | null
  description?: string | null
}

export interface ApiMerchantOrder {
  id: number
  order_code: string
  user_id: number
  total_amount: number
  merchant_subtotal: number
  shipping_name: string
  shipping_phone: string
  shipping_address: string
  shipping_city: string
  payment_method: string
  status: string
  created_at: string
  items: ApiMerchantOrderItem[]
}

export interface ApiMerchantAnalytics {
  total_orders: number
  total_revenue: number
  processing_count: number
  on_the_way_count: number
  delivered_count: number
  total_products: number
}

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message)
    this.name = 'ApiError'
  }
}

async function request<T>(path: string, options: RequestInit = {}, token?: string): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        ...(options.body && !(options.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    })
  } catch {
    throw new ApiError('Cannot reach the server. Check your connection and try again.', 0)
  }
  if (!response.ok) {
    if (response.status === 401) {
      try {
        localStorage.removeItem('gather_access_token')
      } catch {}
      window.dispatchEvent(new Event('auth:unauthorized'))
      throw new ApiError('Session expired. Please sign in again.', 401)
    }
    const payload = await response.json().catch(() => ({})) as { detail?: string }
    throw new ApiError(payload.detail || `Request failed (${response.status})`, response.status)
  }
  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}

export const api = {
  health: () => request<{ status: string }>('/health'),
  signup: (first_name: string, last_name: string, username: string, email: string, password: string) => request<AuthResponse>('/api/auth/signup', { method: 'POST', body: JSON.stringify({ first_name, last_name, username, email, password }) }),
  login: (email: string, password: string) => request<AuthResponse>('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  requestResetOTP: (email: string) => request<{ status: string; message: string }>('/api/auth/forgot-password/request-otp', { method: 'POST', body: JSON.stringify({ email }) }),
  verifyResetOTP: (email: string, otp: string, new_password: string) => request<AuthResponse>('/api/auth/forgot-password/verify-otp', { method: 'POST', body: JSON.stringify({ email, otp, new_password }) }),
  me: (token: string) => request<AuthUser>('/api/auth/me', {}, token),
  updateProfile: (token: string, data: { nickname?: string | null; avatar_url?: string | null }) => request<AuthUser>('/api/auth/profile', { method: 'PATCH', body: JSON.stringify(data) }, token),
  heartbeat: (token: string) => request<{ status: string; last_seen_at: string }>('/api/auth/heartbeat', { method: 'POST' }, token),
  updateAvatar: (token: string, file: File) => {
    const formData = new FormData()
    formData.append('file', file)
    return request<AuthUser>('/api/auth/avatar', { method: 'POST', body: formData }, token)
  },
  removeAvatar: (token: string) => request<AuthUser>('/api/auth/avatar', { method: 'DELETE' }, token),
  groups: (token: string) => request<Group[]>('/api/groups', {}, token),
  createGroup: (token: string, name: string, join_policy: Group['join_policy'], group_type?: Group['group_type']) =>
    request<Group>('/api/groups', { method: 'POST', body: JSON.stringify({ name, join_policy, group_type: group_type || 'group' }) }, token),
  getOrCreateDirectChat: (token: string, peerId: number) =>
    request<Group>(`/api/groups/direct/${peerId}`, { method: 'POST' }, token),
  updateGroup: (token: string, groupId: number, data: { name?: string; join_policy?: Group['join_policy']; avatar_url?: string | null }) => request<Group>(`/api/groups/${groupId}`, { method: 'PATCH', body: JSON.stringify(data) }, token),
  uploadGroupAvatar: (token: string, groupId: number, file: File) => {
    const formData = new FormData()
    formData.append('file', file)
    return request<Group>(`/api/groups/${groupId}/avatar`, { method: 'POST', body: formData }, token)
  },
  removeGroupAvatar: (token: string, groupId: number) => request<Group>(`/api/groups/${groupId}/avatar`, { method: 'DELETE' }, token),
  joinGroup: (token: string, inviteCode: string) => request<{ status: string }>(`/api/groups/join/${encodeURIComponent(inviteCode)}`, { method: 'POST' }, token),
  messages: (token: string, groupId: number) => request<Message[]>(`/api/groups/${groupId}/messages?limit=100`, {}, token),
  deleteMessage: (token: string, groupId: number, messageId: number) =>
    request<{ status: string; message_id: number }>(`/api/groups/${groupId}/messages/${messageId}`, { method: 'DELETE' }, token),
  editMessage: (token: string, groupId: number, messageId: number, body: string) =>
    request<Message>(`/api/groups/${groupId}/messages/${messageId}`, {
      method: 'PATCH',
      body: JSON.stringify({ body }),
    }, token),
  sendText: (token: string, groupId: number, body: string, is_anonymous = false) => request<Message>(`/api/groups/${groupId}/messages`, { method: 'POST', body: JSON.stringify({ message_type: 'text', body, is_anonymous }) }, token),
  sendMessage: (
    token: string,
    groupId: number,
    data: {
      client_msg_id?: string
      message_type?: 'text' | 'image' | 'voice' | 'file' | 'location'
      body?: string | null
      image_url?: string | null
      is_anonymous?: boolean
      reply_to_id?: number | null
      is_e2ee?: boolean
      e2ee_ciphertext?: string | null
      e2ee_iv?: string | null
      e2ee_key_id?: string | null
      file_url?: string | null
      file_name?: string | null
      file_size?: number | null
      file_type?: string | null
      voice_duration?: number | null
      location_lat?: number | null
      location_lng?: number | null
      location_name?: string | null
    }
  ) => request<Message>(`/api/groups/${groupId}/messages`, { method: 'POST', body: JSON.stringify(data) }, token),
  reactMessage: (token: string, groupId: number, messageId: number, emoji: string) =>
    request<{ status: string; reactions: Record<string, number[]> }>(`/api/groups/${groupId}/messages/${messageId}/react`, {
      method: 'POST',
      body: JSON.stringify({ emoji }),
    }, token),
  pinMessage: (token: string, groupId: number, messageId: number, is_pinned: boolean) =>
    request<{ status: string; message_id: number; is_pinned: boolean }>(`/api/groups/${groupId}/messages/${messageId}/pin`, {
      method: 'POST',
      body: JSON.stringify({ is_pinned }),
    }, token),
  forwardMessage: (token: string, groupId: number, messageId: number, target_group_id: number) =>
    request<Message>(`/api/groups/${groupId}/messages/${messageId}/forward`, {
      method: 'POST',
      body: JSON.stringify({ target_group_id }),
    }, token),
  ackDelivery: (token: string, groupId: number, messageId: number, delivery_status: 'delivered' | 'read') =>
    request<{ status: string; message_id: number; delivery_status: string }>(`/api/groups/${groupId}/messages/${messageId}/ack`, {
      method: 'POST',
      body: JSON.stringify({ delivery_status }),
    }, token),
  uploadAttachment: (token: string, groupId: number, file: File) => {
    const formData = new FormData()
    formData.append('file', file)
    return request<{ file_url: string; file_name: string; file_size: number; file_type: string }>(
      `/api/groups/${groupId}/upload-attachment`,
      { method: 'POST', body: formData },
      token
    )
  },
  setDisappearingTimer: (token: string, groupId: number, timer_seconds: number) =>
    request<{ status: string; disappearing_timer: number }>(`/api/groups/${groupId}/disappearing`, {
      method: 'POST',
      body: JSON.stringify({ timer_seconds }),
    }, token),
  toggleArchiveChat: (token: string, groupId: number, archive: boolean) =>
    request<{ status: string; is_archived: boolean }>(`/api/groups/${groupId}/archive`, {
      method: 'POST',
      body: JSON.stringify({ archive }),
    }, token),
  toggleMuteChat: (token: string, groupId: number, mute: boolean) =>
    request<{ status: string; is_muted: boolean }>(`/api/groups/${groupId}/mute`, {
      method: 'POST',
      body: JSON.stringify({ mute }),
    }, token),
  registerE2EEKeys: (token: string, data: { device_id: string; identity_key: string; signed_pre_key?: string; one_time_pre_key?: string }) =>
    request<{ status: string; registered_at: string }>('/api/e2ee/keys', {
      method: 'POST',
      body: JSON.stringify(data),
    }, token),
  getUserE2EEKey: (token: string, userId: number) =>
    request<{ user_id: number; device_id: string; identity_key: string; signed_pre_key?: string }>(`/api/e2ee/keys/${userId}`, {}, token),
  getSafetyNumber: (token: string, peerUserId: number) =>
    request<{ user_id: number; peer_user_id: number; safety_number: string }>(`/api/e2ee/safety-number/${peerUserId}`, {}, token),
  createCall: (token: string, data: { call_type: 'audio' | 'video'; peer_user_id?: number; group_id?: number }) =>
    request<{ call_id: string; session_id: string; call_type: string; status: string }>('/api/e2ee/calls', {
      method: 'POST',
      body: JSON.stringify(data),
    }, token),
  sendCallSignal: (token: string, callId: string, signalData: any) =>
    request<{ status: string }>(`/api/e2ee/calls/${callId}/signal`, {
      method: 'POST',
      body: JSON.stringify({ signal_data: signalData }),
    }, token),
  getCallSession: (token: string, callId: string) =>
    request<any>(`/api/e2ee/calls/${callId}`, {}, token),
  endCall: (token: string, callId: string) =>
    request<{ status: string }>(`/api/e2ee/calls/${callId}/end`, {
      method: 'POST',
    }, token),
  uploadGroupImage: (token: string, groupId: number, file: File) => {
    const formData = new FormData()
    formData.append('file', file)
    return request<{ image_url: string }>(`/api/groups/${groupId}/upload-image`, { method: 'POST', body: formData }, token)
  },
  sendImage: (token: string, groupId: number, imageUrl: string, caption?: string, is_anonymous = false) =>
    request<Message>(
      `/api/groups/${groupId}/messages`,
      {
        method: 'POST',
        body: JSON.stringify({
          message_type: 'image',
          image_url: imageUrl,
          body: caption || null,
          is_anonymous,
        }),
      },
      token
    ),
  updateMemberRole: (token: string, groupId: number, userId: number, role: 'admin' | 'moderator' | 'contributor' | 'member') =>
    request<{ status: string; user_id: number; role: string }>(`/api/groups/${groupId}/members/${userId}/role`, { method: 'PATCH', body: JSON.stringify({ role }) }, token),
  getCommunities: (token: string) =>
    request<CommunitySummary[]>('/api/communities', {}, token),
  createCommunity: (
    token: string,
    name: string,
    slug: string,
    description?: string,
    privacy_type: 'public' | 'private' = 'public',
    join_rule: 'open' | 'approval' = 'open',
    category?: string,
    avatar_url?: string,
    banner_url?: string
  ) =>
    request<CommunitySummary>('/api/communities', {
      method: 'POST',
      body: JSON.stringify({
        name,
        slug,
        description: description || null,
        privacy_type,
        join_rule,
        category: category || 'General',
        avatar_url: avatar_url || null,
        banner_url: banner_url || null,
      }),
    }, token),
  getJoinRequests: (token: string, slug: string) =>
    request<JoinRequestItem[]>(`/api/feed/communities/${encodeURIComponent(slug)}/requests`, {}, token),
  approveJoinRequest: (token: string, slug: string, userId: number) =>
    request<{ status: string; user_id: string }>(`/api/feed/communities/${encodeURIComponent(slug)}/requests/${userId}/approve`, {
      method: 'POST',
    }, token),
  rejectJoinRequest: (token: string, slug: string, userId: number) =>
    request<{ status: string; user_id: string }>(`/api/feed/communities/${encodeURIComponent(slug)}/requests/${userId}/reject`, {
      method: 'POST',
    }, token),
  uploadPageAvatar: (token: string, slug: string, file: File) => {
    const formData = new FormData()
    formData.append('file', file)
    return request<CommunitySummary>(`/api/feed/communities/${encodeURIComponent(slug)}/avatar`, { method: 'POST', body: formData }, token)
  },
  uploadPageBanner: (token: string, slug: string, file: File) => {
    const formData = new FormData()
    formData.append('file', file)
    return request<CommunitySummary>(`/api/feed/communities/${encodeURIComponent(slug)}/banner`, { method: 'POST', body: formData }, token)
  },
  incrementPostView: (token: string, postId: number) =>
    request<{ views_count: number }>(`/api/feed/posts/${postId}/view`, { method: 'POST' }, token),
  joinCommunity: (token: string, slug: string) =>
    request<{ status: string; slug: string }>(`/api/communities/${slug}/join`, { method: 'POST' }, token),
  leaveCommunity: (token: string, slug: string) =>
    request<{ status: string; slug: string }>(`/api/communities/${slug}/leave`, { method: 'POST' }, token),
  deleteCommunity: (token: string, slug: string) =>
    request<{ status: string; slug: string; deleted_posts: number }>(`/api/communities/${encodeURIComponent(slug)}`, { method: 'DELETE' }, token),
  getUserProfile: (token: string, username: string) =>
    request<UserProfile>(`/api/auth/users/${encodeURIComponent(username)}/profile`, {}, token),
  getUserRecommendations: (token: string, limit: number = 6) =>
    request<AuthUser[]>(`/api/auth/recommendations?limit=${limit}`, {}, token),
  getUserPosts: (token: string, username: string) =>
    request<PostItem[]>(`/api/feed/users/${encodeURIComponent(username)}/posts`, {}, token),
  getNewsFeed: (token: string, params?: { feed_type?: string; community_slug?: string; author_username?: string; sort?: string; limit?: number; offset?: number; source?: string }) => {
    const q = new URLSearchParams()
    if (params?.feed_type) q.set('feed_type', params.feed_type)
    if (params?.community_slug) q.set('community_slug', params.community_slug)
    if (params?.author_username) q.set('author_username', params.author_username)
    if (params?.source) q.set('source', params.source)
    if (params?.sort) q.set('sort', params.sort)
    if (params?.limit) q.set('limit', String(params.limit))
    if (params?.offset) q.set('offset', String(params.offset))
    const qs = q.toString()
    return request<PostItem[]>(qs ? `/api/feed?${qs}` : '/api/feed', {}, token)
  },
  createPost: (token: string, data: { community_slug?: string; community_id?: number; title: string; content?: string; image_url?: string; video_url?: string; source?: string }) =>
    request<PostItem>('/api/feed/posts', {
      method: 'POST',
      body: JSON.stringify(data),
    }, token),
  uploadPostImage: (token: string, file: File) => {
    const formData = new FormData()
    formData.append('file', file)
    return request<{ image_url: string; video_url?: string; media_type?: string }>('/api/feed/upload-media', { method: 'POST', body: formData }, token)
  },
  uploadPostMedia: (token: string, file: File) => {
    const formData = new FormData()
    formData.append('file', file)
    return request<{ image_url: string; video_url?: string; media_type: string }>('/api/feed/upload-media', { method: 'POST', body: formData }, token)
  },
  deletePost: (token: string, postId: number) =>
    request<{ status: string; post_id: number }>(`/api/feed/posts/${postId}`, { method: 'DELETE' }, token),
  editPost: (token: string, postId: number, data: { title?: string; content?: string }) =>
    request<PostItem>(`/api/feed/posts/${postId}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }, token),
  togglePostReact: (token: string, postId: number) =>
    request<{ status: string; post_id: number; has_upvoted: boolean; upvote_count: number }>(`/api/feed/posts/${postId}/react`, { method: 'POST' }, token),
  getPostComments: (token: string, postId: number, page?: { limit?: number; offset?: number }) => {
    const q = new URLSearchParams()
    if (page?.limit) q.set('limit', String(page.limit))
    if (page?.offset) q.set('offset', String(page.offset))
    const qs = q.toString()
    return request<CommentItem[]>(`/api/feed/posts/${postId}/comments${qs ? `?${qs}` : ''}`, {}, token)
  },
  createComment: (token: string, postId: number, content: string) =>
    request<CommentItem>(`/api/feed/posts/${postId}/comments`, { method: 'POST', body: JSON.stringify({ content }) }, token),
  deleteComment: (token: string, commentId: number) =>
    request<{ status: string; comment_id: number }>(`/api/feed/comments/${commentId}`, { method: 'DELETE' }, token),
  members: (token: string, groupId: number) => request<Member[]>(`/api/groups/${groupId}/members`, {}, token),
  approveMember: (token: string, groupId: number, userId: number) => request<{ status: string }>(`/api/groups/${groupId}/members/${userId}/approve`, { method: 'POST' }, token),
  updateNickname: (token: string, groupId: number, targetUserId: number, nickname: string | null) => request<{ status: string; user_id: number; nickname: string | null }>(`/api/groups/${groupId}/members/${targetUserId}/nickname`, { method: 'PATCH', body: JSON.stringify({ nickname }) }, token),
  leaveGroup: (token: string, groupId: number) => request<{ status: string }>(`/api/groups/${groupId}/leave`, { method: 'DELETE' }, token),
  removeMember: (token: string, groupId: number, userId: number) => request<{ status: string }>(`/api/groups/${groupId}/members/${userId}`, { method: 'DELETE' }, token),
  notifications: (token: string) => request<NotificationFeed>('/api/notifications?limit=50', {}, token),
  markNotificationRead: (token: string, notificationId: number) => request<{ status: string }>(`/api/notifications/${notificationId}/read`, { method: 'PATCH' }, token),
  markAllNotificationsRead: (token: string) => request<{ status: string }>('/api/notifications/read-all', { method: 'PATCH' }, token),
  markGroupMessagesRead: (token: string, groupId: number) => request<{ status: string }>(`/api/notifications/groups/${groupId}/read`, { method: 'PATCH' }, token),
  respondToJoinRequest: (token: string, notificationId: number, action: 'accept' | 'decline') => request<{ status: string }>(`/api/notifications/${notificationId}/respond`, { method: 'POST', body: JSON.stringify({ action }) }, token),

  // Settings & Sessions APIs
  getUserSettings: (token: string) => request<UserSettings>('/api/user/settings', {}, token),
  updateUserSettings: (token: string, data: Partial<UserSettings>) => request<UserSettings>('/api/user/settings', { method: 'PATCH', body: JSON.stringify(data) }, token),
  getUserSessions: (token: string) => request<UserSession[]>('/api/user/sessions', {}, token),
  terminateUserSession: (token: string, sessionId: string) => request<void>(`/api/user/sessions/${sessionId}`, { method: 'DELETE' }, token),
  logoutOtherSessions: (token: string) => request<{ message: string }>('/api/user/sessions/logout-others', { method: 'POST' }, token),
  getUserActivityLog: (token: string) => request<{ activities: ActivityItem[] }>('/api/user/activity-log', {}, token),

  // Post Actions & Life Cycle
  archivePost: (token: string, postId: number) => request<PostItem>(`/api/feed/posts/${postId}/archive`, { method: 'POST' }, token),
  unarchivePost: (token: string, postId: number) => request<PostItem>(`/api/feed/posts/${postId}/unarchive`, { method: 'POST' }, token),
  trashPost: (token: string, postId: number) => request<PostItem>(`/api/feed/posts/${postId}/trash`, { method: 'POST' }, token),
  restorePost: (token: string, postId: number) => request<PostItem>(`/api/feed/posts/${postId}/restore`, { method: 'POST' }, token),
  getUserTrash: (token: string) => request<PostItem[]>('/api/feed/trash', {}, token),
  getUserArchive: (token: string) => request<PostItem[]>('/api/feed/archive', {}, token),
  savePost: (token: string, postId: number, collection?: string) =>
    request<{ status: string; collection: string }>(`/api/feed/posts/${postId}/save${collection ? `?collection=${encodeURIComponent(collection)}` : ''}`, { method: 'POST' }, token),
  unsavePost: (token: string, postId: number) => request<{ status: string }>(`/api/feed/posts/${postId}/save`, { method: 'DELETE' }, token),
  getSavedPosts: (token: string, collection?: string) =>
    request<PostItem[]>(`/api/feed/saved${collection ? `?collection=${encodeURIComponent(collection)}` : ''}`, {}, token),
  hidePost: (token: string, postId: number) => request<{ status: string }>(`/api/feed/posts/${postId}/hide`, { method: 'POST' }, token),
  snoozeAuthor: (token: string, postId: number, days = 30) =>
    request<{ status: string; days: number }>(`/api/feed/posts/${postId}/snooze?days=${days}`, { method: 'POST' }, token),
  reportPost: (token: string, postId: number, reason: string) =>
    request<{ status: string; message: string }>(`/api/feed/posts/${postId}/report?reason=${encodeURIComponent(reason)}`, { method: 'POST' }, token),
  togglePostNotifications: (token: string, postId: number) =>
    request<{ status: string; is_notifications_on: boolean }>(`/api/feed/posts/${postId}/notifications`, { method: 'POST' }, token),

  // Shop APIs
  getMyShop: (token: string) => request<ApiShop | null>('/api/shop/me', {}, token),
  createShop: (token: string, data: { name: string; tagline?: string; category: string; description?: string; email?: string; phone?: string; address?: string; city?: string; logo_url?: string; banner_gradient?: string; cover_url?: string; return_policy?: string }) =>
    request<ApiShop>('/api/shop', { method: 'POST', body: JSON.stringify(data) }, token),
  updateMyShop: (token: string, data: Partial<ApiShop>) =>
    request<ApiShop>('/api/shop/me', { method: 'PATCH', body: JSON.stringify(data) }, token),
  uploadShopImage: async (token: string, file: File): Promise<{ image_url: string }> => {
    const formData = new FormData()
    formData.append('file', file)
    return request<{ image_url: string }>('/api/shop/upload', {
      method: 'POST',
      body: formData,
    }, token)
  },
  getPublicShop: (shopIdOrSlug: string) =>
    request<ApiShop>(`/api/shop/public/${shopIdOrSlug}`),
  getProducts: (params?: { category?: string; query?: string; shop_id?: number; sort_by?: string; limit?: number; offset?: number }) => {
    const q = new URLSearchParams()
    if (params?.category) q.set('category', params.category)
    if (params?.query) q.set('query', params.query)
    if (params?.shop_id) q.set('shop_id', String(params.shop_id))
    if (params?.sort_by) q.set('sort_by', params.sort_by)
    if (params?.limit) q.set('limit', String(params.limit))
    if (params?.offset) q.set('offset', String(params.offset))
    const qs = q.toString()
    return request<ApiProduct[]>(qs ? `/api/shop/products?${qs}` : '/api/shop/products')
  },
  createProduct: (token: string, data: { name: string; category: string; price: number; original_price?: number; badge?: string; description?: string; image_url: string; in_stock?: boolean }) =>
    request<ApiProduct>('/api/shop/products', { method: 'POST', body: JSON.stringify(data) }, token),
  updateProduct: (token: string, productId: number, data: Partial<{ name: string; category: string; price: number; original_price?: number; badge?: string; description?: string; image_url: string; in_stock?: boolean }>) =>
    request<ApiProduct>(`/api/shop/products/${productId}`, { method: 'PATCH', body: JSON.stringify(data) }, token),
  deleteProduct: (token: string, productId: number) =>
    request<{ status: string; deleted_product_id: number }>(`/api/shop/products/${productId}`, { method: 'DELETE' }, token),
  createOrder: (token: string, data: { shipping_name: string; shipping_phone: string; shipping_address: string; shipping_city: string; payment_method: string; items: { product_id?: number; product_name: string; price: number; quantity: number; image_url?: string | null }[] }) =>
    request<ApiOrder>('/api/shop/orders', { method: 'POST', body: JSON.stringify(data) }, token),
  getMyOrders: (token: string, page?: { limit?: number; offset?: number }) => {
    const q = new URLSearchParams()
    if (page?.limit) q.set('limit', String(page.limit))
    if (page?.offset) q.set('offset', String(page.offset))
    const qs = q.toString()
    return request<ApiOrder[]>(`/api/shop/orders/me${qs ? `?${qs}` : ''}`, {}, token)
  },
  getMerchantOrders: (token: string) =>
    request<ApiMerchantOrder[]>('/api/shop/merchant/orders', {}, token),
  updateMerchantOrderStatus: (token: string, orderId: number, status: string) =>
    request<ApiMerchantOrder>(`/api/shop/merchant/orders/${orderId}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }, token),
  getMerchantAnalytics: (token: string) =>
    request<ApiMerchantAnalytics>('/api/shop/merchant/analytics', {}, token),

  // Friends & Friend Requests APIs
  sendFriendRequest: (token: string, targetUserId: number) =>
    request<FriendStatusResponse>(`/api/friends/request/${targetUserId}`, { method: 'POST' }, token),
  acceptFriendRequest: (token: string, targetUserId: number) =>
    request<FriendStatusResponse>(`/api/friends/accept/${targetUserId}`, { method: 'POST' }, token),
  declineFriendRequest: (token: string, targetUserId: number) =>
    request<FriendStatusResponse>(`/api/friends/decline/${targetUserId}`, { method: 'POST' }, token),
  cancelFriendRequest: (token: string, targetUserId: number) =>
    request<FriendStatusResponse>(`/api/friends/cancel/${targetUserId}`, { method: 'DELETE' }, token),
  getFriendRequests: (token: string) =>
    request<FriendRequestItem[]>('/api/friends/requests', {}, token),
  getFriendsList: (token: string) =>
    request<AuthUser[]>('/api/friends', {}, token),
  getFriendStatus: (token: string, targetUserId: number) =>
    request<FriendStatusResponse>(`/api/friends/status/${targetUserId}`, {}, token),
  unfriendUser: (token: string, targetUserId: number) =>
    request<FriendStatusResponse>(`/api/friends/unfriend/${targetUserId}`, { method: 'POST' }, token),
  blockUser: (token: string, targetUserId: number) =>
    request<FriendStatusResponse>(`/api/friends/block/${targetUserId}`, { method: 'POST' }, token),
  unblockUser: (token: string, targetUserId: number) =>
    request<FriendStatusResponse>(`/api/friends/unblock/${targetUserId}`, { method: 'POST' }, token),
  getUserFriends: (token: string, identifier: string | number) =>
    request<AuthUser[]>(`/api/friends/user/${identifier}`, {}, token),
  searchUsers: (token: string, query: string, limit: number = 20) =>
    request<UserSearchResult[]>(`/api/friends/search-users?q=${encodeURIComponent(query)}&limit=${limit}`, {}, token),

  // Watch Engine APIs
  checkChannelHandle: (token: string, slug: string) =>
    request<{ available: boolean; slug: string }>(`/api/watch/channels/check-handle?slug=${encodeURIComponent(slug)}`, {}, token),
  getWatchSubscriptions: (token: string) =>
    request<Array<{ community_id: number; slug: string; notification_level: 'all' | 'personalized' | 'none' }>>('/api/watch/subscriptions', {}, token),
  toggleWatchSubscription: (token: string, slug: string) =>
    request<{ subscribed: boolean; slug: string; notification_level: 'all' | 'personalized' | 'none' | null }>(
      `/api/watch/subscriptions/${encodeURIComponent(slug)}`,
      { method: 'POST' },
      token
    ),
  updateWatchSubscriptionBell: (token: string, slug: string, notification_level: 'all' | 'personalized' | 'none') =>
    request<{ community_id: number; slug: string; notification_level: 'all' | 'personalized' | 'none' }>(
      `/api/watch/subscriptions/${encodeURIComponent(slug)}`,
      { method: 'PATCH', body: JSON.stringify({ notification_level }) },
      token
    ),
  getWatchHistory: (token: string) =>
    request<Array<{ post_id: number; progress: number; last_position_seconds: number; watched_at: string }>>('/api/watch/history', {}, token),
  recordWatchHistory: (token: string, postId: number, progress: number, last_position_seconds: number) =>
    request<{ post_id: number; progress: number; last_position_seconds: number; watched_at: string }>(
      `/api/watch/history/${postId}`,
      { method: 'POST', body: JSON.stringify({ progress, last_position_seconds }) },
      token
    ),
  clearWatchHistory: (token: string) =>
    request<{ status: string }>('/api/watch/history', { method: 'DELETE' }, token),
  getWatchLater: (token: string) =>
    request<number[]>('/api/watch/later', {}, token),
  toggleWatchLater: (token: string, postId: number) =>
    request<{ saved: boolean; post_id: number }>(`/api/watch/later/${postId}`, { method: 'POST' }, token),
  getWatchPlaylists: (token: string) =>
    request<Array<{ id: number; name: string; post_ids: number[]; created_at: string }>>('/api/watch/playlists', {}, token),
  createWatchPlaylist: (token: string, name: string) =>
    request<{ id: number; name: string; post_ids: number[]; created_at: string }>(
      '/api/watch/playlists',
      { method: 'POST', body: JSON.stringify({ name }) },
      token
    ),
  deleteWatchPlaylist: (token: string, playlistId: number) =>
    request<{ status: string; playlist_id: number }>(`/api/watch/playlists/${playlistId}`, { method: 'DELETE' }, token),
  toggleWatchPlaylistItem: (token: string, playlistId: number, postId: number) =>
    request<{ in_playlist: boolean; playlist_id: number; post_id: number }>(
      `/api/watch/playlists/${playlistId}/items/${postId}`,
      { method: 'POST' },
      token
    ),
  updateWatchChannel: (
    token: string,
    slug: string,
    data: { name?: string; description?: string; category?: string; privacy_type?: 'public' | 'private' }
  ) =>
    request<CommunitySummary>(
      `/api/watch/channels/${encodeURIComponent(slug)}`,
      { method: 'PATCH', body: JSON.stringify(data) },
      token
    ),
  getWatchAnalytics: (token: string) =>
    request<{
      channels_count: number
      total_videos: number
      total_views: number
      total_likes: number
      total_comments: number
      total_subscribers: number
      total_super_thanks: number
      top_videos: Array<{
        post_id: number
        title: string
        channel_slug: string
        channel_name: string
        views_count: number
        likes_count: number
        comments_count: number
      }>
    }>('/api/watch/analytics', {}, token),
  createSuperThanks: (token: string, postId: number, amount: number, message?: string) =>
    request<{
      id: number
      post_id: number
      sender_username: string
      sender_name: string
      amount: number
      message: string | null
      created_at: string
    }>(`/api/watch/posts/${postId}/super-thanks`, { method: 'POST', body: JSON.stringify({ amount, message }) }, token),

  // Shop Courier API & Real-Time Tracking
  listMerchantCouriers: (token: string) =>
    request<Array<{
      id: number
      shop_id: number
      provider_name: string
      integration_type: 'api' | 'webhook' | 'both'
      api_base_url: string | null
      api_key_masked: string | null
      has_api_secret: boolean
      webhook_token: string
      inbound_webhook_url: string
      outbound_webhook_url: string | null
      is_active: boolean
      last_synced_at: string | null
      created_at: string
    }>>('/api/shop/merchant/couriers', {}, token),
  createMerchantCourier: (
    token: string,
    data: {
      provider_name: string
      integration_type: 'api' | 'webhook' | 'both'
      api_base_url?: string
      api_key?: string
      api_secret?: string
      outbound_webhook_url?: string
      is_active?: boolean
    }
  ) =>
    request<{
      id: number
      shop_id: number
      provider_name: string
      integration_type: 'api' | 'webhook' | 'both'
      api_base_url: string | null
      api_key_masked: string | null
      has_api_secret: boolean
      webhook_token: string
      inbound_webhook_url: string
      outbound_webhook_url: string | null
      is_active: boolean
      last_synced_at: string | null
      created_at: string
    }>('/api/shop/merchant/couriers', { method: 'POST', body: JSON.stringify(data) }, token),
  updateMerchantCourier: (
    token: string,
    integrationId: number,
    data: { is_active?: boolean; api_base_url?: string; api_key?: string; api_secret?: string; outbound_webhook_url?: string }
  ) =>
    request<{
      id: number
      shop_id: number
      provider_name: string
      integration_type: 'api' | 'webhook' | 'both'
      api_base_url: string | null
      api_key_masked: string | null
      has_api_secret: boolean
      webhook_token: string
      inbound_webhook_url: string
      outbound_webhook_url: string | null
      is_active: boolean
      last_synced_at: string | null
      created_at: string
    }>(`/api/shop/merchant/couriers/${integrationId}`, { method: 'PATCH', body: JSON.stringify(data) }, token),
  deleteMerchantCourier: (token: string, integrationId: number) =>
    request<{ status: string; id: number }>(`/api/shop/merchant/couriers/${integrationId}`, { method: 'DELETE' }, token),
  testMerchantCourier: (token: string, integrationId: number) =>
    request<{
      id: number
      shop_id: number
      provider_name: string
      integration_type: 'api' | 'webhook' | 'both'
      api_base_url: string | null
      api_key_masked: string | null
      has_api_secret: boolean
      webhook_token: string
      inbound_webhook_url: string
      outbound_webhook_url: string | null
      is_active: boolean
      last_synced_at: string | null
      created_at: string
    }>(`/api/shop/merchant/couriers/${integrationId}/test`, { method: 'POST' }, token),
  pushMerchantOrderTracking: (
    token: string,
    orderId: number,
    data: { courier_name: string; tracking_id: string; status: string; location?: string; description?: string }
  ) =>
    request<{
      order_code: string
      courier_name: string
      tracking_id: string
      status: string
      destination_city: string
      checkpoints: Array<{ title: string; desc: string; time: string; done: boolean }>
    }>(`/api/shop/merchant/orders/${orderId}/tracking`, { method: 'POST', body: JSON.stringify(data) }, token),
  getOrderTracking: (token: string, orderCode: string) =>
    request<{
      order_code: string
      courier_name: string
      tracking_id: string
      status: string
      destination_city: string
      checkpoints: Array<{ title: string; desc: string; time: string; done: boolean }>
    }>(`/api/shop/orders/${encodeURIComponent(orderCode)}/tracking`, {}, token),
}
