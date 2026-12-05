// 7 Emotional Reactions Definition
export type ReactionType = 'like' | 'love' | 'care' | 'haha' | 'wow' | 'sad' | 'angry'

export interface ReactionDef {
  key: ReactionType
  label: string
  emoji: string
  color: string
}

export const REACTIONS: ReactionDef[] = [
  { key: 'like', label: 'Like', emoji: '👍', color: '#1877F2' },
  { key: 'love', label: 'Love', emoji: '❤️', color: '#E41E3F' },
  { key: 'care', label: 'Care', emoji: '🥰', color: '#F7B125' },
  { key: 'haha', label: 'Haha', emoji: '😆', color: '#F7B125' },
  { key: 'wow', label: 'Wow', emoji: '😮', color: '#F7B125' },
  { key: 'sad', label: 'Sad', emoji: '😢', color: '#F7B125' },
  { key: 'angry', label: 'Angry', emoji: '😡', color: '#E96630' },
]

// Composer Canvas Gradient Presets
export const FEED_PAGE_SIZE = 20

export const CANVAS_GRADIENTS = [
  { id: 'none', label: 'Normal', bg: 'transparent', text: 'inherit' },
  { id: 'sunset', label: 'Sunset', bg: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)', text: '#ffffff' },
  { id: 'ocean', label: 'Ocean', bg: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)', text: '#ffffff' },
  { id: 'cosmic', label: 'Cosmic', bg: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', text: '#ffffff' },
  { id: 'emerald', label: 'Emerald', bg: 'linear-gradient(135deg, #0ba360 0%, #3cba92 100%)', text: '#ffffff' },
  { id: 'midnight', label: 'Midnight', bg: 'linear-gradient(135deg, #1f2937 0%, #111827 100%)', text: '#f9fafb' },
  { id: 'candy', label: 'Candy', bg: 'linear-gradient(135deg, #fa709a 0%, #fee140 100%)', text: '#ffffff' },
]

// Feelings & Activities List
export const FEELINGS_LIST = [
  { emoji: '😊', label: 'Happy' },
  { emoji: '🚀', label: 'Excited' },
  { emoji: '😴', label: 'Tired' },
  { emoji: '😇', label: 'Blessed' },
  { emoji: '🍕', label: 'Hungry' },
  { emoji: '💡', label: 'Inspired' },
  { emoji: '😎', label: 'Cool' },
  { emoji: '🥳', label: 'Celebrating' },
]

export const ACTIVITIES_LIST = [
  { emoji: '🎧', label: 'Listening to music' },
  { emoji: '✈️', label: 'Traveling' },
  { emoji: '📚', label: 'Studying' },
  { emoji: '🎮', label: 'Gaming' },
  { emoji: '☕', label: 'Having coffee' },
  { emoji: '🏃', label: 'Working out' },
]

// Story Item Interface
export interface StoryItem {
  id: string
  authorName: string
  authorAvatar?: string | null
  background: string
  content: string
  timeAgo: string
  hasUnread: boolean
  isMine?: boolean
  pollQuestion?: string
  pollOptions?: [string, string]
}

// Event Item Interface
export interface CommunityEventItem {
  id: string
  title: string
  date: string
  location: string
  attendeesCount: number
  rsvpStatus: 'going' | 'interested' | 'none'
  bannerUrl?: string
}

// Friend Recommendation Interface
export interface FriendRecommendation {
  id: string
  username: string
  name: string
  avatarUrl?: string
  mutualCount: number
  mutualSample?: string
  isAdded: boolean
}
