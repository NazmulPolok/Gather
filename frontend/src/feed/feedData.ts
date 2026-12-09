// Post reactions
export type ReactionType = 'like' | 'love' | 'care' | 'haha' | 'wow' | 'sad' | 'angry'

export interface ReactionDef {
  key: ReactionType
  label: string
  color: string
}

export const REACTIONS: ReactionDef[] = [
  { key: 'like', label: 'Like', color: '#1877F2' },
  { key: 'love', label: 'Love', color: '#E41E3F' },
  { key: 'care', label: 'Care', color: '#E9A21B' },
  { key: 'haha', label: 'Haha', color: '#E9A21B' },
  { key: 'wow', label: 'Wow', color: '#E9A21B' },
  { key: 'sad', label: 'Sad', color: '#E9A21B' },
  { key: 'angry', label: 'Angry', color: '#E96630' },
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

// Feelings & activities shown in the composer
export const FEELINGS_LIST = [
  { label: 'Happy' },
  { label: 'Excited' },
  { label: 'Tired' },
  { label: 'Blessed' },
  { label: 'Hungry' },
  { label: 'Inspired' },
  { label: 'Cool' },
  { label: 'Celebrating' },
]

export const ACTIVITIES_LIST = [
  { label: 'Listening to music' },
  { label: 'Traveling' },
  { label: 'Studying' },
  { label: 'Gaming' },
  { label: 'Having coffee' },
  { label: 'Working out' },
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
