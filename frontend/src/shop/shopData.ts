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

export const PRODUCT_PAGE_SIZE = 24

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
export const LOGO_PRESETS = [
  { label: 'Cyber Tech', url: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=150' },
  { label: 'Pro Gamer', url: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=150' },
  { label: 'Minimalist', url: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?w=150' },
  { label: 'Gadget Lab', url: 'https://images.unsplash.com/photo-1519389950473-47ba0277781c?w=150' },
]

// Preset banner gradients
export const BANNER_PRESETS = [
  { id: 'blue', label: 'Deep Blue', css: 'linear-gradient(135deg, #1e3a8a, #0284c7)' },
  { id: 'dark', label: 'Obsidian Slate', css: 'linear-gradient(135deg, #0f172a, #334155)' },
  { id: 'violet', label: 'Cyber Violet', css: 'linear-gradient(135deg, #312e81, #7c3aed)' },
  { id: 'emerald', label: 'Emerald Sleek', css: 'linear-gradient(135deg, #064e3b, #059669)' },
]
