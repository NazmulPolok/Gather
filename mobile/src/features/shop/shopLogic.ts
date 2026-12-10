import type {
  CheckoutInput,
  MerchantAnalytics,
  MerchantOrder,
  OrderStatus,
  Product,
  ProductInput,
  Shop,
  ShippingDetails,
  Tracking,
} from '@/api/types/shop';
import { ORDER_STATUSES } from '@/api/types/shop';

// ---------------------------------------------------------------------------
// Money. The backend works in dollars (`$` in chat shares, the web UI and order totals).
// ---------------------------------------------------------------------------

export const CURRENCY = '$';

export function formatMoney(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const sign = safe < 0 ? '-' : '';
  return `${sign}${CURRENCY}${Math.abs(safe).toFixed(2)}`;
}

const toCents = (amount: number): number => Math.round(amount * 100);
const fromCents = (cents: number): number => cents / 100;

export const SHOP_CATEGORIES = ['Electronics', 'Gaming', 'Apparel', 'Gadgets'] as const;

/** Percent off when a product shows a higher original price, otherwise null. */
export function discountPercent(p: Pick<Product, 'price' | 'originalPrice'>): number | null {
  if (p.originalPrice === null || p.originalPrice <= p.price || p.originalPrice <= 0) return null;
  const pct = Math.round((1 - p.price / p.originalPrice) * 100);
  return pct > 0 ? pct : null;
}

// ---------------------------------------------------------------------------
// Cart. Lines keep a display snapshot; the server re-prices every order from the database.
// ---------------------------------------------------------------------------

export const MIN_QUANTITY = 1;
export const MAX_QUANTITY = 100;
/** Mirrors backend/app/routers/shop.py. Shown only as an estimate: the server decides. */
export const FREE_SHIPPING_THRESHOLD = 50;
export const STANDARD_SHIPPING_FEE = 9.99;

export type CartLine = {
  productId: number;
  name: string;
  price: number;
  imageUrl: string;
  shopName: string;
  quantity: number;
};

export const cartKey = (userId: number): string => `cart:${userId}`;

export const clampQuantity = (q: number): number =>
  Math.min(MAX_QUANTITY, Math.max(MIN_QUANTITY, Math.trunc(Number.isFinite(q) ? q : MIN_QUANTITY)));

export function addToCart(
  lines: readonly CartLine[],
  product: Pick<Product, 'id' | 'name' | 'price' | 'imageUrl' | 'shopName'>,
  quantity = 1,
): CartLine[] {
  const existing = lines.find((l) => l.productId === product.id);
  if (existing) {
    return lines.map((l) =>
      l.productId === product.id
        ? { ...l, price: product.price, quantity: clampQuantity(l.quantity + quantity) }
        : l,
    );
  }
  return [
    ...lines,
    {
      productId: product.id,
      name: product.name,
      price: product.price,
      imageUrl: product.imageUrl,
      shopName: product.shopName,
      quantity: clampQuantity(quantity),
    },
  ];
}

export const setLineQuantity = (
  lines: readonly CartLine[],
  productId: number,
  quantity: number,
): CartLine[] =>
  lines.map((l) => (l.productId === productId ? { ...l, quantity: clampQuantity(quantity) } : l));

export const removeLine = (lines: readonly CartLine[], productId: number): CartLine[] =>
  lines.filter((l) => l.productId !== productId);

export const cartCount = (lines: readonly CartLine[]): number =>
  lines.reduce((n, l) => n + l.quantity, 0);

/** Integer cents internally, so 0.1 + 0.2 style drift never reaches the screen. */
export const cartSubtotal = (lines: readonly CartLine[]): number =>
  fromCents(lines.reduce((sum, l) => sum + toCents(l.price) * l.quantity, 0));

/** Same rule as the server: free when the subtotal is over the threshold. An estimate, not a promise. */
export function estimateShipping(subtotal: number): number {
  if (subtotal <= 0) return 0;
  return toCents(subtotal) > toCents(FREE_SHIPPING_THRESHOLD) ? 0 : STANDARD_SHIPPING_FEE;
}

export const estimateTotal = (lines: readonly CartLine[]): number => {
  const subtotal = cartSubtotal(lines);
  return fromCents(toCents(subtotal) + toCents(estimateShipping(subtotal)));
};

export const serializeCart = (lines: readonly CartLine[]): string => JSON.stringify(lines);

/** Reads a stored cart. Anything malformed is dropped rather than crashing the app. */
export function parseCart(raw: string | undefined): CartLine[] {
  if (!raw) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  const seen = new Set<number>();
  const lines: CartLine[] = [];
  for (const item of data) {
    if (typeof item !== 'object' || item === null) continue;
    const l = item as Record<string, unknown>;
    if (
      typeof l.productId !== 'number' ||
      !Number.isInteger(l.productId) ||
      l.productId <= 0 ||
      seen.has(l.productId) ||
      typeof l.name !== 'string' ||
      typeof l.price !== 'number' ||
      !Number.isFinite(l.price) ||
      l.price < 0 ||
      typeof l.quantity !== 'number'
    )
      continue;
    seen.add(l.productId);
    lines.push({
      productId: l.productId,
      name: l.name,
      price: l.price,
      imageUrl: typeof l.imageUrl === 'string' ? l.imageUrl : '',
      shopName: typeof l.shopName === 'string' ? l.shopName : '',
      quantity: clampQuantity(l.quantity),
    });
  }
  return lines;
}

// ---------------------------------------------------------------------------
// Checkout (rules mirror backend schemas/shop.py OrderCreate)
// ---------------------------------------------------------------------------

export type ShippingErrors = Partial<Record<keyof ShippingDetails, string>>;

export function validateShipping(s: ShippingDetails): ShippingErrors {
  const e: ShippingErrors = {};
  const name = s.name.trim();
  const phone = s.phone.trim();
  const address = s.address.trim();
  const city = s.city.trim();
  if (name.length < 2) e.name = 'Enter the recipient name.';
  else if (name.length > 100) e.name = 'Use at most 100 characters.';
  if (phone.length < 5) e.phone = 'Enter a phone number we can reach.';
  else if (phone.length > 50) e.phone = 'Use at most 50 characters.';
  if (address.length < 3) e.address = 'Enter the delivery address.';
  else if (address.length > 255) e.address = 'Use at most 255 characters.';
  if (city.length < 2) e.city = 'Enter the city.';
  else if (city.length > 100) e.city = 'Use at most 100 characters.';
  return e;
}

export const hasErrors = (e: object): boolean => Object.keys(e).length > 0;

/** Payload for placing an order: trimmed shipping details and `{productId, quantity}` only. No prices. */
export function buildCheckoutInput(
  shipping: ShippingDetails,
  lines: readonly CartLine[],
): CheckoutInput {
  return {
    shipping: {
      name: shipping.name.trim(),
      phone: shipping.phone.trim(),
      address: shipping.address.trim(),
      city: shipping.city.trim(),
    },
    items: lines.map((l) => ({ productId: l.productId, quantity: clampQuantity(l.quantity) })),
  };
}

/** The only payment method the backend really supports. */
export const PAYMENT_METHODS = [{ value: 'cod', label: 'Cash on delivery' }] as const;

export const paymentLabel = (method: string): string =>
  method === 'cod' ? 'Cash on delivery' : method;

// ---------------------------------------------------------------------------
// Order status
// ---------------------------------------------------------------------------

export const isKnownStatus = (s: string): s is OrderStatus =>
  (ORDER_STATUSES as readonly string[]).includes(s);

export type StepState = 'done' | 'current' | 'upcoming';

/** Read-only stepper for buyers: Processing, On the Way, Delivered. An unknown status shows no progress. */
export function statusSteps(status: string): { label: OrderStatus; state: StepState }[] {
  const index = ORDER_STATUSES.findIndex((s) => s.toLowerCase() === status.trim().toLowerCase());
  return ORDER_STATUSES.map((label, i) => ({
    label,
    state: index < 0 ? 'upcoming' : i < index ? 'done' : i === index ? 'current' : 'upcoming',
  }));
}

/** Returns new arrays; the original is untouched, which is what makes a rollback a simple snapshot restore. */
export function applyOrderStatus(
  orders: readonly MerchantOrder[],
  orderId: number,
  status: OrderStatus,
): MerchantOrder[] {
  return orders.map((o) => (o.id === orderId ? { ...o, status } : o));
}

const bucket = (s: string): 'processing' | 'onTheWay' | 'delivered' | null => {
  const v = s.trim().toLowerCase();
  if (v === 'processing') return 'processing';
  if (v === 'on the way' || v === 'shipped') return 'onTheWay';
  if (v === 'delivered') return 'delivered';
  return null;
};

/** Moves one order between the dashboard counters, mirroring the server's counting. */
export function shiftAnalytics(
  a: MerchantAnalytics,
  from: string,
  to: OrderStatus,
): MerchantAnalytics {
  const next = { ...a };
  const key = {
    processing: 'processingCount',
    onTheWay: 'onTheWayCount',
    delivered: 'deliveredCount',
  } as const;
  const f = bucket(from);
  const t = bucket(to);
  if (f === t) return next;
  if (f) next[key[f]] = Math.max(0, next[key[f]] - 1);
  if (t) next[key[t]] += 1;
  return next;
}

export type StatusFilter = 'all' | OrderStatus;

export function filterMerchantOrders(
  orders: readonly MerchantOrder[],
  filter: { status: StatusFilter; query: string },
): MerchantOrder[] {
  const words = filter.query.toLowerCase().split(/\s+/).filter(Boolean);
  return orders.filter((o) => {
    if (filter.status !== 'all' && bucket(o.status) !== bucket(filter.status)) return false;
    if (words.length === 0) return true;
    const hay = [
      o.code,
      o.shipping.name,
      o.shipping.city,
      o.shipping.phone,
      ...o.items.map((i) => i.productName),
    ]
      .join(' ')
      .toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}

// ---------------------------------------------------------------------------
// Tracking: show only what the server returns
// ---------------------------------------------------------------------------

export const NOT_ASSIGNED = 'Not assigned yet';

export function trackingSummary(t: Tracking | undefined): {
  courier: string;
  trackingId: string;
  events: Tracking['checkpoints'];
  emptyMessage: string | null;
} {
  const courier = t?.courierName.trim() || NOT_ASSIGNED;
  const trackingId = t?.trackingId.trim() || NOT_ASSIGNED;
  const events = t?.checkpoints ?? [];
  return {
    courier,
    trackingId,
    events,
    emptyMessage: events.length === 0 ? 'No tracking updates yet.' : null,
  };
}

// ---------------------------------------------------------------------------
// Ownership gating. Merchant tools exist only for the owner of the shop `GET /api/shop/me` returns.
// ---------------------------------------------------------------------------

export const isShopOwner = (shop: Pick<Shop, 'ownerId'> | null | undefined, meId: number | undefined) =>
  !!shop && meId !== undefined && shop.ownerId === meId;

export const ownsProduct = (
  product: Pick<Product, 'shopId'>,
  shop: Pick<Shop, 'id'> | null | undefined,
): boolean => !!shop && product.shopId === shop.id;

// ---------------------------------------------------------------------------
// Merchant forms (rules mirror backend schemas/shop.py)
// ---------------------------------------------------------------------------

/** "12", "12.5" and "12.50" are accepted. Anything else is not a price. */
export function parseMoneyInput(text: string): number | null {
  const t = text.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

export type ProductFormState = {
  name: string;
  category: string;
  price: string;
  originalPrice: string;
  badge: string;
  description: string;
  imageUrl: string;
  inStock: boolean;
};

export type ProductFormErrors = Partial<Record<keyof ProductFormState, string>>;

export function validateProductForm(f: ProductFormState): ProductFormErrors {
  const e: ProductFormErrors = {};
  const name = f.name.trim();
  if (name.length < 2) e.name = 'Enter a product name.';
  else if (name.length > 255) e.name = 'Use at most 255 characters.';
  if (!f.category.trim()) e.category = 'Choose a category.';
  const price = parseMoneyInput(f.price);
  if (price === null || price <= 0) e.price = 'Enter a price above 0, like 19.99.';
  if (f.originalPrice.trim()) {
    const original = parseMoneyInput(f.originalPrice);
    if (original === null) e.originalPrice = 'Enter a price like 29.99, or leave it empty.';
    else if (price !== null && original <= price)
      e.originalPrice = 'The original price must be higher than the price.';
  }
  if (!f.imageUrl.trim()) e.imageUrl = 'Add a product photo.';
  return e;
}

export function toProductInput(f: ProductFormState): ProductInput {
  const original = f.originalPrice.trim() ? parseMoneyInput(f.originalPrice) : null;
  return {
    name: f.name.trim(),
    category: f.category.trim(),
    price: parseMoneyInput(f.price) ?? 0,
    originalPrice: original,
    badge: f.badge.trim() || null,
    description: f.description.trim() || null,
    imageUrl: f.imageUrl.trim(),
    inStock: f.inStock,
  };
}

export const emptyProductForm = (): ProductFormState => ({
  name: '',
  category: SHOP_CATEGORIES[0],
  price: '',
  originalPrice: '',
  badge: '',
  description: '',
  imageUrl: '',
  inStock: true,
});

export const productToForm = (p: Product): ProductFormState => ({
  name: p.name,
  category: p.category,
  price: p.price.toFixed(2),
  originalPrice: p.originalPrice !== null ? p.originalPrice.toFixed(2) : '',
  badge: p.badge ?? '',
  description: p.description ?? '',
  imageUrl: p.imageUrl,
  inStock: p.inStock,
});

export type ShopFormErrors = Partial<Record<'name' | 'email' | 'phone', string>>;

export function validateShopForm(f: { name: string; email: string; phone: string }): ShopFormErrors {
  const e: ShopFormErrors = {};
  const name = f.name.trim();
  if (name.length < 2) e.name = 'Enter a shop name (at least 2 characters).';
  else if (name.length > 100) e.name = 'Use at most 100 characters.';
  if (f.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim()))
    e.email = 'Enter a valid email, or leave it empty.';
  if (f.phone.trim().length > 50) e.phone = 'Use at most 50 characters.';
  return e;
}

// ---------------------------------------------------------------------------
// Product search over a loaded list is not needed: the server filters. Small helpers only.
// ---------------------------------------------------------------------------

/** A product can be ordered only when it is in stock. */
export const canBuy = (p: Pick<Product, 'inStock'>): boolean => p.inStock;

/** Order lines that point at products no longer sold (price snapshot only). Used for a gentle cart notice. */
export const outOfStockLines = (
  lines: readonly CartLine[],
  products: readonly Pick<Product, 'id' | 'inStock'>[],
): CartLine[] =>
  lines.filter((l) => {
    const p = products.find((x) => x.id === l.productId);
    return p !== undefined && !p.inStock;
  });
