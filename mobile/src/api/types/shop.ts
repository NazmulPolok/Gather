/** The only statuses the backend accepts from a merchant, in order. */
export const ORDER_STATUSES = ['Processing', 'On the Way', 'Delivered'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export type Shop = {
  id: number;
  ownerId: number;
  ownerUsername: string;
  name: string;
  slug: string;
  tagline: string | null;
  category: string;
  description: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  logoUrl: string | null;
  coverUrl: string | null;
  returnPolicy: string | null;
  status: string;
  createdAt: string;
  productsCount: number;
};

export type Product = {
  id: number;
  shopId: number | null;
  shopName: string;
  name: string;
  category: string;
  price: number;
  originalPrice: number | null;
  badge: string | null;
  description: string | null;
  imageUrl: string;
  inStock: boolean;
  createdAt: string;
};

export type OrderItem = {
  id: number;
  productId: number | null;
  productName: string;
  price: number;
  quantity: number;
  imageUrl: string | null;
};

export type ShippingDetails = { name: string; phone: string; address: string; city: string };

export type Order = {
  id: number;
  code: string;
  userId: number;
  /** Includes shipping. Computed by the server. */
  total: number;
  shipping: ShippingDetails;
  paymentMethod: string;
  /** Kept as the server's text: an unknown value must still render. */
  status: string;
  createdAt: string;
  items: OrderItem[];
};

export type MerchantOrder = Omit<Order, 'items'> & {
  /** What this shop earns from the order (its own items only). */
  merchantSubtotal: number;
  items: (OrderItem & { description: string | null })[];
};

export type MerchantAnalytics = {
  totalOrders: number;
  totalRevenue: number;
  processingCount: number;
  onTheWayCount: number;
  deliveredCount: number;
  totalProducts: number;
};

export type TrackingCheckpoint = { title: string; desc: string; time: string; done: boolean };

export type Tracking = {
  orderCode: string;
  courierName: string;
  trackingId: string;
  status: string;
  destinationCity: string;
  checkpoints: TrackingCheckpoint[];
};

export type ProductSort = 'featured' | 'price-low' | 'price-high';

export type ProductQuery = {
  category?: string;
  query?: string;
  shopId?: number;
  sort?: ProductSort;
  limit?: number;
  offset?: number;
};

/** What goes to `POST /api/shop/orders`. Items carry no prices or names: the server reads them. */
export type CheckoutInput = {
  shipping: ShippingDetails;
  items: { productId: number; quantity: number }[];
};

export type ShopInput = {
  name: string;
  tagline?: string | null;
  category?: string;
  description?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  city?: string | null;
  logoUrl?: string | null;
  coverUrl?: string | null;
  returnPolicy?: string | null;
};

export type ProductInput = {
  name: string;
  category: string;
  price: number;
  originalPrice?: number | null;
  badge?: string | null;
  description?: string | null;
  imageUrl: string;
  inStock: boolean;
};
