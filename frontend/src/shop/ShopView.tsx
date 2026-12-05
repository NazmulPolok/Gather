import { useState, useEffect, useMemo, useRef } from 'react'
import {
  api,
  getMediaUrl,
  type AuthUser,
  type ApiShop,
  type ApiProduct,
  type ApiOrder,
  type ApiMerchantOrder,
} from '../api/client'
import { InvoiceModal } from './InvoiceModal'
import { CourierTrackingModal } from './CourierTrackingModal'
import { StoreBuilderModal, type StoreThemeConfig } from './StoreBuilderModal'
import { MarketingModal, type CouponItem } from './MarketingModal'
import { StaffManagementModal, type StaffMember } from './StaffManagementModal'
import { AppStoreModal, type MerchantApp } from './AppStoreModal'
import { DeveloperModal } from './DeveloperModal'
import { FinanceModal } from './FinanceModal'
import { B2CLoyaltyModal } from './B2CLoyaltyModal'
import { SubscriptionModal } from './SubscriptionModal'

// --- Professional SVG Icons (Clean Vector Outlines) ---
function IconCamera({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
      <circle cx="12" cy="13" r="3" />
    </svg>
  )
}
function IconPalette({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <circle cx="13.5" cy="6.5" r=".5" fill="currentColor" />
      <circle cx="17.5" cy="10.5" r=".5" fill="currentColor" />
      <circle cx="8.5" cy="7.5" r=".5" fill="currentColor" />
      <circle cx="6.5" cy="12.5" r=".5" fill="currentColor" />
      <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.563-2.512 5.563-5.563C22 6.5 17.5 2 12 2Z" />
    </svg>
  )
}

function IconUsers({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  )
}

function IconMegaphone({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="m3 11 18-5v12L3 13v-2Z" />
      <path d="M11.6 16.8a3 3 0 1 1-5.8-1.6" />
    </svg>
  )
}

function IconRocket({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z" />
      <path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z" />
      <path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0" />
      <path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5" />
    </svg>
  )
}

function IconTag({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M12 2H2v10l9.29 9.29c.94.94 2.48.94 3.42 0l6.58-6.58c.94-.94.94-2.48 0-3.42L12 2Z" />
      <circle cx="7" cy="7" r=".5" fill="currentColor" />
    </svg>
  )
}

function IconSearch({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <circle cx="11" cy="11" r="7" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  )
}

function IconStore({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
      <path d="M3 6h18" />
      <path d="M16 10a4 4 0 0 1-8 0" />
    </svg>
  )
}

function IconCart({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <circle cx="9" cy="21" r="1" />
      <circle cx="20" cy="21" r="1" />
      <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
    </svg>
  )
}

function IconPackage({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="m16.5 9.4-9-5.16a1.78 1.78 0 0 0-2.5 1.55v12.4a1.78 1.78 0 0 0 .89 1.55l9 5.16a1.78 1.78 0 0 0 2.5-1.55V10.95a1.78 1.78 0 0 0-.89-1.55Z" />
      <polyline points="3.29 7 12 12 20.71 7" />
      <line x1="12" y1="22" x2="12" y2="12" />
    </svg>
  )
}

function IconGrid({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <rect width="7" height="7" x="3" y="3" rx="1.5" />
      <rect width="7" height="7" x="14" y="3" rx="1.5" />
      <rect width="7" height="7" x="14" y="14" rx="1.5" />
      <rect width="7" height="7" x="3" y="14" rx="1.5" />
    </svg>
  )
}

function IconHeadphones({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M3 18v-6a9 9 0 0 1 18 0v6" />
      <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" />
    </svg>
  )
}

function IconGamepad({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <line x1="6" y1="12" x2="10" y2="12" />
      <line x1="8" y1="10" x2="8" y2="14" />
      <circle cx="15" cy="13" r="1" fill="currentColor" />
      <circle cx="18" cy="11" r="1" fill="currentColor" />
      <rect width="20" height="12" x="2" y="6" rx="6" />
    </svg>
  )
}

function IconShirt({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.5a2 2 0 0 0 2 1.67h.14L6 10v11a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V10l.96.86h.18a2 2 0 0 0 2-1.67l.58-3.5a2 2 0 0 0-1.34-2.23z" />
    </svg>
  )
}

function IconBolt({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
    </svg>
  )
}

function IconStar({ size = 13, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="#F59E0B" stroke="#F59E0B" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
    </svg>
  )
}

function IconTrash({ size = 15, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M3 6h18" />
      <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
      <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
      <line x1="10" y1="11" x2="10" y2="17" />
      <line x1="14" y1="11" x2="14" y2="17" />
    </svg>
  )
}

function IconClose({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  )
}

function IconRefresh({ size = 15, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M21 2v6h-6" />
      <path d="M3 12a9 9 0 0 1 15-6.7L21 8" />
      <path d="M3 22v-6h6" />
      <path d="M21 12a9 9 0 0 1-15 6.7L3 16" />
    </svg>
  )
}

function IconPin({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  )
}

function IconCard({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <rect width="20" height="14" x="2" y="5" rx="2" />
      <line x1="2" y1="10" x2="22" y2="10" />
    </svg>
  )
}

function IconCash({ size = 20, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <rect width="20" height="12" x="2" y="6" rx="2" />
      <circle cx="12" cy="12" r="2.5" />
      <path d="M6 12h.01M18 12h.01" />
    </svg>
  )
}

function IconMobile({ size = 20, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <rect width="14" height="20" x="5" y="2" rx="2" />
      <line x1="12" y1="18" x2="12.01" y2="18" strokeWidth="3" />
    </svg>
  )
}

function IconCheckSuccess({ size = 32, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <circle cx="12" cy="12" r="10" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  )
}

function IconPlus({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  )
}

function IconEdit({ size = 15, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
    </svg>
  )
}

function IconShieldCheck({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  )
}

function IconTruck({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" />
      <path d="M15 18H9" />
      <path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62l-3.48-4.35A1 1 0 0 0 17.52 8H14v10Z" />
      <circle cx="17" cy="18.5" r="2.5" />
      <circle cx="7" cy="18.5" r="2.5" />
    </svg>
  )
}

function IconDollar({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <line x1="12" y1="2" x2="12" y2="22" />
      <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
    </svg>
  )
}

function IconClock({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  )
}

function IconTrendingUp({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
      <polyline points="17 6 23 6 23 12" />
    </svg>
  )
}

export interface Product {
  id: string
  name: string
  category: 'Electronics' | 'Gaming' | 'Apparel' | 'Gadgets' | string
  price: number
  originalPrice?: number
  rating: number
  reviewsCount: number
  badge?: string
  description: string
  image: string
  inStock: boolean
  shopId?: string | number
  shopName?: string
}

const PRODUCT_PAGE_SIZE = 24

export interface CartItem {
  product: Product
  quantity: number
}

export interface Order {
  id: string
  date: string
  items: CartItem[]
  total: number
  shippingAddress: {
    fullName: string
    phone: string
    address: string
    city: string
  }
  paymentMethod: string
  status: 'Processing' | 'Shipped' | 'Delivered' | string
}

export interface UserShop {
  id: string
  ownerId: number | string
  ownerUsername: string
  name: string
  tagline: string
  category: 'Electronics' | 'Gaming' | 'Apparel' | 'Gadgets' | 'All Categories' | string
  description: string
  email: string
  phone: string
  address: string
  city: string
  logoUrl?: string
  bannerGradient?: string
  coverUrl?: string
  returnPolicy: string
  rating: number
  reviewsCount: number
  createdAt: string
  status: 'active' | 'verified' | string
  productsCount: number
}

export interface MerchantOrderItem {
  id: number
  productId: number | null
  productName: string
  price: number
  quantity: number
  imageUrl: string | null
  description?: string | null
}

export interface MerchantOrder {
  id: number
  orderCode: string
  userId: number
  totalAmount: number
  merchantSubtotal: number
  shippingName: string
  shippingPhone: string
  shippingAddress: string
  shippingCity: string
  paymentMethod: string
  status: string
  createdAt: string
  items: MerchantOrderItem[]
}

export interface MerchantAnalytics {
  totalOrders: number
  totalRevenue: number
  processingCount: number
  onTheWayCount: number
  deliveredCount: number
  totalProducts: number
}

// Preset logo options for quick store setup
const LOGO_PRESETS = [
  { label: 'Cyber Tech', url: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=150' },
  { label: 'Pro Gamer', url: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=150' },
  { label: 'Minimalist', url: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?w=150' },
  { label: 'Gadget Lab', url: 'https://images.unsplash.com/photo-1519389950473-47ba0277781c?w=150' },
]

// Preset banner gradients
const BANNER_PRESETS = [
  { id: 'blue', label: 'Deep Blue', css: 'linear-gradient(135deg, #1e3a8a, #0284c7)' },
  { id: 'dark', label: 'Obsidian Slate', css: 'linear-gradient(135deg, #0f172a, #334155)' },
  { id: 'violet', label: 'Cyber Violet', css: 'linear-gradient(135deg, #312e81, #7c3aed)' },
  { id: 'emerald', label: 'Emerald Sleek', css: 'linear-gradient(135deg, #064e3b, #059669)' },
]

interface ShopViewProps {
  token?: string | null
  user: AuthUser
  onOpenChat?: () => void
  onOpenFeed?: () => void
  cart: CartItem[]
  onCartChange: (cart: CartItem[]) => void
  userShop?: UserShop | null
  onUserShopChange?: (shop: UserShop | null) => void
  openShopTrigger?: boolean
  onOpenShopTriggerHandled?: () => void
}

export function ShopView({
  token,
  user,
  cart,
  onCartChange,
  userShop: userShopProp,
  onUserShopChange,
  openShopTrigger,
  onOpenShopTriggerHandled,
}: ShopViewProps) {
  const [activeTab, setActiveTabState] = useState<'browse' | 'orders' | 'myshop' | 'publicShop'>(() => {
    try {
      const saved = sessionStorage.getItem('gather_shop_active_tab')
      if (saved && ['browse', 'orders', 'myshop', 'publicShop'].includes(saved)) {
        return saved as 'browse' | 'orders' | 'myshop' | 'publicShop'
      }
    } catch {}
    return 'browse'
  })

  const setActiveTab = (tab: 'browse' | 'orders' | 'myshop' | 'publicShop') => {
    setActiveTabState(tab)
    try {
      sessionStorage.setItem('gather_shop_active_tab', tab)
    } catch {}
  }
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<string>('All')
  const [sortBy, setSortBy] = useState<'featured' | 'price-low' | 'price-high' | 'rating'>('featured')
  const [publicShopStore, setPublicShopStore] = useState<UserShop | null>(null)

  // Checkout & Order modal states
  const [isCartOpen, setIsCartOpen] = useState(false)
  const [checkoutStep, setCheckoutStep] = useState<'cart' | 'shipping' | 'success'>('cart')
  const [shippingName, setShippingName] = useState(user.nickname || user.first_name || user.username)
  const [shippingPhone, setShippingPhone] = useState('')
  const [shippingAddress, setShippingAddress] = useState('')
  const [shippingCity, setShippingCity] = useState('Dhaka')
  const [paymentMethod, setPaymentMethod] = useState<'cod' | 'card' | 'mfs'>('cod')
  const [lastPlacedOrder, setLastPlacedOrder] = useState<Order | null>(null)

  // User-scoped storage keys
  const userOrderKey = `gather_shop_orders_${user.id}`

  // Orders state
  const [orders, setOrders] = useState<Order[]>(() => {
    try {
      const saved = localStorage.getItem(userOrderKey)
      return saved ? JSON.parse(saved) : []
    } catch {
      return []
    }
  })

  // User Shop state
  const [userShop, setUserShop] = useState<UserShop | null>(userShopProp || null)
  const [apiKeyCopied, setApiKeyCopied] = useState(false)

  // STRICT OWNERSHIP VERIFICATION:
  // A user can ONLY manage/edit a shop if their user.id matches the shop's ownerId
  const isShopOwner = Boolean(
    userShop &&
    Number(userShop.ownerId) === Number(user.id)
  )

  // Products from backend
  const [products, setProducts] = useState<Product[]>([])

  // Open Shop Modal states
  const [isOpenShopModal, setIsOpenShopModal] = useState(false)
  const [shopName, setShopName] = useState('')
  const [shopTagline, setShopTagline] = useState('')
  const [shopCategory, setShopCategory] = useState<'Electronics' | 'Gaming' | 'Apparel' | 'Gadgets' | 'All Categories'>('Electronics')
  const [shopEmail, setShopEmail] = useState(`${user.username}@merchant.gather`)
  const [shopPhone, setShopPhone] = useState('+880 1700-000000')
  const [shopCity, setShopCity] = useState('Dhaka')
  const [shopAddress, setShopAddress] = useState('')
  const [shopDescription, setShopDescription] = useState('')
  const [shopReturnPolicy, setShopReturnPolicy] = useState('7 Days Replacement Warranty & 100% Genuine Guarantee')
  const [shopLogoUrl, setShopLogoUrl] = useState(LOGO_PRESETS[0].url)
  const [shopBannerGradient, setShopBannerGradient] = useState(BANNER_PRESETS[0].css)
  const [shopCoverUrl, setShopCoverUrl] = useState('')
  const [isUploadingLogo, setIsUploadingLogo] = useState(false)
  const [isUploadingCover, setIsUploadingCover] = useState(false)
  const [shopSuccessBanner, setShopSuccessBanner] = useState(false)

  const shopLogoInputRef = useRef<HTMLInputElement>(null)
  const shopCoverInputRef = useRef<HTMLInputElement>(null)
  const directLogoInputRef = useRef<HTMLInputElement>(null)
  const directCoverInputRef = useRef<HTMLInputElement>(null)

  // Add Product Modal states
  const [isAddProductModal, setIsAddProductModal] = useState(false)
  const [newProdName, setNewProdName] = useState('')
  const [newProdCategory, setNewProdCategory] = useState<'Electronics' | 'Gaming' | 'Apparel' | 'Gadgets'>('Electronics')
  const [newProdPrice, setNewProdPrice] = useState('')
  const [newProdOriginalPrice, setNewProdOriginalPrice] = useState('')
  const [newProdDescription, setNewProdDescription] = useState('')
  const [newProdImage, setNewProdImage] = useState('https://images.unsplash.com/photo-1546868871-7041f2a55e12?w=700')

  // Edit Product Modal states (Shop Owner only)
  const [editingProduct, setEditingProduct] = useState<Product | null>(null)
  const [editProdName, setEditProdName] = useState('')
  const [editProdCategory, setEditProdCategory] = useState<'Electronics' | 'Gaming' | 'Apparel' | 'Gadgets'>('Electronics')
  const [editProdPrice, setEditProdPrice] = useState('')
  const [editProdOriginalPrice, setEditProdOriginalPrice] = useState('')
  const [editProdBadge, setEditProdBadge] = useState('')
  const [editProdDescription, setEditProdDescription] = useState('')
  const [editProdImage, setEditProdImage] = useState('')
  const [editProdInStock, setEditProdInStock] = useState(true)

  // Merchant Dashboard, Analytics & Orders states
  const [merchantSubTab, setMerchantSubTab] = useState<
    | 'dashboard'
    | 'orders'
    | 'inventory'
    | 'builder'
    | 'customers'
    | 'marketing'
    | 'delivery'
    | 'finance'
    | 'staff'
    | 'apps'
    | 'developer'
    | 'loyalty'
    | 'subscription'
    | 'settings'
  >('dashboard')
  const [merchantOrders, setMerchantOrders] = useState<MerchantOrder[]>([])
  const [merchantAnalytics, setMerchantAnalytics] = useState<MerchantAnalytics | null>(null)
  const [isLoadingMerchantOrders, setIsLoadingMerchantOrders] = useState(false)
  const [merchantOrderStatusFilter, setMerchantOrderStatusFilter] = useState<'all' | 'Processing' | 'On the Way' | 'Delivered'>('all')
  const [merchantOrderSearch, setMerchantOrderSearch] = useState('')
  const [updatingOrderId, setUpdatingOrderId] = useState<number | null>(null)
  const [kpiModal, setKpiModal] = useState<'revenue' | 'orders' | 'processing' | 'on_the_way' | 'delivered' | 'catalog' | null>(null)

  // Shopify SaaS Active Modals
  const [activeInvoiceOrder, setActiveInvoiceOrder] = useState<any | null>(null)
  const [activeTrackingOrder, setActiveTrackingOrder] = useState<{
    orderCode: string
    courierName?: string
    trackingId?: string
    status?: string
    destinationCity?: string
  } | null>(null)
  const [showStoreBuilderModal, setShowStoreBuilderModal] = useState(false)
  const [showMarketingModal, setShowMarketingModal] = useState(false)
  const [showStaffModal, setShowStaffModal] = useState(false)
  const [showAppStoreModal, setShowAppStoreModal] = useState(false)
  const [showDeveloperModal, setShowDeveloperModal] = useState(false)
  const [showFinanceModal, setShowFinanceModal] = useState(false)
  const [showLoyaltyModal, setShowLoyaltyModal] = useState(false)
  const [showSubscriptionModal, setShowSubscriptionModal] = useState(false)

  // Courier Service API & Webhook Integrations
  const [merchantCouriers, setMerchantCouriers] = useState<Awaited<ReturnType<typeof api.listMerchantCouriers>>>([])
  const [loadingCouriers, setLoadingCouriers] = useState(false)
  const [showAddCourierModal, setShowAddCourierModal] = useState(false)
  const [courierProviderName, setCourierProviderName] = useState('Steadfast Courier')
  const [courierIntegrationType, setCourierIntegrationType] = useState<'api' | 'webhook' | 'both'>('both')
  const [courierApiBaseUrl, setCourierApiBaseUrl] = useState('')
  const [courierApiKey, setCourierApiKey] = useState('')
  const [courierApiSecret, setCourierApiSecret] = useState('')
  const [courierOutboundWebhook, setCourierOutboundWebhook] = useState('')
  const [savingCourier, setSavingCourier] = useState(false)
  const [copiedWebhookId, setCopiedWebhookId] = useState<number | null>(null)
  const [pushOrderId, setPushOrderId] = useState<string>('')
  const [pushCourierName, setPushCourierName] = useState<string>('')
  const [pushTrackingId, setPushTrackingId] = useState<string>('')
  const [pushStatus, setPushStatus] = useState<string>('On the Way')
  const [pushLocation, setPushLocation] = useState<string>('')
  const [pushingTracking, setPushingTracking] = useState(false)

  // Store Builder & Theme State
  const [storeThemeConfig, setStoreThemeConfig] = useState<StoreThemeConfig>(() => {
    const saved = localStorage.getItem('gather_merchant_theme_config')
    if (saved) {
      try { return JSON.parse(saved) } catch (_) {}
    }
    return {
      themeId: 'dawn',
      subdomain: 'gather-store',
      announcementBar: {
        enabled: true,
        text: 'Free express delivery on orders over $50 | Use code FREESHIP',
      },
      heroBanner: {
        heading: 'Handcrafted Goods & Modern Essentials',
        subheading: 'Premium lifestyle gear backed by verified gather community merchants.',
        ctaText: 'Explore Collection',
        bgUrl: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1200',
      },
      sections: {
        featuredCollection: true,
        brandStory: true,
        testimonials: true,
        newsletter: true,
      },
    }
  })

  // Marketing Coupons State
  const [coupons, setCoupons] = useState<CouponItem[]>(() => {
    const saved = localStorage.getItem('gather_merchant_coupons')
    if (saved) {
      try { return JSON.parse(saved) } catch (_) {}
    }
    return [
      { id: 'c1', code: 'SAVE20', discountType: 'percentage', value: 20, minSpend: 40, isActive: true },
      { id: 'c2', code: 'FREESHIP', discountType: 'fixed', value: 9.99, minSpend: 30, isActive: true },
      { id: 'c3', code: 'WELCOME10', discountType: 'fixed', value: 10, minSpend: 25, isActive: true },
    ]
  })

  // Staff & Collaborators State
  const [staffList, setStaffList] = useState<StaffMember[]>(() => {
    const saved = localStorage.getItem('gather_merchant_staff')
    if (saved) {
      try { return JSON.parse(saved) } catch (_) {}
    }
    return [
      {
        id: 'st-1',
        name: user.nickname || user.username || 'Store Owner',
        email: user.email || 'merchant@gather.io',
        role: 'owner',
        joinedDate: 'Joined Nov 2026',
        avatar: user.avatar_url,
      },
      {
        id: 'st-2',
        name: 'Alex Rivera',
        email: 'alex.ops@gather.io',
        role: 'manager',
        joinedDate: 'Joined Nov 2026',
      },
      {
        id: 'st-3',
        name: 'Tariq Hassan',
        email: 'tariq.logistics@gather.io',
        role: 'fulfillment',
        joinedDate: 'Joined Nov 2026',
      },
    ]
  })

  // Shopify App Store Extensions State
  const [installedApps, setInstalledApps] = useState<string[]>(() => {
    const saved = localStorage.getItem('gather_merchant_installed_apps')
    if (saved) {
      try { return JSON.parse(saved) } catch (_) {}
    }
    return ['seo', 'chat', 'reviews', 'whatsapp']
  })

  // SaaS Subscription Plan State
  const [saasPlan, setSaasPlan] = useState<'starter' | 'growth' | 'pro'>(() => {
    return (localStorage.getItem('gather_merchant_saas_plan') as any) || 'growth'
  })

  // Shopper Checkout Coupon Promo Code State
  const [couponInput, setCouponInput] = useState('')
  const [appliedCoupon, setAppliedCoupon] = useState<CouponItem | null>(null)
  const [couponError, setCouponError] = useState('')

  // Memoized apps list with installation status
  const merchantAppsList: MerchantApp[] = useMemo(() => [
    {
      id: 'seo',
      name: 'SEO Suite Pro',
      tagline: 'Boost Google rankings with structured data, auto sitemaps & rich cards',
      category: 'Marketing',
      icon: '🔍',
      rating: 4.9,
      installed: installedApps.includes('seo'),
    },
    {
      id: 'chat',
      name: 'Live Chat Support',
      tagline: 'Direct WhatsApp and in-store messaging widget for shoppers',
      category: 'Customer Support',
      icon: '💬',
      rating: 4.8,
      installed: installedApps.includes('chat'),
    },
    {
      id: 'reviews',
      name: 'Photo Reviews & UGC',
      tagline: 'Collect verified buyer photos, star ratings & product Q&As',
      category: 'Conversion',
      icon: '⭐',
      rating: 4.9,
      installed: installedApps.includes('reviews'),
    },
    {
      id: 'whatsapp',
      name: 'WhatsApp Order Alerts',
      tagline: 'Automated order dispatch & courier updates via WhatsApp API',
      category: 'Operations',
      icon: '📱',
      rating: 4.7,
      installed: installedApps.includes('whatsapp'),
    },
  ], [installedApps])

  // Helper to look up product description by product ID
  const getProductDescription = (productId?: number | string | null): string => {
    if (!productId) return ''
    const found = products.find(p => String(p.id) === String(productId))
    return found?.description || ''
  }

  // Filtered merchant orders
  const filteredMerchantOrders = useMemo(() => {
    return merchantOrders.filter((order: MerchantOrder) => {
      if (merchantOrderStatusFilter !== 'all' && order.status !== merchantOrderStatusFilter) {
        return false
      }
      if (merchantOrderSearch.trim()) {
        const query = merchantOrderSearch.toLowerCase()
        const matchesCode = order.orderCode.toLowerCase().includes(query)
        const matchesCustomer =
          order.shippingName.toLowerCase().includes(query) ||
          order.shippingPhone.toLowerCase().includes(query) ||
          order.shippingAddress.toLowerCase().includes(query)
        const matchesProduct = order.items.some((it: MerchantOrderItem) =>
          it.productName.toLowerCase().includes(query)
        )
        return matchesCode || matchesCustomer || matchesProduct
      }
      return true
    })
  }, [merchantOrders, merchantOrderStatusFilter, merchantOrderSearch])

  // Synchronize internal userShop with prop
  useEffect(() => {
    if (userShopProp !== undefined) {
      setUserShop(userShopProp)
    }
  }, [userShopProp])

  // Fetch products from backend
  const fetchProducts = async () => {
    try {
      const data = await api.getProducts()
      if (data && data.length > 0) {
        setProducts(
          data.map((p: ApiProduct) => ({
            id: String(p.id),
            name: p.name,
            category: p.category,
            price: p.price,
            originalPrice: p.original_price ?? undefined,
            rating: p.rating,
            reviewsCount: p.reviews_count,
            badge: p.badge ?? undefined,
            description: p.description || '',
            image: p.image_url,
            inStock: p.in_stock,
            shopId: p.shop_id ?? undefined,
            shopName: p.shop_name ?? undefined,
          }))
        )
      } else {
        setProducts([])
      }
    } catch {
      setProducts([])
    }
  }

  // Fetch user orders from backend
  const fetchOrders = async () => {
    if (!token) return
    try {
      const data = await api.getMyOrders(token)
      if (data) {
        const mappedOrders: Order[] = data.map((o: ApiOrder) => ({
          id: o.order_code,
          date: new Date(o.created_at).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          }),
          items: o.items.map(item => ({
            product: {
              id: item.product_id ? String(item.product_id) : 'custom',
              name: item.product_name,
              category: 'General',
              price: item.price,
              rating: 5.0,
              reviewsCount: 1,
              description: '',
              image: item.image_url || 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=700',
              inStock: true,
            },
            quantity: item.quantity,
          })),
          total: o.total_amount,
          shippingAddress: {
            fullName: o.shipping_name,
            phone: o.shipping_phone,
            address: o.shipping_address,
            city: o.shipping_city,
          },
          paymentMethod:
            o.payment_method === 'cod'
              ? 'Cash on Delivery'
              : o.payment_method === 'card'
              ? 'Credit / Debit Card'
              : 'Mobile Banking (bKash / Nagad)',
          status: o.status,
        }))
        setOrders(mappedOrders)
        try {
          localStorage.setItem(userOrderKey, JSON.stringify(mappedOrders))
        } catch {}
      }
    } catch {}
  }

  // Fetch shop for current authenticated user
  const fetchMyShop = async () => {
    if (!token) return
    try {
      const shop = await api.getMyShop(token)
      if (shop) {
        const mappedShop: UserShop = {
          id: String(shop.id),
          ownerId: shop.owner_id,
          ownerUsername: shop.owner_username,
          name: shop.name,
          tagline: shop.tagline || 'Official Gather Verified Merchant',
          category: shop.category,
          email: shop.email || '',
          phone: shop.phone || '',
          address: shop.address || '',
          city: shop.city || 'Dhaka',
          description: shop.description || '',
          returnPolicy: shop.return_policy || '7 Days Replacement Warranty',
          logoUrl: shop.logo_url || LOGO_PRESETS[0].url,
          bannerGradient: shop.banner_gradient || BANNER_PRESETS[0].css,
          coverUrl: shop.cover_url || undefined,
          rating: shop.rating,
          reviewsCount: shop.reviews_count,
          createdAt: new Date(shop.created_at).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
          status: shop.status,
          productsCount: shop.products_count,
        }
        setUserShop(mappedShop)
        onUserShopChange?.(mappedShop)
      } else {
        setUserShop(null)
        onUserShopChange?.(null)
      }
    } catch {
      // Keep state untouched if network error
    }
  }

  // Fetch merchant orders received by the store
  const fetchMerchantOrders = async () => {
    if (!token || !isShopOwner) return
    setIsLoadingMerchantOrders(true)
    try {
      const data = await api.getMerchantOrders(token)
      if (data) {
        setMerchantOrders(
          data.map((o: ApiMerchantOrder) => ({
            id: o.id,
            orderCode: o.order_code,
            userId: o.user_id,
            totalAmount: o.total_amount,
            merchantSubtotal: o.merchant_subtotal,
            shippingName: o.shipping_name,
            shippingPhone: o.shipping_phone,
            shippingAddress: o.shipping_address,
            shippingCity: o.shipping_city,
            paymentMethod: o.payment_method,
            status: o.status,
            createdAt: new Date(o.created_at).toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            }),
            items: o.items.map(it => ({
              id: it.id,
              productId: it.product_id,
              productName: it.product_name,
              price: it.price,
              quantity: it.quantity,
              imageUrl: it.image_url,
              description: it.description || null,
            })),
          }))
        )
      }
    } catch {
    } finally {
      setIsLoadingMerchantOrders(false)
    }
  }

  // Fetch merchant analytics
  const fetchMerchantAnalytics = async () => {
    if (!token || !isShopOwner) return
    try {
      const data = await api.getMerchantAnalytics(token)
      if (data) {
        setMerchantAnalytics({
          totalOrders: data.total_orders,
          totalRevenue: data.total_revenue,
          processingCount: data.processing_count,
          onTheWayCount: data.on_the_way_count,
          deliveredCount: data.delivered_count,
          totalProducts: data.total_products,
        })
      }
    } catch {}
  }

  // Handle order status update (Processing -> On the Way -> Delivered)
  const handleUpdateOrderStatus = async (orderId: number, nextStatus: string) => {
    if (!token || !isShopOwner) return
    setUpdatingOrderId(orderId)

    // 1. Instant optimistic update for merchant orders & counters
    setMerchantOrders(prev =>
      prev.map(o => (o.id === orderId ? { ...o, status: nextStatus } : o))
    )

    // 2. If viewing a strict status filter that is no longer matching, reset filter to 'all' so order remains visible
    if (merchantOrderStatusFilter !== 'all' && merchantOrderStatusFilter !== nextStatus) {
      setMerchantOrderStatusFilter('all')
    }

    try {
      const updated = await api.updateMerchantOrderStatus(token, orderId, nextStatus)
      setMerchantOrders(prev =>
        prev.map(o => (o.id === orderId ? { ...o, status: updated.status } : o))
      )
      // 3. Synchronize customer orders view if user has active orders
      setOrders(prev =>
        prev.map(o => (o.id === updated.order_code || Number(o.id.replace(/\D/g, '')) === orderId ? { ...o, status: updated.status } : o))
      )
      fetchMerchantAnalytics()
      fetchOrders()
    } catch (err: any) {
      alert(err.message || 'Failed to update order status.')
      fetchMerchantOrders()
    } finally {
      setUpdatingOrderId(null)
    }
  }

  useEffect(() => {
    fetchProducts()
    fetchOrders()
    fetchMyShop()
    if (isShopOwner) {
      fetchMerchantOrders()
      fetchMerchantAnalytics()
    }
  }, [token, user.id, isShopOwner])

  useEffect(() => {
    if (activeTab === 'myshop' && isShopOwner) {
      fetchMerchantOrders()
      fetchMerchantAnalytics()
    }
  }, [activeTab, isShopOwner])

  // 1. Real-time background polling: automatically update orders & analytics every 3.5 seconds
  useEffect(() => {
    if (!token || !isShopOwner) return

    const pollTimer = setInterval(() => {
      fetchMerchantOrders()
      fetchMerchantAnalytics()
      fetchProducts()
    }, 3500)

    return () => clearInterval(pollTimer)
  }, [token, isShopOwner])

  // 2. Re-fetch when user switches back to this tab / window gains focus
  useEffect(() => {
    if (!token) return

    const handleFocusSync = () => {
      if (document.visibilityState === 'visible') {
        fetchProducts()
        fetchOrders()
        if (isShopOwner) {
          fetchMerchantOrders()
          fetchMerchantAnalytics()
        }
      }
    }

    window.addEventListener('visibilitychange', handleFocusSync)
    window.addEventListener('focus', handleFocusSync)

    return () => {
      window.removeEventListener('visibilitychange', handleFocusSync)
      window.removeEventListener('focus', handleFocusSync)
    }
  }, [token, isShopOwner])

  // 3. Instant cross-tab sync via BroadcastChannel
  useEffect(() => {
    let channel: BroadcastChannel | null = null
    try {
      channel = new BroadcastChannel('gather_merchant_order_sync')
      channel.onmessage = (event) => {
        if (event.data?.type === 'ORDER_PLACED') {
          fetchProducts()
          fetchOrders()
          if (isShopOwner) {
            fetchMerchantOrders()
            fetchMerchantAnalytics()
          }
        }
      }
    } catch {}

    return () => {
      channel?.close()
    }
  }, [token, isShopOwner])

  // 4. Fresh fetch whenever switching merchant subtabs or opening KPI product modal
  const fetchMerchantCouriers = async () => {
    if (!token || !isShopOwner) return
    setLoadingCouriers(true)
    try {
      const list = await api.listMerchantCouriers(token)
      setMerchantCouriers(list)
    } catch {
    } finally {
      setLoadingCouriers(false)
    }
  }

  useEffect(() => {
    if (isShopOwner && activeTab === 'myshop') {
      fetchMerchantOrders()
      fetchMerchantAnalytics()
      fetchProducts()
      fetchMerchantCouriers()
    }
  }, [merchantSubTab, kpiModal])

  // Handle trigger from Settings button
  useEffect(() => {
    if (openShopTrigger) {
      if (!isShopOwner) {
        setIsOpenShopModal(true)
      } else {
        setActiveTab('myshop')
      }
      onOpenShopTriggerHandled?.()
    }
  }, [openShopTrigger, isShopOwner, onOpenShopTriggerHandled])

  // Pre-fill form when userShop exists and modal is opened for editing
  function openShopModalForEdit() {
    if (isShopOwner && userShop) {
      setShopName(userShop.name)
      setShopTagline(userShop.tagline)
      setShopCategory(userShop.category as any)
      setShopEmail(userShop.email)
      setShopPhone(userShop.phone)
      setShopCity(userShop.city)
      setShopAddress(userShop.address)
      setShopDescription(userShop.description)
      setShopReturnPolicy(userShop.returnPolicy)
      setShopLogoUrl(userShop.logoUrl || LOGO_PRESETS[0].url)
      setShopBannerGradient(userShop.bannerGradient || BANNER_PRESETS[0].css)
      setShopCoverUrl(userShop.coverUrl || '')
    } else {
      setShopName('')
      setShopTagline('')
      setShopEmail(`${user.username}@merchant.gather`)
      setShopPhone('+880 1700-000000')
      setShopCity('Dhaka')
      setShopAddress('')
      setShopDescription('')
      setShopLogoUrl(LOGO_PRESETS[0].url)
      setShopBannerGradient(BANNER_PRESETS[0].css)
      setShopCoverUrl('')
    }
    setShopSuccessBanner(false)
    setIsOpenShopModal(true)
  }

  // Upload handler for Shop Logo (Profile Picture)
  async function handleUploadLogoFile(e: React.ChangeEvent<HTMLInputElement>, isDirect = false) {
    const file = e.target.files?.[0]
    if (!file || !token) return
    setIsUploadingLogo(true)
    try {
      const res = await api.uploadShopImage(token, file)
      setShopLogoUrl(res.image_url)
      if (isDirect && userShop) {
        const updated = await api.updateMyShop(token, { logo_url: res.image_url })
        setUserShop(prev => prev ? { ...prev, logoUrl: updated.logo_url || res.image_url } : null)
        onUserShopChange?.(userShop ? { ...userShop, logoUrl: updated.logo_url || res.image_url } : null)
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Could not upload store logo')
    } finally {
      setIsUploadingLogo(false)
      if (e.target) e.target.value = ''
    }
  }

  // Upload handler for Shop Cover (Banner Picture)
  async function handleUploadCoverFile(e: React.ChangeEvent<HTMLInputElement>, isDirect = false) {
    const file = e.target.files?.[0]
    if (!file || !token) return
    setIsUploadingCover(true)
    try {
      const res = await api.uploadShopImage(token, file)
      setShopCoverUrl(res.image_url)
      if (isDirect && userShop) {
        const updated = await api.updateMyShop(token, { cover_url: res.image_url })
        setUserShop(prev => prev ? { ...prev, coverUrl: updated.cover_url || res.image_url } : null)
        onUserShopChange?.(userShop ? { ...userShop, coverUrl: updated.cover_url || res.image_url } : null)
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Could not upload store cover photo')
    } finally {
      setIsUploadingCover(false)
      if (e.target) e.target.value = ''
    }
  }

  // Handle Open/Create Shop form submit
  async function handleOpenShopSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!shopName.trim()) return

    if (token) {
      try {
        let resp: ApiShop
        if (isShopOwner && userShop) {
          resp = await api.updateMyShop(token, {
            name: shopName.trim(),
            tagline: shopTagline.trim(),
            category: shopCategory,
            email: shopEmail.trim(),
            phone: shopPhone.trim(),
            address: shopAddress.trim(),
            city: shopCity.trim(),
            description: shopDescription.trim(),
            return_policy: shopReturnPolicy.trim(),
            logo_url: shopLogoUrl,
            banner_gradient: shopBannerGradient,
            cover_url: shopCoverUrl || undefined,
          })
        } else {
          resp = await api.createShop(token, {
            name: shopName.trim(),
            tagline: shopTagline.trim(),
            category: shopCategory,
            email: shopEmail.trim(),
            phone: shopPhone.trim(),
            address: shopAddress.trim(),
            city: shopCity.trim(),
            description: shopDescription.trim(),
            return_policy: shopReturnPolicy.trim(),
            logo_url: shopLogoUrl,
            banner_gradient: shopBannerGradient,
            cover_url: shopCoverUrl || undefined,
          })
        }

        const updatedShop: UserShop = {
          id: String(resp.id),
          ownerId: resp.owner_id,
          ownerUsername: resp.owner_username,
          name: resp.name,
          tagline: resp.tagline || '',
          category: resp.category,
          email: resp.email || '',
          phone: resp.phone || '',
          address: resp.address || '',
          city: resp.city || '',
          description: resp.description || '',
          returnPolicy: resp.return_policy || '7 Days Replacement Warranty',
          logoUrl: resp.logo_url || LOGO_PRESETS[0].url,
          bannerGradient: resp.banner_gradient || BANNER_PRESETS[0].css,
          coverUrl: resp.cover_url || undefined,
          rating: resp.rating,
          reviewsCount: resp.reviews_count,
          createdAt: new Date(resp.created_at).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
          status: resp.status,
          productsCount: resp.products_count,
        }
        setUserShop(updatedShop)
        onUserShopChange?.(updatedShop)
        setShopSuccessBanner(true)
        fetchProducts()
        return
      } catch (err: any) {
        alert(err.message || 'Failed to save shop. Please check your inputs.')
      }
    }
  }

  // Handle Add Product submit
  async function handleAddProductSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!newProdName.trim() || !newProdPrice || !isShopOwner) return

    const parsedPrice = parseFloat(newProdPrice)
    const parsedOrig = newProdOriginalPrice ? parseFloat(newProdOriginalPrice) : undefined

    if (token) {
      try {
        const created = await api.createProduct(token, {
          name: newProdName.trim(),
          category: newProdCategory,
          price: isNaN(parsedPrice) ? 49 : parsedPrice,
          original_price: parsedOrig && !isNaN(parsedOrig) ? parsedOrig : undefined,
          badge: 'Merchant Official',
          description: newProdDescription.trim() || 'Verified quality product from official Gather merchant.',
          image_url: newProdImage.trim() || 'https://images.unsplash.com/photo-1546868871-7041f2a55e12?w=700',
          in_stock: true,
        })

        const mapped: Product = {
          id: String(created.id),
          name: created.name,
          category: created.category,
          price: created.price,
          originalPrice: created.original_price ?? undefined,
          rating: created.rating,
          reviewsCount: created.reviews_count,
          badge: created.badge ?? undefined,
          description: created.description || '',
          image: created.image_url,
          inStock: created.in_stock,
          shopId: created.shop_id ?? userShop?.id,
          shopName: created.shop_name ?? userShop?.name,
        }
        setProducts(prev => [mapped, ...prev.filter(p => p.id !== mapped.id)])
        setUserShop(prev => prev ? { ...prev, productsCount: (prev.productsCount || 0) + 1 } : null)
        setIsAddProductModal(false)
        setNewProdName('')
        setNewProdPrice('')
        setNewProdOriginalPrice('')
        setNewProdDescription('')
        setNewProdImage('')

        // Synchronize backend data across shop views
        fetchProducts()
        fetchMyShop()
        fetchMerchantAnalytics()
        return
      } catch (err: any) {
        alert(err.message || 'Failed to publish product.')
      }
    }
  }

  // Pre-fill form and open Edit Product modal (Owner-only)
  function openEditProductModal(product: Product) {
    if (!isShopOwner) return
    setEditingProduct(product)
    setEditProdName(product.name)
    setEditProdCategory((product.category as any) || 'Electronics')
    setEditProdPrice(String(product.price))
    setEditProdOriginalPrice(product.originalPrice ? String(product.originalPrice) : '')
    setEditProdBadge(product.badge || '')
    setEditProdDescription(product.description || '')
    setEditProdImage(product.image || '')
    setEditProdInStock(product.inStock !== false)
  }

  // Handle Edit Product submit (Owner-only)
  async function handleEditProductSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!editingProduct || !isShopOwner || !editProdName.trim() || !editProdPrice) return

    const parsedPrice = parseFloat(editProdPrice)
    const parsedOrig = editProdOriginalPrice ? parseFloat(editProdOriginalPrice) : undefined
    const numericId = parseInt(editingProduct.id, 10)

    if (token && !isNaN(numericId)) {
      try {
        const updated = await api.updateProduct(token, numericId, {
          name: editProdName.trim(),
          category: editProdCategory,
          price: isNaN(parsedPrice) ? editingProduct.price : parsedPrice,
          original_price: parsedOrig,
          badge: editProdBadge.trim() || undefined,
          description: editProdDescription.trim(),
          image_url: editProdImage.trim() || editingProduct.image,
          in_stock: editProdInStock,
        })

        setProducts(prev =>
          prev.map(p =>
            p.id === editingProduct.id
              ? {
                  ...p,
                  name: updated.name,
                  category: updated.category,
                  price: updated.price,
                  originalPrice: updated.original_price ?? undefined,
                  badge: updated.badge ?? undefined,
                  description: updated.description || '',
                  image: updated.image_url,
                  inStock: updated.in_stock,
                }
              : p
          )
        )
        setEditingProduct(null)
        return
      } catch (err: any) {
        alert(err.message || 'Failed to update product details.')
      }
    }
  }

  // Handle Delete Product (Owner-only)
  async function handleDeleteProduct(productId: string) {
    if (!isShopOwner) return
    const numericId = parseInt(productId, 10)
    if (token && !isNaN(numericId)) {
      try {
        await api.deleteProduct(token, numericId)
        setProducts(prev => prev.filter(p => p.id !== productId))
        setUserShop(prev => prev ? { ...prev, productsCount: Math.max(0, (prev.productsCount || 1) - 1) } : null)
        fetchProducts()
        fetchMyShop()
        fetchMerchantAnalytics()
        return
      } catch (err: any) {
        alert(err.message || 'Could not delete product.')
      }
    }
  }

  // Handle viewing another merchant's public store
  async function handleViewPublicStore(shopId?: string | number, shopNameFallback?: string) {
    if (!shopId) return
    try {
      const publicShop = await api.getPublicShop(String(shopId))
      setPublicShopStore({
        id: String(publicShop.id),
        ownerId: publicShop.owner_id,
        ownerUsername: publicShop.owner_username,
        name: publicShop.name,
        tagline: publicShop.tagline || '',
        category: publicShop.category,
        description: publicShop.description || '',
        email: publicShop.email || '',
        phone: publicShop.phone || '',
        address: publicShop.address || '',
        city: publicShop.city || '',
        logoUrl: publicShop.logo_url || LOGO_PRESETS[0].url,
        bannerGradient: publicShop.banner_gradient || BANNER_PRESETS[0].css,
        coverUrl: publicShop.cover_url || undefined,
        returnPolicy: publicShop.return_policy || '7 Days Replacement Warranty',
        rating: publicShop.rating,
        reviewsCount: publicShop.reviews_count,
        createdAt: new Date(publicShop.created_at).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
        status: publicShop.status,
        productsCount: publicShop.products_count,
      })
      setActiveTab('publicShop')
    } catch {
      // Fallback
      if (shopNameFallback) {
        setSearchQuery(shopNameFallback)
        setActiveTab('browse')
      }
    }
  }

  const totalCartItemsCount = cart.reduce((sum, item) => sum + item.quantity, 0)
  const cartSubtotal = cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0)
  const baseShippingFee = cartSubtotal > 50 || cartSubtotal === 0 ? 0 : 9.99

  // Calculate discount from active promo coupon
  const discountAmount = useMemo(() => {
    if (!appliedCoupon || cartSubtotal < appliedCoupon.minSpend) return 0
    if (appliedCoupon.code === 'FREESHIP') return baseShippingFee
    if (appliedCoupon.discountType === 'percentage') {
      return (cartSubtotal * appliedCoupon.value) / 100
    }
    return Math.min(cartSubtotal, appliedCoupon.value)
  }, [appliedCoupon, cartSubtotal, baseShippingFee])

  const shippingFee = appliedCoupon?.code === 'FREESHIP' ? 0 : baseShippingFee
  const orderTotal = Math.max(0, cartSubtotal - (appliedCoupon?.code === 'FREESHIP' ? 0 : discountAmount) + shippingFee)

  function handleApplyCoupon(code: string) {
    setCouponError('')
    const normalized = code.trim().toUpperCase()
    if (!normalized) return
    const match = coupons.find(c => c.code === normalized && c.isActive)
    if (!match) {
      setCouponError('Invalid or inactive promo code. Try SAVE20, FREESHIP, or WELCOME10.')
      return
    }
    if (cartSubtotal < match.minSpend) {
      setCouponError(`Minimum spend of $${match.minSpend} required for promo code ${match.code}.`)
      return
    }
    setAppliedCoupon(match)
    setCouponInput('')
  }

  function addToCart(product: Product, quantity = 1) {
    const existingIndex = cart.findIndex(item => item.product.id === product.id)
    let newCart: CartItem[]
    if (existingIndex > -1) {
      newCart = cart.map((item, idx) =>
        idx === existingIndex ? { ...item, quantity: item.quantity + quantity } : item
      )
    } else {
      newCart = [...cart, { product, quantity }]
    }
    onCartChange(newCart)
  }

  function updateQuantity(productId: string, delta: number) {
    const newCart = cart
      .map(item => {
        if (item.product.id === productId) {
          const newQty = item.quantity + delta
          return newQty > 0 ? { ...item, quantity: newQty } : null
        }
        return item
      })
      .filter(Boolean) as CartItem[]
    onCartChange(newCart)
  }

  function removeFromCart(productId: string) {
    const newCart = cart.filter(item => item.product.id !== productId)
    onCartChange(newCart)
  }

  function buyNow(product: Product) {
    addToCart(product, 1)
    setCheckoutStep('shipping')
    setIsCartOpen(true)
  }

  async function handlePlaceOrder(e: React.FormEvent) {
    e.preventDefault()
    if (cart.length === 0) return

    if (token) {
      try {
        const orderReq = {
          shipping_name: shippingName.trim(),
          shipping_phone: shippingPhone.trim(),
          shipping_address: shippingAddress.trim(),
          shipping_city: shippingCity.trim(),
          payment_method: paymentMethod,
          items: cart.map(i => ({
            product_id: !isNaN(Number(i.product.id)) ? Number(i.product.id) : undefined,
            product_name: i.product.name,
            price: i.product.price,
            quantity: i.quantity,
            image_url: i.product.image,
          })),
        }

        const resp = await api.createOrder(token, orderReq)

        // Broadcast to all open tabs and immediately sync merchant dashboard
        try {
          const syncChan = new BroadcastChannel('gather_merchant_order_sync')
          syncChan.postMessage({ type: 'ORDER_PLACED', orderCode: resp.order_code })
          syncChan.close()
        } catch {}

        if (isShopOwner) {
          fetchMerchantOrders()
          fetchMerchantAnalytics()
        }

        const placedOrder: Order = {
          id: resp.order_code,
          date: new Date(resp.created_at).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          }),
          items: [...cart],
          total: resp.total_amount,
          shippingAddress: {
            fullName: resp.shipping_name,
            phone: resp.shipping_phone,
            address: resp.shipping_address,
            city: resp.shipping_city,
          },
          paymentMethod:
            resp.payment_method === 'cod'
              ? 'Cash on Delivery'
              : resp.payment_method === 'card'
              ? 'Credit / Debit Card'
              : 'Mobile Banking (bKash / Nagad)',
          status: resp.status,
        }

        setOrders(prev => [placedOrder, ...prev])
        setLastPlacedOrder(placedOrder)
        onCartChange([])
        setCheckoutStep('success')
        return
      } catch (err: any) {
        alert(err.message || 'Could not place order. Please try again.')
      }
    }
  }

  // Filter and sort products
  const filteredProducts = useMemo(() => {
    return products.filter(product => {
      const matchesCategory = selectedCategory === 'All' || product.category.toLowerCase() === selectedCategory.toLowerCase()
      const matchesQuery =
        product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        product.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        product.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (product.shopName && product.shopName.toLowerCase().includes(searchQuery.toLowerCase()))
      return matchesCategory && matchesQuery
    }).sort((a, b) => {
      if (sortBy === 'price-low') return a.price - b.price
      if (sortBy === 'price-high') return b.price - a.price
      if (sortBy === 'rating') return b.rating - a.rating
      return 0
    })
  }, [products, selectedCategory, searchQuery, sortBy])

  // Render the product grid progressively: more cards mount as the user scrolls near the end.
  const [visibleProductCount, setVisibleProductCount] = useState(PRODUCT_PAGE_SIZE)
  const productSentinelRef = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    setVisibleProductCount(PRODUCT_PAGE_SIZE)
  }, [searchQuery, selectedCategory, sortBy])
  const visibleProducts = useMemo(() => filteredProducts.slice(0, visibleProductCount), [filteredProducts, visibleProductCount])
  useEffect(() => {
    const node = productSentinelRef.current
    if (!node || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting)) setVisibleProductCount(c => c + PRODUCT_PAGE_SIZE)
    }, { rootMargin: '600px 0px' })
    observer.observe(node)
    return () => observer.disconnect()
  }, [visibleProducts.length, filteredProducts.length])

  // Products belonging to the logged-in user's shop (Strict Ownership)
  const myShopProducts = useMemo(() => {
    if (!isShopOwner || !userShop) return []
    return products.filter(p => String(p.shopId) === String(userShop.id))
  }, [products, isShopOwner, userShop])

  // Real-time reactive merchant statistics (KPIs & counters)
  const merchantStats = useMemo(() => {
    let processing = 0
    let onTheWay = 0
    let delivered = 0
    let revenue = 0

    merchantOrders.forEach(o => {
      revenue += o.merchantSubtotal
      const st = (o.status || '').toLowerCase().trim()
      if (st === 'processing') {
        processing++
      } else if (st === 'on the way' || st === 'shipped') {
        onTheWay++
      } else if (st === 'delivered') {
        delivered++
      }
    })

    const computedTotalProducts = Math.max(
      myShopProducts.length,
      userShop?.productsCount ?? 0,
      merchantAnalytics?.totalProducts ?? 0
    )

    return {
      totalRevenue: merchantOrders.length > 0 ? revenue : (merchantAnalytics?.totalRevenue ?? 0),
      totalOrders: Math.max(merchantOrders.length, merchantAnalytics?.totalOrders ?? 0),
      processingCount: merchantOrders.length > 0 ? processing : (merchantAnalytics?.processingCount ?? 0),
      onTheWayCount: merchantOrders.length > 0 ? onTheWay : (merchantAnalytics?.onTheWayCount ?? 0),
      deliveredCount: merchantOrders.length > 0 ? delivered : (merchantAnalytics?.deliveredCount ?? 0),
      totalProducts: computedTotalProducts,
    }
  }, [merchantOrders, merchantAnalytics, myShopProducts.length, userShop?.productsCount])

  // Products belonging to the public merchant store currently being viewed
  const publicStoreProducts = useMemo(() => {
    if (!publicShopStore) return []
    return products.filter(p => String(p.shopId) === String(publicShopStore.id))
  }, [products, publicShopStore])

  return (
    <div className="shop-container">
      {/* Hero / Header Banner */}
      <section className="shop-hero">
        <div className="shop-hero-content">
          <div className="shop-hero-badge">
            <IconStore size={15} />
            <span>Gather Official Marketplace</span>
          </div>
          <h1 className="shop-hero-title">Discover, Shop & Elevate Your Setup</h1>
          <p className="shop-hero-subtitle">
            Premium tech, gaming essentials, ergonomic gear, and official merch — delivered right to your doorstep.
          </p>

          <div className="shop-search-bar">
            <span className="shop-search-icon">
              <IconSearch size={16} />
            </span>
            <input
              type="text"
              placeholder="Search products, merchants, gadgets, categories..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                className="shop-search-clear"
                onClick={() => setSearchQuery('')}
                title="Clear search"
              >
                <IconClose size={13} />
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Navigation Controls: Categories, Sort, My Shop & Orders Tab */}
      <div className="shop-controls-bar">
        <div className="shop-category-pills">
          <button
            type="button"
            className={`shop-category-btn ${activeTab === 'browse' && selectedCategory === 'All' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('browse')
              setSelectedCategory('All')
            }}
          >
            <IconGrid size={14} />
            <span>All</span>
          </button>
          <button
            type="button"
            className={`shop-category-btn ${activeTab === 'browse' && selectedCategory === 'Electronics' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('browse')
              setSelectedCategory('Electronics')
            }}
          >
            <IconHeadphones size={14} />
            <span>Electronics</span>
          </button>
          <button
            type="button"
            className={`shop-category-btn ${activeTab === 'browse' && selectedCategory === 'Gaming' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('browse')
              setSelectedCategory('Gaming')
            }}
          >
            <IconGamepad size={14} />
            <span>Gaming</span>
          </button>
          <button
            type="button"
            className={`shop-category-btn ${activeTab === 'browse' && selectedCategory === 'Apparel' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('browse')
              setSelectedCategory('Apparel')
            }}
          >
            <IconShirt size={14} />
            <span>Apparel</span>
          </button>
          <button
            type="button"
            className={`shop-category-btn ${activeTab === 'browse' && selectedCategory === 'Gadgets' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('browse')
              setSelectedCategory('Gadgets')
            }}
          >
            <IconBolt size={14} />
            <span>Gadgets</span>
          </button>
        </div>

        <div className="shop-actions-right">
          {activeTab === 'browse' && (
            <div className="shop-sort-wrapper">
              <span>Sort by:</span>
              <select
                value={sortBy}
                onChange={e => setSortBy(e.target.value as any)}
                className="shop-sort-select"
              >
                <option value="featured">Featured</option>
                <option value="price-low">Price: Low to High</option>
                <option value="price-high">Price: High to Low</option>
                <option value="rating">Highest Rated</option>
              </select>
            </div>
          )}

          {/* Strict Ownership:
              If authenticated user owns a shop -> Show 'My Shop' merchant toggle
              If authenticated user does NOT own a shop -> Show 'Open a Shop' button */}
          {isShopOwner ? (
            <button
              type="button"
              className={`shop-tab-toggle shop-myshop-toggle ${activeTab === 'myshop' ? 'active' : ''}`}
              onClick={() => setActiveTab(activeTab === 'myshop' ? 'browse' : 'myshop')}
              title="Manage your official storefront"
            >
              <IconStore size={15} />
              <span>My Shop</span>
              <span className="shop-verified-dot">●</span>
            </button>
          ) : (
            <button
              type="button"
              className="shop-tab-toggle shop-open-new-toggle"
              onClick={openShopModalForEdit}
              title="Open your own shop on Gather"
            >
              <IconPlus size={14} />
              <span>Open a Shop</span>
            </button>
          )}

          {/* My Orders Button */}
          <button
            type="button"
            className={`shop-tab-toggle ${activeTab === 'orders' ? 'active' : ''}`}
            onClick={() => setActiveTab(activeTab === 'orders' ? 'browse' : 'orders')}
          >
            <IconPackage size={15} />
            <span>My Orders</span>
            {orders.length > 0 && <span className="orders-count-badge">{orders.length}</span>}
          </button>

          {/* Cart Button */}
          <button
            type="button"
            className={`shop-cart-header-btn ${totalCartItemsCount > 0 ? 'has-items' : ''}`}
            onClick={() => {
              setCheckoutStep('cart')
              setIsCartOpen(true)
            }}
            title="Open Shopping Cart"
          >
            <span className="cart-btn-icon">
              <IconCart size={16} />
            </span>
            <span className="cart-btn-label">Cart</span>
            {totalCartItemsCount > 0 && (
              <span className="cart-pill-badge">{totalCartItemsCount}</span>
            )}
            {cartSubtotal > 0 && (
              <span className="cart-subtotal-pill">${cartSubtotal.toFixed(2)}</span>
            )}
          </button>
        </div>
      </div>

      {/* =========================================================
          VIEW 1: MY SHOP STOREFRONT & MERCHANT DASHBOARD (OWNER ONLY)
          ========================================================= */}
      {activeTab === 'myshop' && isShopOwner && userShop ? (
        <section className="myshop-section">
          {/* Shop Hero Storefront Banner */}
          <div
            className="myshop-hero-card"
            style={{
              background: userShop.coverUrl
                ? `url("${getMediaUrl(userShop.coverUrl)}") center/cover no-repeat`
                : userShop.bannerGradient || BANNER_PRESETS[0].css,
            }}
          >
            <div className="myshop-banner-overlay" />
            <input
              type="file"
              ref={directLogoInputRef}
              accept="image/*"
              style={{ display: 'none' }}
              onChange={e => handleUploadLogoFile(e, true)}
            />
            <input
              type="file"
              ref={directCoverInputRef}
              accept="image/*"
              style={{ display: 'none' }}
              onChange={e => handleUploadCoverFile(e, true)}
            />
            <button
              type="button"
              className="myshop-edit-cover-btn"
              onClick={() => directCoverInputRef.current?.click()}
              title="Change store cover banner"
              disabled={isUploadingCover}
            >
              <IconCamera size={14} />
              <span>{isUploadingCover ? 'Uploading…' : 'Edit Cover'}</span>
            </button>
            <div className="myshop-hero-inner">
              <div
                className="myshop-avatar-col"
                onClick={() => directLogoInputRef.current?.click()}
                title="Click to change store profile photo / logo"
              >
                <img
                  src={
                    userShop.logoUrl?.startsWith('http') || userShop.logoUrl?.startsWith('data:')
                      ? userShop.logoUrl
                      : getMediaUrl(userShop.logoUrl || LOGO_PRESETS[0].url)
                  }
                  alt={userShop.name}
                  className="myshop-logo-img"
                />
                <span className="myshop-logo-upload-overlay" title="Upload store logo">
                  <IconCamera size={20} />
                </span>
                <span className="myshop-verified-badge" title="Verified Merchant">
                  <IconShieldCheck size={16} />
                </span>
              </div>

              <div className="myshop-info-col">
                <div className="myshop-title-row">
                  <h2>{userShop.name}</h2>
                  <span className="myshop-category-chip">{userShop.category}</span>
                  <span className="myshop-status-chip">● {userShop.status.toUpperCase()}</span>
                </div>
                <p className="myshop-tagline">{userShop.tagline}</p>
                <div className="myshop-meta-row">
                  <span>
                    <IconStar size={13} /> <strong>{userShop.rating.toFixed(1)}</strong> rating
                  </span>
                  <span>•</span>
                  <span><strong>{myShopProducts.length}</strong> items listed</span>
                  <span>•</span>
                  <span>Owner: <strong>@{userShop.ownerUsername} (You)</strong></span>
                </div>
              </div>

              {/* Administrative Actions: STRICTLY FOR THE OWNER */}
              <div className="myshop-actions-col">
                <button
                  type="button"
                  className="button button-primary myshop-add-btn"
                  onClick={() => setIsAddProductModal(true)}
                >
                  <IconPlus size={15} />
                  <span>Add Product</span>
                </button>
                <button
                  type="button"
                  className="button button-secondary myshop-edit-btn"
                  onClick={openShopModalForEdit}
                >
                  <IconEdit size={14} />
                  <span>Edit Shop</span>
                </button>
              </div>
            </div>
          </div>

          {/* Merchant Navigation Subtabs */}
          <div className="merchant-subtabs-nav">
            <button
              type="button"
              className={`merchant-subtab-btn ${merchantSubTab === 'dashboard' ? 'active' : ''}`}
              onClick={() => setMerchantSubTab('dashboard')}
            >
              <IconTrendingUp size={15} />
              <span>Overview & Analytics</span>
            </button>
            <button
              type="button"
              className={`merchant-subtab-btn ${merchantSubTab === 'orders' ? 'active' : ''}`}
              onClick={() => setMerchantSubTab('orders')}
            >
              <IconPackage size={15} />
              <span>Customer Orders</span>
              {merchantOrders.length > 0 && (
                <span className="merchant-subtab-badge">{merchantOrders.length}</span>
              )}
            </button>
            <button
              type="button"
              className={`merchant-subtab-btn ${merchantSubTab === 'inventory' ? 'active' : ''}`}
              onClick={() => setMerchantSubTab('inventory')}
            >
              <IconGrid size={15} />
              <span>Inventory & Warehouses</span>
              <span className="merchant-subtab-badge secondary">{myShopProducts.length}</span>
            </button>
            <button
              type="button"
              className={`merchant-subtab-btn ${merchantSubTab === 'builder' ? 'active' : ''}`}
              onClick={() => setMerchantSubTab('builder')}
            >
              <IconPalette size={15} />
              <span>Store Builder & Themes</span>
            </button>
            <button
              type="button"
              className={`merchant-subtab-btn ${merchantSubTab === 'customers' ? 'active' : ''}`}
              onClick={() => setMerchantSubTab('customers')}
            >
              <IconUsers size={15} />
              <span>Customers & Segments</span>
            </button>
            <button
              type="button"
              className={`merchant-subtab-btn ${merchantSubTab === 'marketing' ? 'active' : ''}`}
              onClick={() => setMerchantSubTab('marketing')}
            >
              <IconMegaphone size={15} />
              <span>Marketing & Coupons</span>
              <span className="merchant-subtab-badge">{coupons.filter(c => c.isActive).length}</span>
            </button>
            <button
              type="button"
              className={`merchant-subtab-btn ${merchantSubTab === 'delivery' ? 'active' : ''}`}
              onClick={() => setMerchantSubTab('delivery')}
            >
              <IconTruck size={15} />
              <span>Couriers & Delivery</span>
            </button>
            <button
              type="button"
              className={`merchant-subtab-btn ${merchantSubTab === 'finance' ? 'active' : ''}`}
              onClick={() => setMerchantSubTab('finance')}
            >
              <IconCard size={15} />
              <span>Finances & Payouts</span>
            </button>
            <button
              type="button"
              className={`merchant-subtab-btn ${merchantSubTab === 'staff' ? 'active' : ''}`}
              onClick={() => setMerchantSubTab('staff')}
            >
              <IconShieldCheck size={15} />
              <span>Staff & Roles</span>
              <span className="merchant-subtab-badge secondary">{staffList.length}</span>
            </button>
            <button
              type="button"
              className={`merchant-subtab-btn ${merchantSubTab === 'apps' ? 'active' : ''}`}
              onClick={() => setMerchantSubTab('apps')}
            >
              <IconPackage size={15} />
              <span>App Store</span>
              <span className="merchant-subtab-badge">{installedApps.length}</span>
            </button>
            <button
              type="button"
              className={`merchant-subtab-btn ${merchantSubTab === 'developer' ? 'active' : ''}`}
              onClick={() => setMerchantSubTab('developer')}
            >
              <IconBolt size={15} />
              <span>Developer & Webhooks</span>
            </button>
            <button
              type="button"
              className={`merchant-subtab-btn ${merchantSubTab === 'loyalty' ? 'active' : ''}`}
              onClick={() => setMerchantSubTab('loyalty')}
            >
              <IconStar size={15} />
              <span>B2C Loyalty & VIP</span>
            </button>
            <button
              type="button"
              className={`merchant-subtab-btn ${merchantSubTab === 'subscription' ? 'active' : ''}`}
              onClick={() => setMerchantSubTab('subscription')}
            >
              <IconRocket size={15} />
              <span>SaaS Plan ({saasPlan.toUpperCase()})</span>
            </button>
            <button
              type="button"
              className={`merchant-subtab-btn ${merchantSubTab === 'settings' ? 'active' : ''}`}
              onClick={() => setMerchantSubTab('settings')}
            >
              <IconShieldCheck size={15} />
              <span>Policies & Info</span>
            </button>

            <button
              type="button"
              className="merchant-sync-btn"
              onClick={() => {
                fetchMerchantOrders()
                fetchMerchantAnalytics()
                fetchProducts()
              }}
              title="Click to sync and refresh customer orders and analytics"
            >
              <IconRefresh size={14} className={isLoadingMerchantOrders ? 'spin-anim' : ''} />
              <span>{isLoadingMerchantOrders ? 'Syncing…' : 'Sync Orders'}</span>
            </button>
          </div>

          {/* =========================================================
              SUB-TAB 1: MERCHANT DASHBOARD OVERVIEW & ANALYTICS
              ========================================================= */}
          {merchantSubTab === 'dashboard' && (
            <div className="merchant-dashboard-view">
              {/* Top Key Performance Indicators (KPIs) - Clickable Interactive Buttons */}
              <div className="merchant-kpi-grid">
                <button
                  type="button"
                  className="merchant-kpi-card kpi-revenue interactive-btn"
                  onClick={() => setKpiModal('revenue')}
                  title="Click to view sales and product revenue descriptions"
                >
                  <div className="kpi-icon-bubble bubble-emerald">
                    <IconDollar size={20} />
                  </div>
                  <div className="kpi-data">
                    <span className="kpi-label">Total Net Revenue</span>
                    <strong className="kpi-value">${merchantStats.totalRevenue.toFixed(2)}</strong>
                    <small className="kpi-helper">Net sales generated from your items</small>
                  </div>
                  <span className="kpi-card-action-pill">View Products →</span>
                </button>

                <button
                  type="button"
                  className="merchant-kpi-card kpi-orders interactive-btn"
                  onClick={() => setKpiModal('orders')}
                  title="Click to view all purchased products and descriptions"
                >
                  <div className="kpi-icon-bubble bubble-blue">
                    <IconPackage size={20} />
                  </div>
                  <div className="kpi-data">
                    <span className="kpi-label">Total Orders</span>
                    <strong className="kpi-value">{merchantStats.totalOrders}</strong>
                    <small className="kpi-helper">Customer purchases received</small>
                  </div>
                  <span className="kpi-card-action-pill">View Products →</span>
                </button>

                <button
                  type="button"
                  className="merchant-kpi-card kpi-processing interactive-btn"
                  onClick={() => setKpiModal('processing')}
                  title="Click to view products currently in processing & packing"
                >
                  <div className="kpi-icon-bubble bubble-amber">
                    <IconClock size={20} />
                  </div>
                  <div className="kpi-data">
                    <span className="kpi-label">In Processing (Packing)</span>
                    <strong className="kpi-value">{merchantStats.processingCount}</strong>
                    <small className="kpi-helper">Orders ready for dispatch</small>
                  </div>
                  <span className="kpi-card-action-pill">View Products →</span>
                </button>

                <button
                  type="button"
                  className="merchant-kpi-card kpi-transit interactive-btn"
                  onClick={() => setKpiModal('on_the_way')}
                  title="Click to view products currently on the way & in transit"
                >
                  <div className="kpi-icon-bubble bubble-sky">
                    <IconTruck size={20} />
                  </div>
                  <div className="kpi-data">
                    <span className="kpi-label">On the Way (In Transit)</span>
                    <strong className="kpi-value">{merchantStats.onTheWayCount}</strong>
                    <small className="kpi-helper">Packages with courier</small>
                  </div>
                  <span className="kpi-card-action-pill">View Products →</span>
                </button>

                <button
                  type="button"
                  className="merchant-kpi-card kpi-delivered interactive-btn"
                  onClick={() => setKpiModal('delivered')}
                  title="Click to view delivered products and descriptions"
                >
                  <div className="kpi-icon-bubble bubble-teal">
                    <IconCheckSuccess size={20} />
                  </div>
                  <div className="kpi-data">
                    <span className="kpi-label">Delivered & Complete</span>
                    <strong className="kpi-value">{merchantStats.deliveredCount}</strong>
                    <small className="kpi-helper">Completed handovers</small>
                  </div>
                  <span className="kpi-card-action-pill">View Products →</span>
                </button>

                <button
                  type="button"
                  className="merchant-kpi-card kpi-catalog interactive-btn"
                  onClick={() => setKpiModal('catalog')}
                  title="Click to view all active catalog items and full descriptions"
                >
                  <div className="kpi-icon-bubble bubble-violet">
                    <IconGrid size={20} />
                  </div>
                  <div className="kpi-data">
                    <span className="kpi-label">Active Store Catalog</span>
                    <strong className="kpi-value">{merchantStats.totalProducts}</strong>
                    <small className="kpi-helper">Products live on Gather</small>
                  </div>
                  <span className="kpi-card-action-pill">View Products →</span>
                </button>
              </div>

              {/* Recent Orders Overview Card */}
              <div className="merchant-recent-orders-card">
                <div className="recent-orders-header">
                  <div>
                    <h3>Recent Customer Orders ({merchantOrders.length})</h3>
                    <small>Latest transactions placed by Gather users for your products</small>
                  </div>
                  <button
                    type="button"
                    className="button button-secondary"
                    onClick={() => setMerchantSubTab('orders')}
                  >
                    View All Orders & Position Details →
                  </button>
                </div>

                {merchantOrders.length === 0 ? (
                  <div className="shop-empty-state" style={{ padding: '36px 20px' }}>
                    <span className="empty-icon">
                      <IconPackage size={40} />
                    </span>
                    <h4>No customer orders yet</h4>
                    <p>When Gather community members buy your items, your orders and payout analytics will appear here.</p>
                  </div>
                ) : (
                  <div className="recent-orders-table-wrapper">
                    <table className="merchant-table">
                      <thead>
                        <tr>
                          <th>Order Code</th>
                          <th>Date</th>
                          <th>Customer</th>
                          <th>Destination</th>
                          <th>Items</th>
                          <th>Your Earnings</th>
                          <th>Current Position</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {merchantOrders.slice(0, 5).map(o => (
                          <tr key={o.id}>
                            <td>
                              <strong className="order-code-pill">{o.orderCode}</strong>
                            </td>
                            <td>{o.createdAt}</td>
                            <td>
                              <strong>{o.shippingName}</strong>
                            </td>
                            <td>{o.shippingCity}</td>
                            <td>
                              <span className="item-count-chip">{o.items.reduce((s, it) => s + it.quantity, 0)} pcs</span>
                            </td>
                            <td>
                              <strong className="payout-highlight">${o.merchantSubtotal.toFixed(2)}</strong>
                            </td>
                            <td>
                              <span className={`order-status-badge status-${o.status.toLowerCase().replace(/\s+/g, '-')}`}>
                                {o.status === 'Processing' && <IconClock size={12} />}
                                {o.status === 'On the Way' && <IconTruck size={12} />}
                                {o.status === 'Delivered' && <IconCheckSuccess size={12} />}
                                <span>{o.status}</span>
                              </span>
                            </td>
                            <td>
                              <button
                                type="button"
                                className="button button-secondary table-action-btn"
                                onClick={() => setMerchantSubTab('orders')}
                              >
                                Manage
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Order Fulfillment Flow Explanation */}
              <div className="merchant-flow-card">
                <h4>Package Fulfillment & Position Guide</h4>
                <div className="flow-steps-grid">
                  <div className="flow-step-item">
                    <div className="flow-step-icon step-amber">
                      <IconClock size={18} />
                    </div>
                    <div>
                      <strong>1. Processing (Packing)</strong>
                      <p>Verify customer address & phone, pack items carefully with warranty slips.</p>
                    </div>
                  </div>

                  <div className="flow-step-item">
                    <div className="flow-step-icon step-blue">
                      <IconTruck size={18} />
                    </div>
                    <div>
                      <strong>2. On the Way (In Transit)</strong>
                      <p>Hand over to courier or shipping partner. Package is en route to customer city.</p>
                    </div>
                  </div>

                  <div className="flow-step-item">
                    <div className="flow-step-icon step-emerald">
                      <IconCheckSuccess size={18} />
                    </div>
                    <div>
                      <strong>3. Delivered (Completed)</strong>
                      <p>Customer receives parcel and completes payment. Order marked as finalized.</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* =========================================================
              SUB-TAB 2: CUSTOMER ORDERS MANAGEMENT & POSITION TRACKER
              ========================================================= */}
          {merchantSubTab === 'orders' && (
            <div className="merchant-orders-view">
              <div className="merchant-orders-top-bar">
                <div>
                  <h3>Customer Orders & Delivery Positions</h3>
                  <small>Manage package status, inspect payment details, and view customer shipping information</small>
                </div>

                <div className="merchant-order-search">
                  <IconSearch size={15} />
                  <input
                    type="text"
                    placeholder="Search by order code, customer name, city, or product..."
                    value={merchantOrderSearch}
                    onChange={e => setMerchantOrderSearch(e.target.value)}
                  />
                  {merchantOrderSearch && (
                    <button
                      type="button"
                      className="search-clear-btn"
                      onClick={() => setMerchantOrderSearch('')}
                    >
                      <IconClose size={12} />
                    </button>
                  )}
                </div>
              </div>

              {/* Status Filter Tabs */}
              <div className="merchant-order-filter-pills">
                <button
                  type="button"
                  className={`order-filter-pill ${merchantOrderStatusFilter === 'all' ? 'active' : ''}`}
                  onClick={() => setMerchantOrderStatusFilter('all')}
                >
                  All Orders ({merchantOrders.length})
                </button>
                <button
                  type="button"
                  className={`order-filter-pill pill-processing ${merchantOrderStatusFilter === 'Processing' ? 'active' : ''}`}
                  onClick={() => setMerchantOrderStatusFilter('Processing')}
                >
                  <IconClock size={13} />
                  <span>Processing ({merchantStats.processingCount})</span>
                </button>
                <button
                  type="button"
                  className={`order-filter-pill pill-transit ${merchantOrderStatusFilter === 'On the Way' ? 'active' : ''}`}
                  onClick={() => setMerchantOrderStatusFilter('On the Way')}
                >
                  <IconTruck size={13} />
                  <span>On the Way ({merchantStats.onTheWayCount})</span>
                </button>
                <button
                  type="button"
                  className={`order-filter-pill pill-delivered ${merchantOrderStatusFilter === 'Delivered' ? 'active' : ''}`}
                  onClick={() => setMerchantOrderStatusFilter('Delivered')}
                >
                  <IconCheckSuccess size={13} />
                  <span>Delivered ({merchantStats.deliveredCount})</span>
                </button>
              </div>

              {/* Orders List */}
              {filteredMerchantOrders.length === 0 ? (
                <div className="shop-empty-state">
                  <span className="empty-icon">
                    <IconPackage size={44} />
                  </span>
                  <h3>No customer orders found</h3>
                  <p>
                    {merchantOrderSearch
                      ? 'No orders matched your search query. Try clearing your filters.'
                      : 'There are no customer orders in this delivery position right now.'}
                  </p>
                  {(merchantOrderSearch || merchantOrderStatusFilter !== 'all') && (
                    <button
                      type="button"
                      className="button button-secondary"
                      onClick={() => {
                        setMerchantOrderSearch('')
                        setMerchantOrderStatusFilter('all')
                      }}
                    >
                      Reset Filters
                    </button>
                  )}
                </div>
              ) : (
                <div className="merchant-orders-list">
                  {filteredMerchantOrders.map((order: MerchantOrder) => (
                    <div key={order.id} className="merchant-order-card">
                      {/* Order Card Header */}
                      <div className="merchant-order-card-header">
                        <div className="header-left">
                          <strong className="merchant-order-code">{order.orderCode}</strong>
                          <span className="merchant-order-date">Placed on {order.createdAt}</span>
                        </div>

                        <div className="header-right">
                          {/* Order Position Badge */}
                          <div className={`order-status-badge status-${order.status.toLowerCase().replace(/\s+/g, '-')}`}>
                            {order.status === 'Processing' && <IconClock size={14} />}
                            {order.status === 'On the Way' && <IconTruck size={14} />}
                            {order.status === 'Delivered' && <IconCheckSuccess size={14} />}
                            <span>Position: {order.status}</span>
                          </div>

                          {/* Order Position Controller Dropdown */}
                          <div className="order-position-controller">
                            <span className="position-label">Update Position:</span>
                            <select
                              value={order.status}
                              disabled={updatingOrderId === order.id}
                              onChange={e => handleUpdateOrderStatus(order.id, e.target.value)}
                              className={`order-status-select select-${order.status.toLowerCase().replace(/\s+/g, '-')}`}
                            >
                              <option value="Processing">Processing (Packing)</option>
                              <option value="On the Way">On the Way (In Transit)</option>
                              <option value="Delivered">Delivered (Completed)</option>
                            </select>
                            {updatingOrderId === order.id && (
                              <span className="updating-spinner" title="Updating position...">●</span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Visual Order Position Lifecycle Stepper */}
                      <div className="order-position-stepper">
                        <div
                          className={`stepper-step ${order.status === 'Processing' || order.status === 'On the Way' || order.status === 'Delivered' ? 'active' : ''} ${order.status === 'On the Way' || order.status === 'Delivered' ? 'completed' : ''}`}
                          onClick={() => handleUpdateOrderStatus(order.id, 'Processing')}
                          title="Click to set position to Processing"
                        >
                          <div className="stepper-dot">
                            {order.status === 'On the Way' || order.status === 'Delivered' ? <IconCheckSuccess size={12} /> : '1'}
                          </div>
                          <div className="stepper-label">
                            <strong>Processing</strong>
                            <span>Packing & Verification</span>
                          </div>
                        </div>

                        <div className={`stepper-connector ${order.status === 'On the Way' || order.status === 'Delivered' ? 'filled' : ''}`} />

                        <div
                          className={`stepper-step ${order.status === 'On the Way' || order.status === 'Delivered' ? 'active' : ''} ${order.status === 'Delivered' ? 'completed' : ''}`}
                          onClick={() => handleUpdateOrderStatus(order.id, 'On the Way')}
                          title="Click to set position to On the Way"
                        >
                          <div className="stepper-dot">
                            {order.status === 'Delivered' ? <IconCheckSuccess size={12} /> : '2'}
                          </div>
                          <div className="stepper-label">
                            <strong>On the Way</strong>
                            <span>Courier In Transit</span>
                          </div>
                        </div>

                        <div className={`stepper-connector ${order.status === 'Delivered' ? 'filled' : ''}`} />

                        <div
                          className={`stepper-step ${order.status === 'Delivered' ? 'active completed' : ''}`}
                          onClick={() => handleUpdateOrderStatus(order.id, 'Delivered')}
                          title="Click to set position to Delivered"
                        >
                          <div className="stepper-dot">
                            {order.status === 'Delivered' ? <IconCheckSuccess size={12} /> : '3'}
                          </div>
                          <div className="stepper-label">
                            <strong>Delivered</strong>
                            <span>Customer Handover</span>
                          </div>
                        </div>
                      </div>

                      {/* Information Grid: Customer Shipping, Payment, Financials */}
                      <div className="merchant-order-info-grid">
                        <div className="info-block">
                          <span className="info-block-label">
                            <IconPin size={13} />
                            <span>Customer & Delivery Details</span>
                          </span>
                          <strong className="customer-name">{order.shippingName}</strong>
                          <span className="customer-contact">Phone: {order.shippingPhone}</span>
                          <span className="customer-address">
                            Address: {order.shippingAddress}, {order.shippingCity}
                          </span>
                        </div>

                        <div className="info-block">
                          <span className="info-block-label">
                            <IconCard size={13} />
                            <span>Payment & Transaction</span>
                          </span>
                          <strong>Payment Method: {order.paymentMethod}</strong>
                          <span className="payment-status-chip">
                            {order.paymentMethod.toLowerCase().includes('cash')
                              ? '● Due on Delivery'
                              : '● Paid Online'}
                          </span>
                          <span className="total-order-label">Total Customer Bill: ${order.totalAmount.toFixed(2)}</span>
                        </div>

                        <div className="info-block earnings-block">
                          <span className="info-block-label">
                            <IconDollar size={13} />
                            <span>Your Store Earnings</span>
                          </span>
                          <strong className="merchant-payout-value">${order.merchantSubtotal.toFixed(2)}</strong>
                          <small className="payout-note">Payout for products fulfilled by your shop</small>
                        </div>
                      </div>

                      {/* Products Ordered Breakdown */}
                      <div className="merchant-order-items-section">
                        <span className="items-heading">Products Ordered from Your Store:</span>
                        <div className="merchant-items-grid">
                          {order.items.map((item: MerchantOrderItem, idx: number) => (
                            <div key={idx} className="merchant-item-row">
                              <img
                                src={item.imageUrl || 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=700'}
                                alt={item.productName}
                                className="item-thumbnail"
                              />
                              <div className="item-main-info">
                                <strong className="item-title">{item.productName}</strong>
                                <span className="item-qty-tag">Quantity: <strong>{item.quantity}</strong></span>
                                {(item.description || getProductDescription(item.productId)) && (
                                  <p className="merchant-item-desc-text">
                                    {item.description || getProductDescription(item.productId)}
                                  </p>
                                )}
                              </div>
                              <div className="item-pricing">
                                <span className="item-unit-price">${item.price.toFixed(2)} each</span>
                                <strong className="item-line-total">${(item.price * item.quantity).toFixed(2)}</strong>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Quick Status Advance Actions & Document Generator */}
                      <div className="merchant-order-actions-bar">
                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                          <button
                            type="button"
                            className="button button-secondary"
                            style={{ padding: '6px 12px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                            onClick={() => setActiveInvoiceOrder(order)}
                          >
                            <IconPackage size={14} /> Print Invoice (PDF)
                          </button>
                          <button
                            type="button"
                            className="button button-secondary"
                            style={{ padding: '6px 12px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                            onClick={() =>
                              setActiveTrackingOrder({
                                orderCode: order.orderCode,
                                courierName: 'Steadfast Courier',
                                trackingId: `TRK-${order.id}9482`,
                                status: order.status,
                                destinationCity: order.shippingCity,
                              })
                            }
                          >
                            <IconTruck size={14} /> Courier Tracking
                          </button>
                        </div>

                        {order.status === 'Processing' && (
                          <button
                            type="button"
                            className="button button-primary advance-status-btn"
                            disabled={updatingOrderId === order.id}
                            onClick={() => handleUpdateOrderStatus(order.id, 'On the Way')}
                          >
                            <IconTruck size={15} />
                            <span>Dispatch & Mark On the Way →</span>
                          </button>
                        )}
                        {order.status === 'On the Way' && (
                          <button
                            type="button"
                            className="button button-primary advance-status-btn btn-delivered"
                            disabled={updatingOrderId === order.id}
                            onClick={() => handleUpdateOrderStatus(order.id, 'Delivered')}
                          >
                            <IconCheckSuccess size={15} />
                            <span>Confirm Delivery to Customer</span>
                          </button>
                        )}
                        {order.status === 'Delivered' && (
                          <span className="delivery-completed-tag">
                            <IconCheckSuccess size={14} />
                            <span>Order Fully Fulfilled & Closed</span>
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* =========================================================
              SUB-TAB 3: STORE INVENTORY & CATALOG
              ========================================================= */}
          {merchantSubTab === 'inventory' && (
            <div className="merchant-inventory-view">
              <div className="myshop-products-header">
                <div>
                  <h3>Products in Your Store ({myShopProducts.length})</h3>
                  <small>Items live and purchasable by all Gather community members</small>
                </div>
                <button
                  type="button"
                  className="button button-primary"
                  onClick={() => setIsAddProductModal(true)}
                >
                  <IconPlus size={15} /> Add New Product
                </button>
              </div>

              {myShopProducts.length === 0 ? (
                <div className="shop-empty-state myshop-empty">
                  <span className="empty-icon">
                    <IconPackage size={44} />
                  </span>
                  <h3>No products listed yet</h3>
                  <p>Your shop is live on Gather! Add your first item to start selling to community members.</p>
                  <button
                    type="button"
                    className="button button-primary"
                    onClick={() => setIsAddProductModal(true)}
                  >
                    <IconPlus size={15} /> Add Your First Product
                  </button>
                </div>
              ) : (
                <div className="shop-products-grid myshop-grid">
                  {myShopProducts.map(product => (
                    <div key={product.id} className="product-card">
                      <div className="product-image-container">
                        <img src={product.image} alt={product.name} className="product-image" loading="lazy" />
                        <span className="product-badge">Your Store</span>
                        <span className="product-category-tag">{product.category}</span>
                      </div>

                      <div className="product-details">
                        <div className="product-rating-row">
                          <span className="star-icon">
                            <IconStar size={13} />
                          </span>
                          <strong className="rating-score">{product.rating}</strong>
                          <small className="reviews-count">({product.reviewsCount})</small>
                        </div>

                        <h3 className="product-title" title={product.name}>
                          {product.name}
                        </h3>
                        <p className="product-description">{product.description}</p>

                        <div className="product-price-row">
                          <div className="price-block">
                            <span className="current-price">${product.price}</span>
                            {product.originalPrice && (
                              <span className="original-price">${product.originalPrice}</span>
                            )}
                          </div>
                          <span className="free-shipping-tag">In Stock</span>
                        </div>

                        <div className="product-actions-row" style={{ display: 'flex', gap: '8px' }}>
                          <button
                            type="button"
                            className="button button-secondary"
                            style={{ flex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                            onClick={() => openEditProductModal(product)}
                          >
                            <IconEdit size={14} />
                            <span>Edit Details</span>
                          </button>
                          <button
                            type="button"
                            className="button button-secondary"
                            style={{ color: '#ef4444', padding: '0 12px' }}
                            onClick={() => handleDeleteProduct(product.id)}
                            title="Delete Product"
                          >
                            <IconTrash size={14} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* =========================================================
              SUB-TAB 4: STORE INFO, POLICIES & STORY
              ========================================================= */}
          {merchantSubTab === 'settings' && (
            <div className="merchant-settings-view">
              <div className="myshop-details-grid">
                <div className="myshop-detail-card">
                  <span className="detail-label">Business Email</span>
                  <strong>{userShop.email || 'N/A'}</strong>
                </div>
                <div className="myshop-detail-card">
                  <span className="detail-label">Helpline Phone</span>
                  <strong>{userShop.phone || 'N/A'}</strong>
                </div>
                <div className="myshop-detail-card">
                  <span className="detail-label">Location / City</span>
                  <strong>{userShop.city}, {userShop.address || 'Central'}</strong>
                </div>
                <div className="myshop-detail-card">
                  <span className="detail-label">Return Policy</span>
                  <strong>{userShop.returnPolicy}</strong>
                </div>
              </div>

              {userShop.description && (
                <div className="myshop-story-box">
                  <h4>About This Store</h4>
                  <p>{userShop.description}</p>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '12px' }}>
                <button
                  type="button"
                  className="button button-primary"
                  onClick={openShopModalForEdit}
                >
                  <IconEdit size={15} /> Edit Store Info & Theme
                </button>
              </div>
            </div>
          )}

          {/* =========================================================
              SUB-TAB 5: STORE BUILDER & VISUAL THEMES
              ========================================================= */}
          {merchantSubTab === 'builder' && (
            <div className="merchant-settings-view">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
                <div>
                  <h3 style={{ fontSize: '18px', fontWeight: 800, margin: 0 }}>Storefront Builder & Visual Themes</h3>
                  <small style={{ color: 'var(--muted)' }}>Customize your store layout, hero banners, brand sections, and gather.shop domain</small>
                </div>
                <button
                  type="button"
                  className="button button-primary"
                  onClick={() => setShowStoreBuilderModal(true)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}
                >
                  <IconPalette size={14} /> Open Visual Editor
                </button>
              </div>

              <div className="myshop-details-grid">
                <div className="myshop-detail-card">
                  <span className="detail-label">Active Shopify Theme</span>
                  <strong style={{ textTransform: 'capitalize' }}>
                    {storeThemeConfig.themeId === 'dawn' ? 'Dawn (Clean Minimalist)' :
                     storeThemeConfig.themeId === 'obsidian' ? 'Midnight Obsidian (Dark Luxury)' :
                     storeThemeConfig.themeId === 'cyber' ? 'Cyberpunk Neon (Vibrant Tech)' :
                     'Emerald Prestige (Botanical Elegance)'}
                  </strong>
                </div>
                <div className="myshop-detail-card">
                  <span className="detail-label">Custom Subdomain</span>
                  <strong>https://{storeThemeConfig.subdomain}.gather.shop</strong>
                </div>
                <div className="myshop-detail-card">
                  <span className="detail-label">Announcement Bar</span>
                  <strong>{storeThemeConfig.announcementBar.enabled ? 'Enabled (Top Header)' : 'Disabled'}</strong>
                </div>
                <div className="myshop-detail-card">
                  <span className="detail-label">Active Visual Sections</span>
                  <strong>
                    {[
                      storeThemeConfig.sections.featuredCollection && 'Featured Collection',
                      storeThemeConfig.sections.brandStory && 'Brand Story',
                      storeThemeConfig.sections.testimonials && 'Reviews',
                      storeThemeConfig.sections.newsletter && 'Newsletter',
                    ].filter(Boolean).join(' • ')}
                  </strong>
                </div>
              </div>

              <div style={{ marginTop: '20px', padding: '24px', background: 'var(--paper)', border: '1px solid var(--line)', borderRadius: '16px' }}>
                <h4 style={{ margin: '0 0 10px 0', fontSize: '15px' }}>Live Storefront Hero Preview</h4>
                <div style={{ padding: '30px', borderRadius: '14px', background: `linear-gradient(rgba(0,0,0,0.65), rgba(0,0,0,0.65)), url(${storeThemeConfig.heroBanner.bgUrl}) center/cover`, color: '#ffffff', textAlign: 'center' }}>
                  <h2 style={{ fontSize: '24px', fontWeight: 800, margin: '0 0 8px 0' }}>{storeThemeConfig.heroBanner.heading}</h2>
                  <p style={{ margin: '0 0 16px 0', opacity: 0.9, maxWidth: '600px', marginInline: 'auto' }}>{storeThemeConfig.heroBanner.subheading}</p>
                  <button type="button" className="button button-primary" style={{ padding: '8px 20px', borderRadius: '24px' }}>
                    {storeThemeConfig.heroBanner.ctaText} →
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* =========================================================
              SUB-TAB 6: CUSTOMERS & SEGMENTATION
              ========================================================= */}
          {merchantSubTab === 'customers' && (
            <div className="merchant-settings-view">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
                <div>
                  <h3 style={{ fontSize: '18px', fontWeight: 800, margin: 0 }}>Customer Directory & Segments</h3>
                  <small style={{ color: 'var(--muted)' }}>Track lifetime value (LTV), repeat purchasers, and VIP consumer cohorts</small>
                </div>
              </div>

              <div className="merchant-kpi-grid" style={{ marginBottom: '20px' }}>
                <div className="merchant-kpi-card" style={{ padding: '16px' }}>
                  <span className="kpi-label">VIP Shoppers</span>
                  <strong className="kpi-value">4 Shoppers</strong>
                  <small className="kpi-helper">Spent &gt; $500 total</small>
                </div>
                <div className="merchant-kpi-card" style={{ padding: '16px' }}>
                  <span className="kpi-label">Repeat Buyers</span>
                  <strong className="kpi-value">9 Shoppers</strong>
                  <small className="kpi-helper">2+ completed purchases</small>
                </div>
                <div className="merchant-kpi-card" style={{ padding: '16px' }}>
                  <span className="kpi-label">New Customers</span>
                  <strong className="kpi-value">18 Shoppers</strong>
                  <small className="kpi-helper">First order this month</small>
                </div>
                <div className="merchant-kpi-card" style={{ padding: '16px' }}>
                  <span className="kpi-label">Average LTV</span>
                  <strong className="kpi-value">$184.20</strong>
                  <small className="kpi-helper">Per customer lifetime</small>
                </div>
              </div>

              <div className="recent-orders-table-wrapper">
                <table className="merchant-table">
                  <thead>
                    <tr>
                      <th>Customer Name</th>
                      <th>Email / Contact</th>
                      <th>Segment</th>
                      <th>Total Orders</th>
                      <th>Lifetime Spent (LTV)</th>
                      <th>Last Purchase</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td><strong>Sarah Jenkins</strong></td>
                      <td>sarah.j@gmail.com</td>
                      <td><span className="merchant-subtab-badge" style={{ background: '#fef3c7', color: '#b45309' }}>VIP Shopper</span></td>
                      <td>6 orders</td>
                      <td><strong style={{ color: '#10b981' }}>$640.00</strong></td>
                      <td>Yesterday</td>
                    </tr>
                    <tr>
                      <td><strong>David Chen</strong></td>
                      <td>d.chen@techmail.com</td>
                      <td><span className="merchant-subtab-badge" style={{ background: '#eff6ff', color: '#1d4ed8' }}>Repeat Buyer</span></td>
                      <td>3 orders</td>
                      <td><strong style={{ color: '#10b981' }}>$320.50</strong></td>
                      <td>3 days ago</td>
                    </tr>
                    <tr>
                      <td><strong>Emma Watson</strong></td>
                      <td>emma.w@outlook.com</td>
                      <td><span className="merchant-subtab-badge" style={{ background: '#ecfdf5', color: '#047857' }}>New Customer</span></td>
                      <td>1 order</td>
                      <td><strong style={{ color: '#10b981' }}>$89.99</strong></td>
                      <td>Today</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* =========================================================
              SUB-TAB 7: MARKETING & PROMOTIONS
              ========================================================= */}
          {merchantSubTab === 'marketing' && (
            <div className="merchant-settings-view">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
                <div>
                  <h3 style={{ fontSize: '18px', fontWeight: 800, margin: 0 }}>Marketing, Coupons & Flash Sales</h3>
                  <small style={{ color: 'var(--muted)' }}>Drive sales with promo codes, seasonal flash sale timers, and customer newsletters</small>
                </div>
                <button
                  type="button"
                  className="button button-primary"
                  onClick={() => setShowMarketingModal(true)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}
                >
                  <IconMegaphone size={14} /> Open Marketing Suite
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px', marginBottom: '24px' }}>
                {coupons.map(coupon => (
                  <div key={coupon.id} style={{ padding: '16px', background: 'var(--paper)', border: '1px solid var(--line)', borderRadius: '16px', position: 'relative' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                      <span style={{ fontSize: '16px', fontWeight: 800, letterSpacing: '0.05em', color: '#2563eb' }}>{coupon.code}</span>
                      <span style={{ fontSize: '11px', fontWeight: 700, padding: '2px 8px', borderRadius: '12px', background: coupon.isActive ? '#ecfdf5' : '#fef2f2', color: coupon.isActive ? '#059669' : '#dc2626' }}>
                        {coupon.isActive ? '● Active' : '● Paused'}
                      </span>
                    </div>
                    <div style={{ fontSize: '13px', color: 'var(--ink)' }}>
                      <strong>{coupon.discountType === 'percentage' ? `${coupon.value}% OFF` : `$${coupon.value} FLAT OFF`}</strong> on orders over ${coupon.minSpend}
                    </div>
                  </div>
                ))}
              </div>

              <div style={{ padding: '20px', background: 'var(--paper)', border: '1px solid var(--line)', borderRadius: '16px' }}>
                <h4 style={{ margin: '0 0 8px 0', fontSize: '15px' }}>24-Hour Flash Sale Countdown Timer</h4>
                <p style={{ margin: '0 0 12px 0', fontSize: '13px', color: 'var(--muted)' }}>Active on store banner: Ends in 14 hours, 28 minutes. 15% storewide markdown.</p>
                <button
                  type="button"
                  className="button button-secondary"
                  onClick={() => setShowMarketingModal(true)}
                >
                  Configure Flash Sale & Email Broadcast →
                </button>
              </div>
            </div>
          )}

          {/* =========================================================
              SUB-TAB 8: COURIERS & DELIVERY
              ========================================================= */}
          {merchantSubTab === 'delivery' && (
            <div className="merchant-settings-view">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <h3 style={{ fontSize: '18px', fontWeight: 800, margin: 0 }}>Courier Service API &amp; Real-Time Webhooks</h3>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '2px 8px',
                        borderRadius: '9999px',
                        fontSize: '11px',
                        fontWeight: 700,
                        background: '#eff6ff',
                        color: '#1d4ed8',
                        border: '1px solid #bfdbfe',
                      }}
                    >
                      <IconShieldCheck size={12} /> Owner Only
                    </span>
                  </div>
                  <small style={{ color: 'var(--muted)' }}>Only you (the shop owner) can view and configure courier APIs &amp; webhooks for your shop</small>
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="button button-primary"
                    onClick={() => setShowAddCourierModal(true)}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                  >
                    <IconPlus size={14} /> Add Courier API / Webhook
                  </button>
                  <button
                    type="button"
                    className="button button-secondary"
                    onClick={() => setActiveTrackingOrder({
                      orderCode: merchantOrders[0]?.orderCode || 'ORD-LIVE-771',
                      courierName: merchantCouriers[0]?.provider_name || 'Steadfast Courier',
                      status: merchantOrders[0]?.status || 'In Transit',
                      destinationCity: merchantOrders[0]?.shippingCity || 'Dhaka',
                    })}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                  >
                    <IconTruck size={14} /> View Live Tracking
                  </button>
                </div>
              </div>

              {loadingCouriers ? (
                <p style={{ color: 'var(--muted)', fontSize: '13px' }}>Loading courier integrations...</p>
              ) : merchantCouriers.length === 0 ? (
                <div style={{ padding: '28px', textAlign: 'center', background: 'var(--paper)', border: '1px dashed var(--line)', borderRadius: '16px', marginBottom: '20px' }}>
                  <IconTruck size={28} />
                  <h4 style={{ margin: '10px 0 4px', fontSize: '15px', fontWeight: 700 }}>No Courier Services Connected Yet</h4>
                  <p style={{ margin: '0 0 14px', fontSize: '12.5px', color: 'var(--muted)' }}>
                    Add Steadfast, Pathao, RedX, DHL, or any custom courier API &amp; webhook to enable real-time parcel tracking.
                  </p>
                  <button
                    type="button"
                    className="button button-primary"
                    onClick={() => setShowAddCourierModal(true)}
                  >
                    + Connect Courier Service
                  </button>
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '16px', marginBottom: '22px' }}>
                  {merchantCouriers.map(courier => (
                    <div
                      key={courier.id}
                      style={{
                        padding: '16px',
                        background: 'var(--paper)',
                        border: '1px solid var(--line)',
                        borderRadius: '16px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '10px',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                        <div>
                          <strong style={{ fontSize: '15px' }}>{courier.provider_name}</strong>
                          <span
                            style={{
                              marginLeft: '8px',
                              fontSize: '10.5px',
                              fontWeight: 700,
                              padding: '2px 7px',
                              borderRadius: '6px',
                              background: '#eff6ff',
                              color: '#1d4ed8',
                              textTransform: 'uppercase',
                            }}
                          >
                            {courier.integration_type === 'both' ? 'API + Webhook' : courier.integration_type}
                          </span>
                        </div>
                        <span
                          style={{
                            fontSize: '11px',
                            fontWeight: 700,
                            padding: '2px 8px',
                            borderRadius: '12px',
                            background: courier.is_active ? '#ecfdf5' : '#fef2f2',
                            color: courier.is_active ? '#059669' : '#dc2626',
                          }}
                        >
                          {courier.is_active ? 'Active' : 'Paused'}
                        </span>
                      </div>

                      {courier.api_base_url && (
                        <div style={{ fontSize: '11.5px', color: 'var(--muted)', wordBreak: 'break-all' }}>
                          <strong>API URL:</strong> {courier.api_base_url}
                          {courier.api_key_masked && (
                            <span style={{ display: 'block' }}><strong>API Key:</strong> <code>{courier.api_key_masked}</code></span>
                          )}
                        </div>
                      )}

                      {courier.outbound_webhook_url && (
                        <div style={{ fontSize: '11.5px', color: 'var(--muted)', wordBreak: 'break-all' }}>
                          <strong>Shop Courier Webhook:</strong>{' '}
                          <code style={{ color: '#0f172a' }}>{courier.outbound_webhook_url}</code>
                        </div>
                      )}

                      <div style={{ padding: '8px 10px', borderRadius: '10px', background: 'var(--bg)', border: '1px solid var(--line)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                          <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--muted)' }}>Inbound Real-Time Webhook URL</span>
                          <button
                            type="button"
                            className="button button-secondary"
                            style={{ padding: '2px 8px', fontSize: '11px' }}
                            onClick={() => {
                              navigator.clipboard?.writeText(courier.inbound_webhook_url)
                              setCopiedWebhookId(courier.id)
                              setTimeout(() => setCopiedWebhookId(null), 2000)
                            }}
                          >
                            {copiedWebhookId === courier.id ? 'Copied!' : 'Copy URL'}
                          </button>
                        </div>
                        <code style={{ fontSize: '11px', color: '#2563eb', wordBreak: 'break-all' }}>
                          {courier.inbound_webhook_url}
                        </code>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', marginTop: 'auto' }}>
                        <small style={{ fontSize: '11px', color: 'var(--muted)' }}>
                          {courier.last_synced_at
                            ? `Synced: ${new Date(courier.last_synced_at).toLocaleString()}`
                            : 'Ready for webhook events'}
                        </small>
                        <div style={{ display: 'flex', gap: '6px' }}>
                          <button
                            type="button"
                            className="button button-secondary"
                            style={{ padding: '4px 10px', fontSize: '11.5px' }}
                            onClick={async () => {
                              if (!token) return
                              try {
                                const updated = await api.testMerchantCourier(token, courier.id)
                                setMerchantCouriers(prev => prev.map(c => (c.id === updated.id ? updated : c)))
                              } catch {}
                            }}
                          >
                            Test Sync
                          </button>
                          <button
                            type="button"
                            className="button button-secondary"
                            style={{ padding: '4px 10px', fontSize: '11.5px' }}
                            onClick={async () => {
                              if (!token) return
                              try {
                                const updated = await api.updateMerchantCourier(token, courier.id, { is_active: !courier.is_active })
                                setMerchantCouriers(prev => prev.map(c => (c.id === updated.id ? updated : c)))
                              } catch {}
                            }}
                          >
                            {courier.is_active ? 'Pause' : 'Activate'}
                          </button>
                          <button
                            type="button"
                            className="button button-secondary"
                            style={{ padding: '4px 10px', fontSize: '11.5px', color: '#dc2626' }}
                            onClick={async () => {
                              if (!token) return
                              try {
                                await api.deleteMerchantCourier(token, courier.id)
                                setMerchantCouriers(prev => prev.filter(c => c.id !== courier.id))
                              } catch {}
                            }}
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Live Order Tracking Dispatch / Webhook Simulator */}
              {merchantOrders.length > 0 && (
                <div style={{ padding: '18px', background: 'var(--paper)', border: '1px solid var(--line)', borderRadius: '16px' }}>
                  <h4 style={{ margin: '0 0 6px', fontSize: '15px', fontWeight: 700 }}>Dispatch &amp; Real-Time Tracking Update</h4>
                  <p style={{ margin: '0 0 12px', fontSize: '12px', color: 'var(--muted)' }}>
                    Assign a courier &amp; tracking ID to an order or push a live transit checkpoint (customers see updates immediately).
                  </p>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '10px', alignItems: 'end' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, marginBottom: '4px' }}>Order</label>
                      <select
                        className="shop-select-field"
                        value={pushOrderId || String(merchantOrders[0].id)}
                        onChange={e => setPushOrderId(e.target.value)}
                      >
                        {merchantOrders.map(o => (
                          <option key={o.id} value={String(o.id)}>
                            {o.orderCode} ({o.shippingCity})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, marginBottom: '4px' }}>Courier Service</label>
                      <select
                        className="shop-select-field"
                        value={pushCourierName || merchantCouriers[0]?.provider_name || 'Steadfast Courier'}
                        onChange={e => setPushCourierName(e.target.value)}
                      >
                        {merchantCouriers.map(c => (
                          <option key={c.id} value={c.provider_name}>{c.provider_name}</option>
                        ))}
                        {merchantCouriers.length === 0 && (
                          <>
                            <option value="Steadfast Courier">Steadfast Courier</option>
                            <option value="Pathao Courier">Pathao Courier</option>
                            <option value="RedX Logistics">RedX Logistics</option>
                          </>
                        )}
                      </select>
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, marginBottom: '4px' }}>Tracking ID</label>
                      <input
                        type="text"
                        placeholder="e.g. TRK-882910"
                        value={pushTrackingId}
                        onChange={e => setPushTrackingId(e.target.value)}
                        style={{ width: '100%', padding: '8px 10px', borderRadius: '10px', border: '1px solid var(--line)', background: 'var(--bg)' }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, marginBottom: '4px' }}>Live Status</label>
                      <select
                        className="shop-select-field"
                        value={pushStatus}
                        onChange={e => setPushStatus(e.target.value)}
                      >
                        <option value="Picked Up">Picked Up</option>
                        <option value="In Transit">In Transit</option>
                        <option value="On the Way">On the Way</option>
                        <option value="Out for Delivery">Out for Delivery</option>
                        <option value="Delivered">Delivered</option>
                      </select>
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, marginBottom: '4px' }}>Hub / Location</label>
                      <input
                        type="text"
                        placeholder="e.g. Dhaka Hub"
                        value={pushLocation}
                        onChange={e => setPushLocation(e.target.value)}
                        style={{ width: '100%', padding: '8px 10px', borderRadius: '10px', border: '1px solid var(--line)', background: 'var(--bg)' }}
                      />
                    </div>
                    <button
                      type="button"
                      className="button button-primary"
                      disabled={pushingTracking}
                      onClick={async () => {
                        if (!token) return
                        const targetOrderId = Number(pushOrderId || merchantOrders[0].id)
                        const targetOrder = merchantOrders.find(o => o.id === targetOrderId)
                        if (!targetOrder) return
                        const courier = pushCourierName || merchantCouriers[0]?.provider_name || 'Steadfast Courier'
                        const trk = pushTrackingId.trim() || `TRK-${targetOrder.id.toString().padStart(6, '0')}`
                        setPushingTracking(true)
                        try {
                          await api.pushMerchantOrderTracking(token, targetOrder.id, {
                            courier_name: courier,
                            tracking_id: trk,
                            status: pushStatus,
                            location: pushLocation.trim() || undefined,
                          })
                          await fetchMerchantOrders()
                          setActiveTrackingOrder({
                            orderCode: targetOrder.orderCode,
                            courierName: courier,
                            trackingId: trk,
                            status: pushStatus,
                            destinationCity: targetOrder.shippingCity,
                          })
                        } catch (err: any) {
                          alert(err.message || 'Could not update tracking.')
                        } finally {
                          setPushingTracking(false)
                        }
                      }}
                    >
                      {pushingTracking ? 'Updating...' : 'Push Live Update'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* =========================================================
              SUB-TAB 9: FINANCES & PAYOUTS
              ========================================================= */}
          {merchantSubTab === 'finance' && (
            <div className="merchant-settings-view">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
                <div>
                  <h3 style={{ fontSize: '18px', fontWeight: 800, margin: 0 }}>Finances, Ledger & Merchant Payouts</h3>
                  <small style={{ color: 'var(--muted)' }}>Request direct withdrawal of your store earnings to your bank account or MFS</small>
                </div>
                <button
                  type="button"
                  className="button button-primary"
                  onClick={() => setShowFinanceModal(true)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}
                >
                  <IconCard size={14} /> Request Payout / View Ledger
                </button>
              </div>

              <div className="merchant-kpi-grid" style={{ marginBottom: '20px' }}>
                <div className="merchant-kpi-card" style={{ padding: '16px' }}>
                  <span className="kpi-label">Available for Payout</span>
                  <strong className="kpi-value" style={{ color: '#10b981' }}>${merchantStats.totalRevenue.toFixed(2)}</strong>
                  <small className="kpi-helper">Cleared & ready for transfer</small>
                </div>
                <div className="merchant-kpi-card" style={{ padding: '16px' }}>
                  <span className="kpi-label">Escrow / Pending</span>
                  <strong className="kpi-value" style={{ color: '#f59e0b' }}>$1,280.00</strong>
                  <small className="kpi-helper">Orders currently in transit</small>
                </div>
                <div className="merchant-kpi-card" style={{ padding: '16px' }}>
                  <span className="kpi-label">Settlement Cadence</span>
                  <strong className="kpi-value">T+2 Daily</strong>
                  <small className="kpi-helper">Automatic bank deposit</small>
                </div>
              </div>
            </div>
          )}

          {/* =========================================================
              SUB-TAB 10: STAFF & ROLES
              ========================================================= */}
          {merchantSubTab === 'staff' && (
            <div className="merchant-settings-view">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
                <div>
                  <h3 style={{ fontSize: '18px', fontWeight: 800, margin: 0 }}>Store Team & Collaborator Roles</h3>
                  <small style={{ color: 'var(--muted)' }}>Manage store permissions for owners, managers, fulfillment specialists, and support agents</small>
                </div>
                <button
                  type="button"
                  className="button button-primary"
                  onClick={() => setShowStaffModal(true)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}
                >
                  <IconShieldCheck size={14} /> Invite & Manage Staff
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px' }}>
                {staffList.map(member => (
                  <div key={member.id} style={{ padding: '16px', background: 'var(--paper)', border: '1px solid var(--line)', borderRadius: '16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '10px' }}>
                      <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: '#2563eb', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800 }}>
                        {member.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <strong style={{ fontSize: '14px', display: 'block' }}>{member.name}</strong>
                        <small style={{ color: 'var(--muted)' }}>{member.email}</small>
                      </div>
                    </div>
                    <span style={{ fontSize: '11px', fontWeight: 700, padding: '3px 10px', borderRadius: '12px', background: '#eff6ff', color: '#1d4ed8', textTransform: 'uppercase' }}>
                      Role: {member.role}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* =========================================================
              SUB-TAB 11: SHOPIFY APP STORE EXTENSIONS
              ========================================================= */}
          {merchantSubTab === 'apps' && (
            <div className="merchant-settings-view">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
                <div>
                  <h3 style={{ fontSize: '18px', fontWeight: 800, margin: 0 }}>Shopify App Store & Integrations</h3>
                  <small style={{ color: 'var(--muted)' }}>1-click install add-ons for SEO, WhatsApp order alerts, photo reviews, and multi-currency</small>
                </div>
                <button
                  type="button"
                  className="button button-primary"
                  onClick={() => setShowAppStoreModal(true)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}
                >
                  <IconPackage size={14} /> Browse App Store
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px' }}>
                {[
                  { id: 'seo', name: 'SEO Suite Pro', desc: 'Google Search rich snippets & JSON-LD schema' },
                  { id: 'chat', name: 'Live Chat Widget', desc: 'Real-time customer support drawer on storefront' },
                  { id: 'whatsapp', name: 'WhatsApp Order Alerts', desc: 'Instant dispatch & delivery SMS notifications' },
                  { id: 'reviews', name: 'Photo Reviews Pro', desc: 'Verified buyer photo ratings & social proof' },
                ].map(app => {
                  const isInstalled = installedApps.includes(app.id)
                  return (
                    <div key={app.id} style={{ padding: '16px', background: 'var(--paper)', border: '1px solid var(--line)', borderRadius: '16px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                        <strong style={{ fontSize: '15px' }}>{app.name}</strong>
                        <span style={{ fontSize: '11px', fontWeight: 700, padding: '2px 8px', borderRadius: '12px', background: isInstalled ? '#ecfdf5' : '#f1f5f9', color: isInstalled ? '#059669' : '#64748b' }}>
                          {isInstalled ? '● Enabled' : '○ Available'}
                        </span>
                      </div>
                      <p style={{ margin: '0 0 12px 0', fontSize: '12px', color: 'var(--muted)' }}>{app.desc}</p>
                      <button
                        type="button"
                        className="button button-secondary"
                        style={{ width: '100%', fontSize: '12px', padding: '6px' }}
                        onClick={() => {
                          const updated = isInstalled
                            ? installedApps.filter(id => id !== app.id)
                            : [...installedApps, app.id]
                          setInstalledApps(updated)
                          localStorage.setItem('gather_merchant_installed_apps', JSON.stringify(updated))
                        }}
                      >
                        {isInstalled ? 'Disable Add-on' : '1-Click Install'}
                      </button>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* =========================================================
              SUB-TAB 12: DEVELOPER & WEBHOOKS
              ========================================================= */}
          {merchantSubTab === 'developer' && (
            <div className="merchant-settings-view">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
                <div>
                  <h3 style={{ fontSize: '18px', fontWeight: 800, margin: 0 }}>Developer API Keys & Webhooks Simulator</h3>
                  <small style={{ color: 'var(--muted)' }}>Build custom headless storefronts, ERP integrations, and listen for store events</small>
                </div>
                <button
                  type="button"
                  className="button button-primary"
                  onClick={() => setShowDeveloperModal(true)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}
                >
                  <IconBolt size={14} /> Open Webhooks Console
                </button>
              </div>

              <div style={{ padding: '20px', background: 'var(--paper)', border: '1px solid var(--line)', borderRadius: '16px', marginBottom: '16px' }}>
                <span className="detail-label">Store Secret API Key (Live Environment)</span>
                <div style={{ display: 'flex', gap: '10px', marginTop: '6px' }}>
                  <input
                    type="password"
                    readOnly
                    value="sk_live_gat_9824192847192837491"
                    style={{ flex: 1, padding: '8px 12px', borderRadius: '10px', border: '1px solid var(--line)', background: 'var(--bg)', fontFamily: 'monospace' }}
                  />
                  <button
                    type="button"
                    className="button button-secondary"
                    onClick={() => {
                      navigator.clipboard.writeText('sk_live_gat_9824192847192837491')
                      setApiKeyCopied(true)
                      setTimeout(() => setApiKeyCopied(false), 2000)
                    }}
                  >
                    {apiKeyCopied ? 'Copied!' : 'Copy Key'}
                  </button>
                </div>
              </div>

              <div className="recent-orders-table-wrapper">
                <table className="merchant-table">
                  <thead>
                    <tr>
                      <th>Event Topic</th>
                      <th>Target Webhook URL</th>
                      <th>Format</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td><code>order.created</code></td>
                      <td>https://your-server.com/webhooks/orders</td>
                      <td>JSON Payload</td>
                      <td><span style={{ color: '#10b981', fontWeight: 700 }}>● 200 OK (Healthy)</span></td>
                    </tr>
                    <tr>
                      <td><code>order.fulfilled</code></td>
                      <td>https://your-server.com/webhooks/fulfill</td>
                      <td>JSON Payload</td>
                      <td><span style={{ color: '#10b981', fontWeight: 700 }}>● 200 OK (Healthy)</span></td>
                    </tr>
                    <tr>
                      <td><code>inventory.low</code></td>
                      <td>https://your-server.com/webhooks/inventory</td>
                      <td>JSON Payload</td>
                      <td><span style={{ color: '#10b981', fontWeight: 700 }}>● 200 OK (Healthy)</span></td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* =========================================================
              SUB-TAB 13: B2C LOYALTY & VIP REWARDS
              ========================================================= */}
          {merchantSubTab === 'loyalty' && (
            <div className="merchant-settings-view">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
                <div>
                  <h3 style={{ fontSize: '18px', fontWeight: 800, margin: 0 }}>B2C Consumer Loyalty & VIP Club</h3>
                  <small style={{ color: 'var(--muted)' }}>Adapted for B2C consumer rewards: points per dollar, tier perks, and bundle savings</small>
                </div>
                <button
                  type="button"
                  className="button button-primary"
                  onClick={() => setShowLoyaltyModal(true)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}
                >
                  <span>⭐</span> Configure Loyalty Rules
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
                <div style={{ padding: '16px', background: 'var(--paper)', border: '1px solid var(--line)', borderRadius: '16px' }}>
                  <strong style={{ fontSize: '16px' }}>Bronze Member</strong>
                  <p style={{ fontSize: '12px', color: 'var(--muted)', margin: '4px 0 8px 0' }}>1 Point per $1 spent</p>
                  <span style={{ fontSize: '11px', color: '#2563eb' }}>Entry level for all shoppers</span>
                </div>
                <div style={{ padding: '16px', background: 'var(--paper)', border: '1px solid var(--line)', borderRadius: '16px' }}>
                  <strong style={{ fontSize: '16px' }}>Silver Member</strong>
                  <p style={{ fontSize: '12px', color: 'var(--muted)', margin: '4px 0 8px 0' }}>1.25 Points per $1 spent</p>
                  <span style={{ fontSize: '11px', color: '#2563eb' }}>Spend &gt; $100 / Free shipping perks</span>
                </div>
                <div style={{ padding: '16px', background: 'var(--paper)', border: '1px solid var(--line)', borderRadius: '16px' }}>
                  <strong style={{ fontSize: '16px' }}>Gold Member</strong>
                  <p style={{ fontSize: '12px', color: 'var(--muted)', margin: '4px 0 8px 0' }}>1.5 Points per $1 spent</p>
                  <span style={{ fontSize: '11px', color: '#2563eb' }}>Spend &gt; $250 / 5% cash rebate</span>
                </div>
                <div style={{ padding: '16px', background: 'var(--paper)', border: '1px solid var(--line)', borderRadius: '16px' }}>
                  <strong style={{ fontSize: '16px' }}>Platinum VIP</strong>
                  <p style={{ fontSize: '12px', color: 'var(--muted)', margin: '4px 0 8px 0' }}>2 Points per $1 spent</p>
                  <span style={{ fontSize: '11px', color: '#2563eb' }}>Spend &gt; $500 / Concierge delivery</span>
                </div>
              </div>
            </div>
          )}

          {/* =========================================================
              SUB-TAB 14: SAAS SUBSCRIPTION PLAN
              ========================================================= */}
          {merchantSubTab === 'subscription' && (
            <div className="merchant-settings-view">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
                <div>
                  <h3 style={{ fontSize: '18px', fontWeight: 800, margin: 0 }}>Shopify SaaS Subscription & Limits</h3>
                  <small style={{ color: 'var(--muted)' }}>Manage merchant tier, payment billing cycle, and store capacity limits</small>
                </div>
                <button
                  type="button"
                  className="button button-primary"
                  onClick={() => setShowSubscriptionModal(true)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}
                >
                  <IconRocket size={14} /> Switch Plan
                </button>
              </div>

              <div style={{ padding: '24px', background: 'linear-gradient(135deg, #1e3a8a, #2563eb)', color: '#ffffff', borderRadius: '18px', marginBottom: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                  <span style={{ textTransform: 'uppercase', fontSize: '12px', letterSpacing: '0.1em', opacity: 0.9 }}>Current SaaS Tier</span>
                  <span style={{ padding: '4px 12px', borderRadius: '20px', background: 'rgba(255,255,255,0.25)', fontSize: '12px', fontWeight: 700 }}>● Active</span>
                </div>
                <h2 style={{ fontSize: '28px', fontWeight: 900, margin: '0 0 6px 0', textTransform: 'capitalize' }}>{saasPlan} Plan ({saasPlan === 'starter' ? '$0/mo' : saasPlan === 'growth' ? '$29/mo' : '$79/mo'})</h2>
                <p style={{ margin: 0, opacity: 0.9, fontSize: '14px' }}>Unlimited product listings, automated multi-courier fulfillment, priority 24/7 merchant support.</p>
              </div>
            </div>
          )}
        </section>
      ) : activeTab === 'publicShop' && publicShopStore ? (
        /* =========================================================
           VIEW 2: PUBLIC MERCHANT STOREFRONT (CUSTOMER BROWSING VIEW)
           ========================================================= */
        <section className="myshop-section">
          <div
            className="myshop-hero-card"
            style={{
              background: publicShopStore.coverUrl
                ? `url("${getMediaUrl(publicShopStore.coverUrl)}") center/cover no-repeat`
                : publicShopStore.bannerGradient || BANNER_PRESETS[0].css,
            }}
          >
            <div className="myshop-banner-overlay" />
            <div className="myshop-hero-inner">
              <div className="myshop-avatar-col">
                <img
                  src={
                    publicShopStore.logoUrl?.startsWith('http') || publicShopStore.logoUrl?.startsWith('data:')
                      ? publicShopStore.logoUrl
                      : getMediaUrl(publicShopStore.logoUrl || LOGO_PRESETS[0].url)
                  }
                  alt={publicShopStore.name}
                  className="myshop-logo-img"
                />
                <span className="myshop-verified-badge" title="Verified Merchant">
                  <IconShieldCheck size={16} />
                </span>
              </div>

              <div className="myshop-info-col">
                <div className="myshop-title-row">
                  <h2>{publicShopStore.name}</h2>
                  <span className="myshop-category-chip">{publicShopStore.category}</span>
                  <span className="myshop-status-chip">● VERIFIED STORE</span>
                </div>
                <p className="myshop-tagline">{publicShopStore.tagline}</p>
                <div className="myshop-meta-row">
                  <span>
                    <IconStar size={13} /> <strong>{publicShopStore.rating.toFixed(1)}</strong> rating
                  </span>
                  <span>•</span>
                  <span><strong>{publicStoreProducts.length}</strong> items available</span>
                  <span>•</span>
                  <span>Merchant: <strong>@{publicShopStore.ownerUsername}</strong></span>
                </div>
              </div>

              <div className="myshop-actions-col">
                <button
                  type="button"
                  className="button button-secondary"
                  onClick={() => setActiveTab('browse')}
                >
                  ← Back to Marketplace
                </button>
              </div>
            </div>
          </div>

          <div className="myshop-details-grid">
            <div className="myshop-detail-card">
              <span className="detail-label">Support Email</span>
              <strong>{publicShopStore.email || 'N/A'}</strong>
            </div>
            <div className="myshop-detail-card">
              <span className="detail-label">Helpline</span>
              <strong>{publicShopStore.phone || 'N/A'}</strong>
            </div>
            <div className="myshop-detail-card">
              <span className="detail-label">Location</span>
              <strong>{publicShopStore.city}, {publicShopStore.address || 'Central'}</strong>
            </div>
            <div className="myshop-detail-card">
              <span className="detail-label">Warranty / Policy</span>
              <strong>{publicShopStore.returnPolicy}</strong>
            </div>
          </div>

          <div className="myshop-products-header">
            <div>
              <h3>Products by {publicShopStore.name} ({publicStoreProducts.length})</h3>
              <small>Authentic merchandise sold directly by this seller</small>
            </div>
          </div>

          {publicStoreProducts.length === 0 ? (
            <div className="shop-empty-state">
              <span className="empty-icon">
                <IconPackage size={44} />
              </span>
              <h3>No products listed in this store</h3>
              <p>Check back later or browse other items in the marketplace.</p>
            </div>
          ) : (
            <div className="shop-products-grid">
              {publicStoreProducts.map(product => (
                <div key={product.id} className="product-card">
                  <div className="product-image-container">
                    <img src={product.image} alt={product.name} className="product-image" loading="lazy" />
                    {product.badge && <span className="product-badge">{product.badge}</span>}
                    <span className="product-category-tag">{product.category}</span>
                  </div>

                  <div className="product-details">
                    <div className="product-rating-row">
                      <span className="star-icon">
                        <IconStar size={13} />
                      </span>
                      <strong className="rating-score">{product.rating}</strong>
                      <small className="reviews-count">({product.reviewsCount})</small>
                    </div>

                    <h3 className="product-title" title={product.name}>
                      {product.name}
                    </h3>
                    <p className="product-description">{product.description}</p>

                    <div className="product-price-row">
                      <div className="price-block">
                        <span className="current-price">${product.price}</span>
                        {product.originalPrice && (
                          <span className="original-price">${product.originalPrice}</span>
                        )}
                      </div>
                      <span className="free-shipping-tag">Free Delivery</span>
                    </div>

                    <div className="product-actions-row">
                      <button
                        type="button"
                        className="add-to-cart-btn"
                        onClick={() => addToCart(product)}
                        title="Add to cart"
                      >
                        <IconCart size={14} />
                        <span>Add</span>
                      </button>
                      <button
                        type="button"
                        className="buy-now-btn"
                        onClick={() => buyNow(product)}
                      >
                        <IconBolt size={14} />
                        <span>Buy Now</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : activeTab === 'orders' ? (
        /* =========================================================
           VIEW 3: ORDER HISTORY (AUTHENTICATED USER ONLY)
           ========================================================= */
        <section className="shop-orders-section">
          <div className="shop-section-header">
            <h2>Your Order History</h2>
            <button
              type="button"
              className="button button-secondary"
              onClick={() => setActiveTab('browse')}
            >
              ← Back to Shop
            </button>
          </div>

          {orders.length === 0 ? (
            <div className="shop-empty-state">
              <span className="empty-icon">
                <IconPackage size={44} />
              </span>
              <h3>No orders yet</h3>
              <p>You haven't purchased any items yet. Browse our marketplace and place your first order!</p>
              <button
                type="button"
                className="button button-primary"
                onClick={() => setActiveTab('browse')}
              >
                Start Shopping
              </button>
            </div>
          ) : (
            <div className="orders-list">
              {orders.map(order => (
                <div key={order.id} className="order-card">
                  <div className="order-header">
                    <div>
                      <strong className="order-id">{order.id}</strong>
                      <span className="order-date">Placed on {order.date}</span>
                    </div>
                    <div className="order-status-wrap">
                      <span className={`order-status-pill status-${order.status.toLowerCase()}`}>
                        ● {order.status}
                      </span>
                      <strong className="order-total-price">${order.total.toFixed(2)}</strong>
                    </div>
                  </div>

                  <div className="order-items-grid">
                    {order.items.map((item, idx) => (
                      <div key={idx} className="order-item-row">
                        <img src={item.product.image} alt={item.product.name} className="order-item-thumb" />
                        <div className="order-item-info">
                          <strong>{item.product.name}</strong>
                          <small>
                            ${item.product.price} × {item.quantity} = ${(item.product.price * item.quantity).toFixed(2)}
                          </small>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="order-footer">
                    <div>
                      <span>
                        <strong>Ship to:</strong> {order.shippingAddress.fullName}, {order.shippingAddress.city}
                      </span>
                      <span style={{ marginLeft: '12px' }}>
                        <strong>Payment:</strong> {order.paymentMethod}
                      </span>
                    </div>

                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="button button-secondary"
                        style={{ padding: '6px 12px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                        onClick={() => setActiveInvoiceOrder(order)}
                      >
                        <IconPackage size={14} /> View Commercial Invoice
                      </button>
                      <button
                        type="button"
                        className="button button-secondary"
                        style={{ padding: '6px 12px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                        onClick={() =>
                          setActiveTrackingOrder({
                            orderCode: order.id,
                            courierName: 'Steadfast Courier',
                            trackingId: `TRK-${order.id.replace(/\D/g, '') || '892014'}`,
                            status: order.status,
                            destinationCity: order.shippingAddress.city,
                          })
                        }
                      >
                        <IconTruck size={14} /> Track Courier Delivery
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : (
        /* =========================================================
           VIEW 4: PUBLIC MARKETPLACE BROWSE GRID
           ========================================================= */
        <section className="shop-products-grid">
          {filteredProducts.length === 0 ? (
            <div className="shop-empty-state">
              <span className="empty-icon">
                <IconSearch size={44} />
              </span>
              <h3>No products found</h3>
              <p>Try searching for a different keyword or select another category.</p>
              <button
                type="button"
                className="button button-secondary"
                onClick={() => {
                  setSearchQuery('')
                  setSelectedCategory('All')
                }}
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <>
            {visibleProducts.map(product => (
              <div key={product.id} className="product-card">
                <div className="product-image-container">
                  <img src={product.image} alt={product.name} className="product-image" loading="lazy" />
                  {product.badge && <span className="product-badge">{product.badge}</span>}
                  <span className="product-category-tag">{product.category}</span>
                </div>

                <div className="product-details">
                  <div className="product-rating-row">
                    <span className="star-icon">
                      <IconStar size={13} />
                    </span>
                    <strong className="rating-score">{product.rating}</strong>
                    <small className="reviews-count">({product.reviewsCount})</small>
                    {product.shopName && (
                      <button
                        type="button"
                        className="merchant-seller-link"
                        onClick={() => handleViewPublicStore(product.shopId, product.shopName)}
                        title={`View ${product.shopName} Storefront`}
                      >
                        by {product.shopName}
                      </button>
                    )}
                  </div>

                  <h3 className="product-title" title={product.name}>
                    {product.name}
                  </h3>
                  <p className="product-description">{product.description}</p>

                  <div className="product-price-row">
                    <div className="price-block">
                      <span className="current-price">${product.price}</span>
                      {product.originalPrice && (
                        <span className="original-price">${product.originalPrice}</span>
                      )}
                    </div>
                    <span className="free-shipping-tag">Free Delivery</span>
                  </div>

                  <div className="product-actions-row">
                    <button
                      type="button"
                      className="add-to-cart-btn"
                      onClick={() => addToCart(product)}
                      title="Add to cart"
                    >
                      <IconCart size={14} />
                      <span>Add</span>
                    </button>
                    <button
                      type="button"
                      className="buy-now-btn"
                      onClick={() => buyNow(product)}
                    >
                      <IconBolt size={14} />
                      <span>Buy Now</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
            {visibleProducts.length < filteredProducts.length && (
              <div ref={productSentinelRef} aria-hidden="true" style={{ gridColumn: '1 / -1', height: 1 }} />
            )}
            </>
          )}
        </section>
      )}

      {/* Floating Quick-Access Cart Pill when items are in cart */}
      {totalCartItemsCount > 0 && !isCartOpen && (
        <button
          type="button"
          className="shop-floating-cart-pill"
          onClick={() => {
            setCheckoutStep('cart')
            setIsCartOpen(true)
          }}
          title="Open Shopping Cart"
        >
          <div className="floating-cart-left">
            <span className="floating-cart-icon">
              <IconCart size={20} />
            </span>
            <div className="floating-cart-info">
              <strong>{totalCartItemsCount} {totalCartItemsCount === 1 ? 'item' : 'items'} in cart</strong>
              <small>${cartSubtotal.toFixed(2)} total</small>
            </div>
          </div>
          <span className="floating-cart-arrow">View Cart →</span>
        </button>
      )}

      {/* =========================================================
          MODAL 1: OPEN SHOP / EDIT SHOP ONBOARDING MODAL
          ========================================================= */}
      {isOpenShopModal && (
        <div className="shop-modal-overlay" onClick={() => setIsOpenShopModal(false)}>
          <div className="shop-modal-dialog shop-wide-modal" onClick={e => e.stopPropagation()}>
            <div className="shop-modal-header">
              <div>
                <h3>{isShopOwner && userShop ? 'Edit Your Shop Details' : 'Open Your Shop on Gather'}</h3>
                <small>{isShopOwner && userShop ? 'Update your merchant information' : 'Launch your official store & start selling'}</small>
              </div>
              <button
                type="button"
                className="shop-modal-close"
                onClick={() => setIsOpenShopModal(false)}
                title="Close"
              >
                <IconClose size={16} />
              </button>
            </div>

            {shopSuccessBanner ? (
              <div className="shop-creation-success-pane">
                <div className="success-icon-bubble">
                  <IconCheckSuccess size={36} />
                </div>
                <h3>{isShopOwner ? 'Storefront Updated Successfully!' : 'Congratulations! Your Store is Now Live'}</h3>
                <p>
                  Your storefront is registered and published on Gather Marketplace.
                </p>

                <div
                  className="shop-card-preview"
                  style={{
                    background: userShop?.coverUrl
                      ? `url("${getMediaUrl(userShop.coverUrl)}") center/cover no-repeat`
                      : userShop?.bannerGradient || BANNER_PRESETS[0].css,
                  }}
                >
                  <img
                    src={
                      userShop?.logoUrl?.startsWith('http') || userShop?.logoUrl?.startsWith('data:')
                        ? userShop.logoUrl
                        : getMediaUrl(userShop?.logoUrl || LOGO_PRESETS[0].url)
                    }
                    alt="Logo"
                    className="preview-logo"
                  />
                  <div>
                    <h4>{userShop?.name}</h4>
                    <p>{userShop?.tagline}</p>
                    <span className="preview-cat">{userShop?.category}</span>
                  </div>
                </div>

                <div className="shop-success-actions">
                  <button
                    type="button"
                    className="button button-primary"
                    onClick={() => {
                      setIsOpenShopModal(false)
                      setActiveTab('myshop')
                    }}
                  >
                    Go to My Shop Dashboard
                  </button>
                  <button
                    type="button"
                    className="button button-secondary"
                    onClick={() => {
                      setIsOpenShopModal(false)
                      setIsAddProductModal(true)
                    }}
                  >
                    + Add Product
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleOpenShopSubmit} className="open-shop-form-scroll">
                {/* Section 1: Store Identity */}
                <div className="form-section-title">
                  <IconStore size={16} />
                  <span>Store Identity & Branding</span>
                </div>

                <div className="checkout-input-row">
                  <label>Shop Name *</label>
                  <input
                    type="text"
                    required
                    value={shopName}
                    onChange={e => setShopName(e.target.value)}
                    placeholder="e.g. Nexus Gaming & Electronics"
                  />
                </div>

                <div className="checkout-input-row">
                  <label>Tagline / Punchline *</label>
                  <input
                    type="text"
                    required
                    value={shopTagline}
                    onChange={e => setShopTagline(e.target.value)}
                    placeholder="e.g. Premium enthusiast desktop accessories & gear"
                  />
                </div>

                <div className="checkout-input-grid">
                  <div>
                    <label>Primary Niche / Category</label>
                    <select
                      className="shop-select-field"
                      value={shopCategory}
                      onChange={e => setShopCategory(e.target.value as any)}
                    >
                      <option value="Electronics">Electronics</option>
                      <option value="Gaming">Gaming</option>
                      <option value="Apparel">Apparel</option>
                      <option value="Gadgets">Gadgets</option>
                      <option value="All Categories">All Categories</option>
                    </select>
                  </div>
                  <div>
                    <label>City / Hub Location *</label>
                    <input
                      type="text"
                      required
                      value={shopCity}
                      onChange={e => setShopCity(e.target.value)}
                      placeholder="e.g. Dhaka"
                    />
                  </div>
                </div>

                {/* Section 2: Contact & Business Address */}
                <div className="form-section-title" style={{ marginTop: '16px' }}>
                  <IconPin size={16} />
                  <span>Business Contact & Warehouse</span>
                </div>

                <div className="checkout-input-grid">
                  <div>
                    <label>Business Email *</label>
                    <input
                      type="email"
                      required
                      value={shopEmail}
                      onChange={e => setShopEmail(e.target.value)}
                      placeholder="contact@yourshop.com"
                    />
                  </div>
                  <div>
                    <label>Support Helpline Phone *</label>
                    <input
                      type="tel"
                      required
                      value={shopPhone}
                      onChange={e => setShopPhone(e.target.value)}
                      placeholder="+880 1700 000000"
                    />
                  </div>
                </div>

                <div className="checkout-input-row">
                  <label>Warehouse / Pickup Address</label>
                  <input
                    type="text"
                    value={shopAddress}
                    onChange={e => setShopAddress(e.target.value)}
                    placeholder="e.g. Suite 4B, Road 11, Banani Commercial Area"
                  />
                </div>

                {/* Section 3: Policies & Description */}
                <div className="form-section-title" style={{ marginTop: '16px' }}>
                  <IconShieldCheck size={16} />
                  <span>Policies & About Us</span>
                </div>

                <div className="checkout-input-row">
                  <label>Store Description / Story</label>
                  <textarea
                    rows={2}
                    value={shopDescription}
                    onChange={e => setShopDescription(e.target.value)}
                    placeholder="Briefly describe what your shop sells, shipping speed, and commitment to quality..."
                  />
                </div>

                <div className="checkout-input-row">
                  <label>Warranty & Return Policy</label>
                  <input
                    type="text"
                    value={shopReturnPolicy}
                    onChange={e => setShopReturnPolicy(e.target.value)}
                    placeholder="e.g. 7 Days Replacement Warranty & 100% Genuine Guarantee"
                  />
                </div>

                {/* Section 4: Store Profile & Cover Photos */}
                <div className="form-section-title" style={{ marginTop: '16px' }}>
                  <IconCamera size={16} />
                  <span>Store Profile & Cover Photos</span>
                </div>

                {/* Profile Photo (1:1 Ratio) */}
                <div className="checkout-input-row">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <label style={{ margin: 0 }}>Store Profile Picture (1:1 Ratio)</label>
                    <span style={{ fontSize: '11px', color: 'var(--muted)' }}>Square 1:1 (PNG, JPG, WEBP)</span>
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '16px',
                      padding: '12px',
                      background: 'var(--card-bg, #f8fafc)',
                      border: '1px solid var(--line)',
                      borderRadius: '14px',
                      marginTop: '6px',
                    }}
                  >
                    <div
                      style={{
                        position: 'relative',
                        width: '72px',
                        height: '72px',
                        borderRadius: '16px',
                        overflow: 'hidden',
                        border: '2px solid var(--line)',
                        background: '#0f172a',
                        flexShrink: 0,
                      }}
                    >
                      <img
                        src={
                          shopLogoUrl?.startsWith('http') || shopLogoUrl?.startsWith('data:')
                            ? shopLogoUrl
                            : getMediaUrl(shopLogoUrl || LOGO_PRESETS[0].url)
                        }
                        alt="Logo Preview"
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                    </div>
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <input
                        type="file"
                        ref={shopLogoInputRef}
                        accept="image/*"
                        style={{ display: 'none' }}
                        onChange={e => handleUploadLogoFile(e, false)}
                      />
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="button button-secondary"
                          style={{ padding: '6px 12px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                          onClick={() => shopLogoInputRef.current?.click()}
                          disabled={isUploadingLogo}
                        >
                          <IconCamera size={14} />
                          <span>{isUploadingLogo ? 'Uploading…' : 'Upload Store Profile Pic'}</span>
                        </button>
                      </div>
                      <span style={{ fontSize: '11.5px', color: 'var(--muted)' }}>
                        Or choose from preset store logos:
                      </span>
                    </div>
                  </div>
                  <div className="logo-presets-row" style={{ marginTop: '8px' }}>
                    {LOGO_PRESETS.map((preset, idx) => (
                      <button
                        key={idx}
                        type="button"
                        className={`logo-preset-btn ${shopLogoUrl === preset.url ? 'selected' : ''}`}
                        onClick={() => setShopLogoUrl(preset.url)}
                      >
                        <img src={preset.url} alt={preset.label} />
                        <span>{preset.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Cover Banner Photo */}
                <div className="checkout-input-row" style={{ marginTop: '14px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <label style={{ margin: 0 }}>Store Cover Picture (Hero Ratio)</label>
                    <span style={{ fontSize: '11px', color: 'var(--muted)' }}>Wide Banner Ratio</span>
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '10px',
                      padding: '12px',
                      background: 'var(--card-bg, #f8fafc)',
                      border: '1px solid var(--line)',
                      borderRadius: '14px',
                      marginTop: '6px',
                    }}
                  >
                    <div
                      style={{
                        height: '90px',
                        width: '100%',
                        borderRadius: '12px',
                        overflow: 'hidden',
                        position: 'relative',
                        background: shopCoverUrl
                          ? `url("${getMediaUrl(shopCoverUrl)}") center/cover no-repeat`
                          : shopBannerGradient || BANNER_PRESETS[0].css,
                        border: '1px solid var(--line)',
                      }}
                    >
                      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(0,0,0,0.1) 0%, rgba(0,0,0,0.45) 100%)' }} />
                      <div style={{ position: 'absolute', bottom: '8px', left: '12px', color: '#fff', fontSize: '12px', fontWeight: 700, textShadow: '0 1px 3px rgba(0,0,0,0.8)' }}>
                        {shopCoverUrl ? 'Custom Cover Image' : 'Theme Gradient'}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                      <input
                        type="file"
                        ref={shopCoverInputRef}
                        accept="image/*"
                        style={{ display: 'none' }}
                        onChange={e => handleUploadCoverFile(e, false)}
                      />
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                          type="button"
                          className="button button-secondary"
                          style={{ padding: '6px 12px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                          onClick={() => shopCoverInputRef.current?.click()}
                          disabled={isUploadingCover}
                        >
                          <IconCamera size={14} />
                          <span>{isUploadingCover ? 'Uploading…' : 'Upload Store Cover Pic'}</span>
                        </button>
                        {shopCoverUrl && (
                          <button
                            type="button"
                            className="button button-secondary"
                            style={{ padding: '6px 10px', fontSize: '12px', color: '#ef4444' }}
                            onClick={() => setShopCoverUrl('')}
                            title="Remove custom photo and use gradient"
                          >
                            Remove Cover Photo
                          </button>
                        )}
                      </div>
                      <span style={{ fontSize: '11.5px', color: 'var(--muted)' }}>
                        Or choose from preset gradient themes:
                      </span>
                    </div>
                  </div>
                  <div className="banner-presets-row" style={{ marginTop: '8px' }}>
                    {BANNER_PRESETS.map(preset => (
                      <button
                        key={preset.id}
                        type="button"
                        className={`banner-preset-btn ${!shopCoverUrl && shopBannerGradient === preset.css ? 'selected' : ''}`}
                        style={{ background: preset.css }}
                        onClick={() => {
                          setShopCoverUrl('')
                          setShopBannerGradient(preset.css)
                        }}
                      >
                        <span>{preset.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Section 5: Courier API & Real-Time Webhooks (Owner Only) */}
                {isShopOwner && userShop && (
                  <div style={{ marginTop: '20px', paddingTop: '16px', borderTop: '1px solid var(--line)' }}>
                    <div className="form-section-title" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                        <IconTruck size={16} />
                        <span>Courier API &amp; Real-Time Webhooks</span>
                        <span
                          style={{
                            fontSize: '10.5px',
                            fontWeight: 700,
                            padding: '2px 8px',
                            borderRadius: '9999px',
                            background: '#eff6ff',
                            color: '#1d4ed8',
                            border: '1px solid #bfdbfe',
                          }}
                        >
                          Owner Only
                        </span>
                      </div>
                      <button
                        type="button"
                        className="button button-secondary"
                        style={{ padding: '6px 12px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                        onClick={() => setShowAddCourierModal(true)}
                      >
                        <IconPlus size={13} />
                        <span>Add Courier Webhook</span>
                      </button>
                    </div>

                    {merchantCouriers.length === 0 ? (
                      <div
                        style={{
                          padding: '14px',
                          borderRadius: '12px',
                          background: 'var(--bg)',
                          border: '1px dashed var(--line)',
                          fontSize: '12.5px',
                          color: 'var(--muted)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '12px',
                          flexWrap: 'wrap',
                        }}
                      >
                        <span>No courier webhooks added yet. Connect a courier API or webhook for real-time parcel tracking.</span>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '8px' }}>
                        {merchantCouriers.map(courier => (
                          <div
                            key={courier.id}
                            style={{
                              padding: '12px 14px',
                              borderRadius: '12px',
                              background: 'var(--bg)',
                              border: '1px solid var(--line)',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '6px',
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <strong style={{ fontSize: '13.5px' }}>{courier.provider_name}</strong>
                                <span
                                  style={{
                                    fontSize: '10.5px',
                                    fontWeight: 700,
                                    padding: '2px 7px',
                                    borderRadius: '9999px',
                                    background: courier.is_active ? '#ecfdf5' : '#fef2f2',
                                    color: courier.is_active ? '#059669' : '#dc2626',
                                  }}
                                >
                                  {courier.is_active ? 'Active' : 'Paused'}
                                </span>
                              </div>
                              <div style={{ display: 'flex', gap: '6px' }}>
                                <button
                                  type="button"
                                  className="button button-secondary"
                                  style={{ padding: '4px 9px', fontSize: '11px' }}
                                  onClick={() => {
                                    navigator.clipboard?.writeText(courier.inbound_webhook_url)
                                    setCopiedWebhookId(courier.id)
                                    setTimeout(() => setCopiedWebhookId(null), 2000)
                                  }}
                                >
                                  {copiedWebhookId === courier.id ? 'Copied!' : 'Copy Webhook'}
                                </button>
                                <button
                                  type="button"
                                  className="button button-secondary"
                                  style={{ padding: '4px 9px', fontSize: '11px', color: '#dc2626' }}
                                  onClick={async () => {
                                    if (!token) return
                                    try {
                                      await api.deleteMerchantCourier(token, courier.id)
                                      setMerchantCouriers(prev => prev.filter(c => c.id !== courier.id))
                                    } catch {}
                                  }}
                                >
                                  Remove
                                </button>
                              </div>
                            </div>
                            <code style={{ fontSize: '11px', color: '#2563eb', wordBreak: 'break-all' }}>
                              {courier.inbound_webhook_url}
                            </code>
                            {courier.outbound_webhook_url && (
                              <small style={{ fontSize: '11px', color: 'var(--muted)', wordBreak: 'break-all' }}>
                                Courier Webhook: {courier.outbound_webhook_url}
                              </small>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="open-shop-actions">
                  <button
                    type="button"
                    className="button button-secondary"
                    onClick={() => setIsOpenShopModal(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="button button-primary submit-open-shop-btn">
                    <IconStore size={16} />
                    <span>{isShopOwner && userShop ? 'Save Changes' : 'Open Shop Now'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* =========================================================
          MODAL 2: ADD PRODUCT TO MY SHOP (OWNER ONLY)
          ========================================================= */}
      {isAddProductModal && isShopOwner && (
        <div className="shop-modal-overlay" onClick={() => setIsAddProductModal(false)}>
          <div className="shop-modal-dialog" onClick={e => e.stopPropagation()}>
            <div className="shop-modal-header">
              <div>
                <h3>Add Product to Your Store</h3>
                <small>List a new item on Gather Marketplace</small>
              </div>
              <button
                type="button"
                className="shop-modal-close"
                onClick={() => setIsAddProductModal(false)}
                title="Close"
              >
                <IconClose size={16} />
              </button>
            </div>

            <form onSubmit={handleAddProductSubmit} className="checkout-form-scroll">
              <div className="checkout-input-row">
                <label>Product Name *</label>
                <input
                  type="text"
                  required
                  value={newProdName}
                  onChange={e => setNewProdName(e.target.value)}
                  placeholder="e.g. Wireless RGB Mechanical Keyboard"
                />
              </div>

              <div className="checkout-input-grid">
                <div>
                  <label>Category *</label>
                  <select
                    className="shop-select-field"
                    value={newProdCategory}
                    onChange={e => setNewProdCategory(e.target.value as any)}
                  >
                    <option value="Electronics">Electronics</option>
                    <option value="Gaming">Gaming</option>
                    <option value="Apparel">Apparel</option>
                    <option value="Gadgets">Gadgets</option>
                  </select>
                </div>
                <div>
                  <label>Price ($) *</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={newProdPrice}
                    onChange={e => setNewProdPrice(e.target.value)}
                    placeholder="99.00"
                  />
                </div>
              </div>

              <div className="checkout-input-row">
                <label>Original / Cut Price ($)</label>
                <input
                  type="number"
                  step="0.01"
                  value={newProdOriginalPrice}
                  onChange={e => setNewProdOriginalPrice(e.target.value)}
                  placeholder="129.00 (optional discount tag)"
                />
              </div>

              <div className="checkout-input-row">
                <label>Product Description *</label>
                <textarea
                  required
                  rows={3}
                  value={newProdDescription}
                  onChange={e => setNewProdDescription(e.target.value)}
                  placeholder="Specs, features, materials, and warranty information..."
                />
              </div>

              <div className="checkout-input-row">
                <label>Product Image URL</label>
                <input
                  type="url"
                  value={newProdImage}
                  onChange={e => setNewProdImage(e.target.value)}
                  placeholder="https://..."
                />
              </div>

              <div className="checkout-actions-footer">
                <button
                  type="button"
                  className="button button-secondary"
                  onClick={() => setIsAddProductModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="button button-primary place-order-btn">
                  <IconPlus size={15} />
                  <span>Publish Item to Store</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================
          MODAL 3: EDIT PRODUCT DETAILS (OWNER ONLY)
          ========================================================= */}
      {editingProduct && isShopOwner && (
        <div className="shop-modal-overlay" onClick={() => setEditingProduct(null)}>
          <div className="shop-modal-dialog" onClick={e => e.stopPropagation()}>
            <div className="shop-modal-header">
              <div>
                <h3>Edit Product Details</h3>
                <small>Update information for "{editingProduct.name}"</small>
              </div>
              <button
                type="button"
                className="shop-modal-close"
                onClick={() => setEditingProduct(null)}
                title="Close"
              >
                <IconClose size={16} />
              </button>
            </div>

            <form onSubmit={handleEditProductSubmit} className="checkout-form-scroll">
              <div className="checkout-input-row">
                <label>Product Name *</label>
                <input
                  type="text"
                  required
                  value={editProdName}
                  onChange={e => setEditProdName(e.target.value)}
                  placeholder="e.g. Wireless RGB Mechanical Keyboard"
                />
              </div>

              <div className="checkout-input-grid">
                <div>
                  <label>Category *</label>
                  <select
                    className="shop-select-field"
                    value={editProdCategory}
                    onChange={e => setEditProdCategory(e.target.value as any)}
                  >
                    <option value="Electronics">Electronics</option>
                    <option value="Gaming">Gaming</option>
                    <option value="Apparel">Apparel</option>
                    <option value="Gadgets">Gadgets</option>
                  </select>
                </div>
                <div>
                  <label>Price ($) *</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={editProdPrice}
                    onChange={e => setEditProdPrice(e.target.value)}
                    placeholder="99.00"
                  />
                </div>
              </div>

              <div className="checkout-input-grid">
                <div>
                  <label>Original / Cut Price ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={editProdOriginalPrice}
                    onChange={e => setEditProdOriginalPrice(e.target.value)}
                    placeholder="129.00 (optional discount)"
                  />
                </div>
                <div>
                  <label>Badge / Highlight Tag</label>
                  <input
                    type="text"
                    value={editProdBadge}
                    onChange={e => setEditProdBadge(e.target.value)}
                    placeholder="e.g. Hot Deal, Best Seller"
                  />
                </div>
              </div>

              <div className="checkout-input-row">
                <label>Product Description *</label>
                <textarea
                  required
                  rows={3}
                  value={editProdDescription}
                  onChange={e => setEditProdDescription(e.target.value)}
                  placeholder="Specs, features, materials, and warranty information..."
                />
              </div>

              <div className="checkout-input-row">
                <label>Product Image URL *</label>
                <input
                  type="url"
                  required
                  value={editProdImage}
                  onChange={e => setEditProdImage(e.target.value)}
                  placeholder="https://..."
                />
              </div>

              <div className="checkout-input-row" style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  id="editProdInStock"
                  checked={editProdInStock}
                  onChange={e => setEditProdInStock(e.target.checked)}
                />
                <label htmlFor="editProdInStock" style={{ cursor: 'pointer', margin: 0, fontWeight: 600 }}>
                  Item is In Stock & Available for Purchase
                </label>
              </div>

              <div className="checkout-actions-footer">
                <button
                  type="button"
                  className="button button-secondary"
                  onClick={() => setEditingProduct(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="button button-primary place-order-btn">
                  <IconEdit size={14} />
                  <span>Save Product Changes</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================
          SLIDE-OVER CART DRAWER / CHECKOUT MODAL
          ========================================================= */}
      {(isCartOpen || checkoutStep !== 'cart') && (
        <div className="shop-modal-overlay" onClick={() => setIsCartOpen(false)}>
          <div className="shop-modal-dialog" onClick={e => e.stopPropagation()}>
            {checkoutStep === 'cart' && (
              <>
                <div className="shop-modal-header">
                  <div>
                    <h3>Shopping Cart</h3>
                    <small>{totalCartItemsCount} {totalCartItemsCount === 1 ? 'item' : 'items'} in your bag</small>
                  </div>
                  <button
                    type="button"
                    className="shop-modal-close"
                    onClick={() => setIsCartOpen(false)}
                    title="Close"
                  >
                    <IconClose size={16} />
                  </button>
                </div>

                {cart.length === 0 ? (
                  <div className="shop-empty-cart">
                    <div className="empty-icon">
                      <IconCart size={48} />
                    </div>
                    <h4>Your cart is empty</h4>
                    <p>Looks like you haven't added anything yet.</p>
                    <button
                      type="button"
                      className="button button-primary"
                      onClick={() => setIsCartOpen(false)}
                    >
                      Browse Products
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="cart-items-scroll">
                      {cart.map(item => (
                        <div key={item.product.id} className="cart-item-card">
                          <img src={item.product.image} alt={item.product.name} className="cart-item-image" />
                          <div className="cart-item-details">
                            <h4 className="cart-item-title">{item.product.name}</h4>
                            <span className="cart-item-unit-price">${item.product.price}</span>
                            <div className="quantity-controls">
                              <button
                                type="button"
                                className="qty-btn"
                                onClick={() => updateQuantity(item.product.id, -1)}
                                title="Decrease"
                              >
                                -
                              </button>
                              <span className="qty-number">{item.quantity}</span>
                              <button
                                type="button"
                                className="qty-btn"
                                onClick={() => updateQuantity(item.product.id, 1)}
                                title="Increase"
                              >
                                +
                              </button>
                            </div>
                          </div>
                          <div className="cart-item-total-col">
                            <strong>${(item.product.price * item.quantity).toFixed(2)}</strong>
                            <button
                              type="button"
                              className="cart-item-remove-btn"
                              onClick={() => removeFromCart(item.product.id)}
                              title="Remove item"
                            >
                              <IconTrash size={16} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="cart-summary-footer">
                      <div className="summary-line">
                        <span>Subtotal</span>
                        <strong>${cartSubtotal.toFixed(2)}</strong>
                      </div>
                      <div className="summary-line">
                        <span>Shipping</span>
                        <span className="shipping-text">{shippingFee === 0 ? 'FREE' : `$${shippingFee.toFixed(2)}`}</span>
                      </div>
                      <div className="summary-line summary-total">
                        <strong>Total Amount</strong>
                        <strong>${orderTotal.toFixed(2)}</strong>
                      </div>

                      <button
                        type="button"
                        className="proceed-checkout-btn"
                        onClick={() => setCheckoutStep('shipping')}
                      >
                        Proceed to Checkout →
                      </button>
                    </div>
                  </>
                )}
              </>
            )}

            {/* STEP 2: SHIPPING & PAYMENT */}
            {checkoutStep === 'shipping' && (
              <form onSubmit={handlePlaceOrder}>
                <div className="shop-modal-header">
                  <div>
                    <h3>Delivery & Payment</h3>
                    <small>Complete your order securely</small>
                  </div>
                  <button
                    type="button"
                    className="shop-modal-close"
                    onClick={() => setCheckoutStep('cart')}
                    title="Back to Cart"
                  >
                    <IconClose size={16} />
                  </button>
                </div>

                <div className="checkout-form-scroll">
                  <h4 className="checkout-section-heading">
                    <IconPin size={16} />
                    <span>Shipping Details</span>
                  </h4>
                  <div className="checkout-input-row">
                    <label>Full Name</label>
                    <input
                      type="text"
                      required
                      value={shippingName}
                      onChange={e => setShippingName(e.target.value)}
                      placeholder="e.g. John Doe"
                    />
                  </div>

                  <div className="checkout-input-grid">
                    <div>
                      <label>Phone Number</label>
                      <input
                        type="tel"
                        required
                        value={shippingPhone}
                        onChange={e => setShippingPhone(e.target.value)}
                        placeholder="+880 1700 000000"
                      />
                    </div>
                    <div>
                      <label>City</label>
                      <input
                        type="text"
                        required
                        value={shippingCity}
                        onChange={e => setShippingCity(e.target.value)}
                        placeholder="e.g. Dhaka"
                      />
                    </div>
                  </div>

                  <div className="checkout-input-row">
                    <label>Street Address</label>
                    <textarea
                      required
                      rows={2}
                      value={shippingAddress}
                      onChange={e => setShippingAddress(e.target.value)}
                      placeholder="House / Flat / Road number..."
                    />
                  </div>

                  <h4 className="checkout-section-heading" style={{ marginTop: '20px' }}>
                    <IconCard size={16} />
                    <span>Payment Method</span>
                  </h4>
                  <div className="payment-options-grid">
                    <label className={`payment-option ${paymentMethod === 'cod' ? 'selected' : ''}`}>
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="cod"
                        checked={paymentMethod === 'cod'}
                        onChange={() => setPaymentMethod('cod')}
                      />
                      <span className="payment-icon">
                        <IconCash size={20} />
                      </span>
                      <div className="payment-copy">
                        <strong>Cash on Delivery</strong>
                        <small>Pay upon receiving goods</small>
                      </div>
                    </label>

                    <label className={`payment-option ${paymentMethod === 'mfs' ? 'selected' : ''}`}>
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="mfs"
                        checked={paymentMethod === 'mfs'}
                        onChange={() => setPaymentMethod('mfs')}
                      />
                      <span className="payment-icon">
                        <IconMobile size={20} />
                      </span>
                      <div className="payment-copy">
                        <strong>bKash / Nagad / Wallet</strong>
                        <small>Instant mobile payment</small>
                      </div>
                    </label>

                    <label className={`payment-option ${paymentMethod === 'card' ? 'selected' : ''}`}>
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="card"
                        checked={paymentMethod === 'card'}
                        onChange={() => setPaymentMethod('card')}
                      />
                      <span className="payment-icon">
                        <IconCard size={20} />
                      </span>
                      <div className="payment-copy">
                        <strong>Credit / Debit Card</strong>
                        <small>Visa, MasterCard, Amex</small>
                      </div>
                    </label>
                  </div>

                  {/* Promo & Discount Coupon Code Box */}
                  <div style={{ padding: '14px', background: 'var(--bg)', border: '1px solid var(--line)', borderRadius: '14px', marginBottom: '16px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                      <span style={{ fontSize: '13px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <IconTag size={14} /> Discount Promo Code
                      </span>
                      {appliedCoupon && (
                        <button
                          type="button"
                          onClick={() => setAppliedCoupon(null)}
                          style={{ fontSize: '12px', color: '#ef4444', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 600 }}
                        >
                          Remove
                        </button>
                      )}
                    </div>

                    <div style={{ display: 'flex', gap: '8px' }}>
                      <input
                        type="text"
                        placeholder="Try SAVE20, FREESHIP, WELCOME10"
                        value={couponInput}
                        onChange={e => setCouponInput(e.target.value.toUpperCase())}
                        style={{ flex: 1, padding: '8px 12px', borderRadius: '10px', border: '1px solid var(--line)', background: 'var(--paper)', fontSize: '13px', textTransform: 'uppercase', fontWeight: 700 }}
                      />
                      <button
                        type="button"
                        onClick={() => handleApplyCoupon(couponInput)}
                        className="button button-secondary"
                        style={{ padding: '8px 14px', fontSize: '13px', fontWeight: 700 }}
                      >
                        Apply
                      </button>
                    </div>

                    {couponError && (
                      <p style={{ margin: '6px 0 0 0', fontSize: '12px', color: '#ef4444' }}>{couponError}</p>
                    )}

                    {appliedCoupon && (
                      <div style={{ marginTop: '8px', padding: '6px 10px', background: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: '8px', color: '#047857', fontSize: '12px', fontWeight: 600 }}>
                        Promo Code <strong>{appliedCoupon.code}</strong> applied: -${discountAmount.toFixed(2)} off your order!
                      </div>
                    )}
                  </div>

                  <div className="checkout-summary-box">
                    <div className="summary-line">
                      <span>Items ({totalCartItemsCount})</span>
                      <span>${cartSubtotal.toFixed(2)}</span>
                    </div>
                    {discountAmount > 0 && (
                      <div className="summary-line" style={{ color: '#059669', fontWeight: 700 }}>
                        <span>Discount ({appliedCoupon?.code})</span>
                        <span>-${discountAmount.toFixed(2)}</span>
                      </div>
                    )}
                    <div className="summary-line">
                      <span>Shipping Delivery</span>
                      <span>{shippingFee === 0 ? 'FREE' : `$${shippingFee.toFixed(2)}`}</span>
                    </div>
                    <div className="summary-line total-highlight">
                      <strong>Total to Pay</strong>
                      <strong>${orderTotal.toFixed(2)}</strong>
                    </div>
                  </div>
                </div>

                <div className="checkout-actions-footer">
                  <button
                    type="button"
                    className="button button-secondary"
                    onClick={() => setCheckoutStep('cart')}
                  >
                    ← Back to Cart
                  </button>
                  <button type="submit" className="button button-primary place-order-btn">
                    Place Order (${orderTotal.toFixed(2)})
                  </button>
                </div>
              </form>
            )}

            {/* STEP 3: ORDER SUCCESS */}
            {checkoutStep === 'success' && lastPlacedOrder && (
              <div className="order-success-screen">
                <div className="success-icon-bubble">
                  <IconCheckSuccess size={34} />
                </div>
                <h3>Order Placed Successfully!</h3>
                <p>Thank you for shopping with Gather! Your order has been confirmed.</p>

                <div className="receipt-box">
                  <div className="receipt-row">
                    <span>Order Number:</span>
                    <strong>{lastPlacedOrder.id}</strong>
                  </div>
                  <div className="receipt-row">
                    <span>Date & Time:</span>
                    <span>{lastPlacedOrder.date}</span>
                  </div>
                  <div className="receipt-row">
                    <span>Payment:</span>
                    <span>{lastPlacedOrder.paymentMethod}</span>
                  </div>
                  <div className="receipt-row">
                    <span>Delivering To:</span>
                    <span>{lastPlacedOrder.shippingAddress.fullName} ({lastPlacedOrder.shippingAddress.city})</span>
                  </div>
                  <div className="receipt-row receipt-total">
                    <strong>Total Paid:</strong>
                    <strong>${lastPlacedOrder.total.toFixed(2)}</strong>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', margin: '14px 0', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="button button-secondary"
                    onClick={() => setActiveInvoiceOrder(lastPlacedOrder)}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                  >
                    <IconPackage size={14} /> Print Commercial Invoice
                  </button>
                  <button
                    type="button"
                    className="button button-secondary"
                    onClick={() => setActiveTrackingOrder({
                      orderCode: lastPlacedOrder.id,
                      courierName: 'Steadfast Courier',
                      trackingId: `TRK-${lastPlacedOrder.id.replace(/\D/g, '') || '918294'}`,
                      status: 'Processing',
                      destinationCity: lastPlacedOrder.shippingAddress.city,
                    })}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                  >
                    <IconTruck size={14} /> Track Courier Delivery
                  </button>
                </div>

                <div className="order-success-actions">
                  <button
                    type="button"
                    className="button button-primary"
                    onClick={() => {
                      setCheckoutStep('cart')
                      setIsCartOpen(false)
                      setActiveTab('orders')
                    }}
                  >
                    View My Orders
                  </button>
                  <button
                    type="button"
                    className="button button-secondary"
                    onClick={() => {
                      setCheckoutStep('cart')
                      setIsCartOpen(false)
                      setActiveTab('browse')
                    }}
                  >
                    Continue Shopping
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =========================================================
          MODAL 5: KPI PRODUCT DESCRIPTIONS & BREAKDOWN MODAL
          ========================================================= */}
      {kpiModal && (
        <div className="shop-modal-overlay" onClick={() => setKpiModal(null)}>
          <div className="shop-modal-dialog shop-wide-modal kpi-products-modal" onClick={e => e.stopPropagation()}>
            <div className="shop-modal-header">
              <div className="kpi-modal-title-area">
                <div className={`kpi-modal-badge badge-${kpiModal}`}>
                  {kpiModal === 'catalog' && <IconGrid size={16} />}
                  {kpiModal === 'processing' && <IconClock size={16} />}
                  {kpiModal === 'on_the_way' && <IconTruck size={16} />}
                  {kpiModal === 'delivered' && <IconCheckSuccess size={16} />}
                  {kpiModal === 'orders' && <IconPackage size={16} />}
                  {kpiModal === 'revenue' && <IconDollar size={16} />}
                  <span>
                    {kpiModal === 'catalog' && 'Store Catalog Overview'}
                    {kpiModal === 'processing' && 'Processing Orders (Packing)'}
                    {kpiModal === 'on_the_way' && 'In-Transit Orders (On the Way)'}
                    {kpiModal === 'delivered' && 'Delivered & Completed Orders'}
                    {kpiModal === 'orders' && 'All Customer Purchases'}
                    {kpiModal === 'revenue' && 'Revenue & Product Sales Breakdown'}
                  </span>
                </div>
                <h3>
                  {kpiModal === 'catalog' && `Products in Store Catalog (${myShopProducts.length})`}
                  {kpiModal === 'processing' && `Products in Processing (${merchantStats.processingCount} Orders)`}
                  {kpiModal === 'on_the_way' && `Products On the Way (${merchantStats.onTheWayCount} Orders)`}
                  {kpiModal === 'delivered' && `Delivered Products (${merchantStats.deliveredCount} Orders)`}
                  {kpiModal === 'orders' && `All Ordered Products (${merchantStats.totalOrders} Orders)`}
                  {kpiModal === 'revenue' && `Sales & Net Revenue Breakdown ($${merchantStats.totalRevenue.toFixed(2)})`}
                </h3>
                <small>
                  {kpiModal === 'catalog' && 'All items published under your shop with full descriptions, pricing, and live inventory status.'}
                  {kpiModal === 'processing' && 'Items currently awaiting packing and courier handoff with full product descriptions.'}
                  {kpiModal === 'on_the_way' && 'Items currently in transit with delivery partners en route to customer addresses.'}
                  {kpiModal === 'delivered' && 'Fulfilled items that have been safely delivered to customers.'}
                  {kpiModal === 'orders' && 'Comprehensive history of all products purchased from your store.'}
                  {kpiModal === 'revenue' && 'Earnings generated by product with item descriptions and quantity sold.'}
                </small>
              </div>
              <button
                type="button"
                className="close-button"
                onClick={() => setKpiModal(null)}
                aria-label="Close modal"
              >
                <IconClose size={16} />
              </button>
            </div>

            <div className="kpi-modal-body">
              {kpiModal === 'catalog' ? (
                myShopProducts.length === 0 ? (
                  <div className="shop-empty-state" style={{ padding: '36px 20px' }}>
                    <span className="empty-icon">
                      <IconPackage size={40} />
                    </span>
                    <h4>No catalog items found</h4>
                    <p>You have not published any items in your store yet. Click "Add Product" to get started.</p>
                  </div>
                ) : (
                  <div className="kpi-product-details-list">
                    {myShopProducts.map(p => (
                      <div key={p.id} className="kpi-product-card">
                        <img src={p.image} alt={p.name} className="kpi-prod-thumb" />
                        <div className="kpi-prod-info">
                          <div className="kpi-prod-header">
                            <h4>{p.name}</h4>
                            <span className="kpi-prod-price">${p.price.toFixed(2)}</span>
                          </div>
                          <div className="kpi-prod-badges">
                            <span className="category-tag">{p.category}</span>
                            {p.badge && <span className="custom-badge">{p.badge}</span>}
                            <span className={`stock-tag ${p.inStock ? 'in-stock' : 'out-of-stock'}`}>
                              {p.inStock ? '● In Stock' : '○ Out of Stock'}
                            </span>
                            <span className="kpi-rating-badge"><IconStar size={13} className="inline mr-1 text-amber-500 fill-amber-500" />{p.rating.toFixed(1)} ({p.reviewsCount} reviews)</span>
                          </div>
                          <div className="kpi-prod-desc-box">
                            <span className="desc-box-label">Product Description:</span>
                            <p>{p.description || 'No detailed description provided for this product.'}</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              ) : (
                (() => {
                  const matchingOrders = merchantOrders.filter(o => {
                    if (kpiModal === 'processing') return o.status === 'Processing'
                    if (kpiModal === 'on_the_way') return o.status === 'On the Way' || o.status === 'Shipped'
                    if (kpiModal === 'delivered') return o.status === 'Delivered'
                    return true
                  })

                  if (matchingOrders.length === 0) {
                    return (
                      <div className="shop-empty-state" style={{ padding: '36px 20px' }}>
                        <span className="empty-icon">
                          <IconPackage size={40} />
                        </span>
                        <h4>No customer orders in this position</h4>
                        <p>When community members order products in this fulfillment stage, full product details and descriptions will be listed here.</p>
                      </div>
                    )
                  }

                  const allItems = matchingOrders.flatMap(o =>
                    o.items.map((item, idx) => ({
                      ...item,
                      orderId: o.id,
                      orderCode: o.orderCode,
                      orderStatus: o.status,
                      customerName: o.shippingName,
                      customerCity: o.shippingCity,
                      customerAddress: o.shippingAddress,
                      customerPhone: o.shippingPhone,
                      orderDate: o.createdAt,
                      uniqueKey: `${o.id}-${item.id}-${idx}`,
                    }))
                  )

                  return (
                    <div className="kpi-product-details-list">
                      {allItems.map(item => (
                        <div key={item.uniqueKey} className="kpi-product-card">
                          <img
                            src={item.imageUrl || 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=700'}
                            alt={item.productName}
                            className="kpi-prod-thumb"
                          />
                          <div className="kpi-prod-info">
                            <div className="kpi-prod-header">
                              <h4>{item.productName}</h4>
                              <div className="kpi-pricing-breakdown">
                                <span className="kpi-unit-qty">{item.quantity} × ${item.price.toFixed(2)}</span>
                                <strong className="kpi-prod-price">${(item.price * item.quantity).toFixed(2)}</strong>
                              </div>
                            </div>
                            <div className="kpi-prod-badges">
                              <span className={`order-status-badge status-${item.orderStatus.toLowerCase().replace(/\s+/g, '-')}`}>
                                Position: {item.orderStatus}
                              </span>
                              <span className="order-context-pill">Order: <strong>{item.orderCode}</strong></span>
                              <span className="order-context-pill">Customer: {item.customerName} ({item.customerCity})</span>
                              <span className="order-context-pill">Phone: {item.customerPhone}</span>
                            </div>
                            <div className="kpi-prod-desc-box">
                              <span className="desc-box-label">Product Description:</span>
                              <p>{item.description || getProductDescription(item.productId) || 'High quality verified merchant item from Gather Store.'}</p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )
                })()
              )}
            </div>

            <div className="shop-modal-footer kpi-modal-footer">
              <button
                type="button"
                className="button button-secondary"
                onClick={() => setKpiModal(null)}
              >
                Close
              </button>
              {kpiModal === 'catalog' ? (
                <button
                  type="button"
                  className="button button-primary"
                  onClick={() => {
                    setKpiModal(null)
                    setMerchantSubTab('inventory')
                  }}
                >
                  <IconGrid size={15} />
                  <span>Go to Inventory & Catalog →</span>
                </button>
              ) : (
                <button
                  type="button"
                  className="button button-primary"
                  onClick={() => {
                    const targetFilter =
                      kpiModal === 'processing'
                        ? 'Processing'
                        : kpiModal === 'on_the_way'
                        ? 'On the Way'
                        : kpiModal === 'delivered'
                        ? 'Delivered'
                        : 'all'
                    setMerchantOrderStatusFilter(targetFilter)
                    setKpiModal(null)
                    setMerchantSubTab('orders')
                  }}
                >
                  <IconPackage size={15} />
                  <span>Manage in Customer Orders →</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* =========================================================
          SHOPIFY SAAS PLATFORM MODALS (10 EXTENSIONS)
          ========================================================= */}

      {/* 1. Commercial Invoice Modal */}
      {activeInvoiceOrder && (
        <InvoiceModal
          order={activeInvoiceOrder}
          shopName={userShop?.name || 'Gather Store'}
          onClose={() => setActiveInvoiceOrder(null)}
        />
      )}

      {/* 2. Live Courier Tracking Modal */}
      {activeTrackingOrder && (
        <CourierTrackingModal
          token={token || undefined}
          orderCode={activeTrackingOrder.orderCode}
          courierName={activeTrackingOrder.courierName || 'Steadfast Courier'}
          trackingId={activeTrackingOrder.trackingId}
          status={activeTrackingOrder.status || 'In Transit'}
          destinationCity={activeTrackingOrder.destinationCity || 'Dhaka'}
          onClose={() => setActiveTrackingOrder(null)}
        />
      )}

      {/* 2b. Add Courier API / Webhook Modal */}
      {showAddCourierModal && (
        <div className="shop-modal-overlay" onClick={() => setShowAddCourierModal(false)} style={{ zIndex: 1200 }}>
          <div className="shop-modal-dialog shop-wide-modal" onClick={e => e.stopPropagation()} style={{ maxWidth: '560px' }}>
            <div className="shop-modal-header">
              <div>
                <h3>Connect Courier API or Webhook</h3>
                <small>Owner-only real-time parcel tracking configuration</small>
              </div>
              <button type="button" className="shop-modal-close" onClick={() => setShowAddCourierModal(false)}>
                <IconClose size={16} />
              </button>
            </div>

            <form
              className="open-shop-form-scroll"
              onSubmit={async e => {
                e.preventDefault()
                if (!token || !courierProviderName.trim()) return
                setSavingCourier(true)
                try {
                  const created = await api.createMerchantCourier(token, {
                    provider_name: courierProviderName.trim(),
                    integration_type: courierIntegrationType,
                    api_base_url: courierApiBaseUrl.trim() || undefined,
                    api_key: courierApiKey.trim() || undefined,
                    api_secret: courierApiSecret.trim() || undefined,
                    outbound_webhook_url: courierOutboundWebhook.trim() || undefined,
                    is_active: true,
                  })
                  setMerchantCouriers(prev => [created, ...prev])
                  setShowAddCourierModal(false)
                  setCourierApiBaseUrl('')
                  setCourierApiKey('')
                  setCourierApiSecret('')
                  setCourierOutboundWebhook('')
                } catch (err: any) {
                  alert(err.message || 'Failed to save courier integration.')
                } finally {
                  setSavingCourier(false)
                }
              }}
            >
              <div className="checkout-input-row">
                <label>Quick Select Courier</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '4px' }}>
                  {['Steadfast Courier', 'Pathao Courier', 'RedX Logistics', 'DHL Express', 'Custom Courier'].map(preset => (
                    <button
                      key={preset}
                      type="button"
                      className={`button ${courierProviderName === preset ? 'button-primary' : 'button-secondary'}`}
                      style={{ padding: '6px 12px', fontSize: '12px', borderRadius: '9999px' }}
                      onClick={() => setCourierProviderName(preset === 'Custom Courier' ? '' : preset)}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div className="checkout-input-row">
                <label>Courier Provider *</label>
                <input
                  type="text"
                  required
                  value={courierProviderName}
                  onChange={e => setCourierProviderName(e.target.value)}
                  placeholder="e.g. Steadfast Courier, Pathao, RedX, DHL"
                />
              </div>

              <div className="checkout-input-row">
                <label>Integration Mode</label>
                <select
                  className="shop-select-field"
                  value={courierIntegrationType}
                  onChange={e => setCourierIntegrationType(e.target.value as 'api' | 'webhook' | 'both')}
                >
                  <option value="both">REST API + Inbound Webhook (Recommended)</option>
                  <option value="webhook">Inbound Webhook Only</option>
                  <option value="api">REST API Only</option>
                </select>
              </div>

              {courierIntegrationType !== 'webhook' && (
                <>
                  <div className="checkout-input-row">
                    <label>Courier API Base URL</label>
                    <input
                      type="url"
                      value={courierApiBaseUrl}
                      onChange={e => setCourierApiBaseUrl(e.target.value)}
                      placeholder="https://portal.steadfast.com.bd/api/v1"
                    />
                  </div>
                  <div className="checkout-input-grid" style={{ gap: '12px' }}>
                    <div className="checkout-input-row" style={{ marginBottom: 0 }}>
                      <label>API Key</label>
                      <input
                        type="text"
                        value={courierApiKey}
                        onChange={e => setCourierApiKey(e.target.value)}
                        placeholder="Enter courier API key"
                      />
                    </div>
                    <div className="checkout-input-row" style={{ marginBottom: 0 }}>
                      <label>API Secret</label>
                      <input
                        type="password"
                        value={courierApiSecret}
                        onChange={e => setCourierApiSecret(e.target.value)}
                        placeholder="Enter courier secret"
                      />
                    </div>
                  </div>
                </>
              )}

              {courierIntegrationType !== 'api' && (
                <div className="checkout-input-row" style={{ marginTop: '12px' }}>
                  <label>Your Courier Webhook URL</label>
                  <input
                    type="url"
                    value={courierOutboundWebhook}
                    onChange={e => setCourierOutboundWebhook(e.target.value)}
                    placeholder="https://your-courier-webhook.com/tracking"
                  />
                  <small style={{ color: 'var(--muted)', fontSize: '11.5px', marginTop: '4px', display: 'block' }}>
                    Enter your courier webhook URL, and an Inbound Webhook URL will also be generated automatically for live tracking callbacks.
                  </small>
                </div>
              )}

              <div className="open-shop-actions">
                <button type="button" className="button button-secondary" onClick={() => setShowAddCourierModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="button button-primary" disabled={savingCourier}>
                  <IconTruck size={15} />
                  <span>{savingCourier ? 'Connecting...' : 'Save Courier Integration'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 3. Storefront Builder & Visual Themes Modal */}
      {showStoreBuilderModal && (
        <StoreBuilderModal
          shopName={userShop?.name || 'Gather Store'}
          shopSlug={userShop?.name?.toLowerCase().replace(/\s+/g, '-') || 'gather-store'}
          currentConfig={storeThemeConfig}
          onSaveConfig={(cfg) => {
            setStoreThemeConfig(cfg)
            localStorage.setItem('gather_merchant_theme_config', JSON.stringify(cfg))
            setShowStoreBuilderModal(false)
          }}
          onClose={() => setShowStoreBuilderModal(false)}
        />
      )}

      {/* 4. Marketing, Coupons & Email Promotions Modal */}
      {showMarketingModal && (
        <MarketingModal
          coupons={coupons}
          onAddCoupon={(c) => {
            const updated = [c, ...coupons]
            setCoupons(updated)
            localStorage.setItem('gather_merchant_coupons', JSON.stringify(updated))
          }}
          onToggleCoupon={(id) => {
            const updated = coupons.map(c => c.id === id ? { ...c, isActive: !c.isActive } : c)
            setCoupons(updated)
            localStorage.setItem('gather_merchant_coupons', JSON.stringify(updated))
          }}
          onDeleteCoupon={(id) => {
            const updated = coupons.filter(c => c.id !== id)
            setCoupons(updated)
            localStorage.setItem('gather_merchant_coupons', JSON.stringify(updated))
          }}
          onClose={() => setShowMarketingModal(false)}
        />
      )}

      {/* 5. Store Staff & Roles Management Modal */}
      {showStaffModal && (
        <StaffManagementModal
          staffList={staffList}
          onAddStaff={(member) => {
            const updated = [...staffList, member]
            setStaffList(updated)
            localStorage.setItem('gather_merchant_staff', JSON.stringify(updated))
          }}
          onRemoveStaff={(id) => {
            const updated = staffList.filter(s => s.id !== id)
            setStaffList(updated)
            localStorage.setItem('gather_merchant_staff', JSON.stringify(updated))
          }}
          onClose={() => setShowStaffModal(false)}
        />
      )}

      {/* 6. Shopify App Store Modal */}
      {showAppStoreModal && (
        <AppStoreModal
          apps={merchantAppsList}
          onToggleApp={(appId) => {
            const updated = installedApps.includes(appId)
              ? installedApps.filter(id => id !== appId)
              : [...installedApps, appId]
            setInstalledApps(updated)
            localStorage.setItem('gather_merchant_installed_apps', JSON.stringify(updated))
          }}
          onClose={() => setShowAppStoreModal(false)}
        />
      )}

      {/* 7. Developer & Webhooks Console Modal */}
      {showDeveloperModal && (
        <DeveloperModal
          shopSlug={userShop?.name?.toLowerCase().replace(/\s+/g, '-') || 'gather-store'}
          onClose={() => setShowDeveloperModal(false)}
        />
      )}

      {/* 8. Finances & Merchant Payouts Modal */}
      {showFinanceModal && (
        <FinanceModal
          netRevenue={merchantStats.totalRevenue || 12450.00}
          onClose={() => setShowFinanceModal(false)}
        />
      )}

      {/* 9. B2C Loyalty Rewards & VIP Club Modal */}
      {showLoyaltyModal && (
        <B2CLoyaltyModal
          onClose={() => setShowLoyaltyModal(false)}
        />
      )}

      {/* 10. SaaS Subscription & Limits Modal */}
      {showSubscriptionModal && (
        <SubscriptionModal
          currentPlan={saasPlan}
          onSelectPlan={(plan) => {
            setSaasPlan(plan)
            localStorage.setItem('gather_merchant_saas_plan', plan)
            setShowSubscriptionModal(false)
          }}
          onClose={() => setShowSubscriptionModal(false)}
        />
      )}
    </div>
  )
}
