import { z } from 'zod';

import type {
  MerchantAnalytics,
  MerchantOrder,
  Order,
  OrderItem,
  Product,
  Shop,
  Tracking,
} from './types/shop';

const ns = z.string().nullable().optional();
const empty = (v: string | null | undefined): string | null => (v ? v : null);

const shopSchema = z.object({
  id: z.number(),
  owner_id: z.number(),
  owner_username: z.string().default(''),
  name: z.string(),
  slug: z.string(),
  tagline: ns,
  category: z.string().default('Electronics'),
  description: ns,
  email: ns,
  phone: ns,
  address: ns,
  city: ns,
  logo_url: ns,
  cover_url: ns,
  return_policy: ns,
  status: z.string().default('active'),
  created_at: z.string(),
  products_count: z.number().default(0),
});

function toShop(s: z.infer<typeof shopSchema>): Shop {
  return {
    id: s.id,
    ownerId: s.owner_id,
    ownerUsername: s.owner_username,
    name: s.name,
    slug: s.slug,
    tagline: empty(s.tagline),
    category: s.category,
    description: empty(s.description),
    email: empty(s.email),
    phone: empty(s.phone),
    address: empty(s.address),
    city: empty(s.city),
    logoUrl: empty(s.logo_url),
    coverUrl: empty(s.cover_url),
    returnPolicy: empty(s.return_policy),
    status: s.status,
    createdAt: s.created_at,
    productsCount: s.products_count,
  };
}

export const mapShop = (raw: unknown): Shop => toShop(shopSchema.parse(raw));
/** `GET /api/shop/me` answers `null` when the user has no shop. */
export const mapMyShop = (raw: unknown): Shop | null => (raw == null ? null : mapShop(raw));

const productSchema = z.object({
  id: z.number(),
  shop_id: z.number().nullable().optional(),
  shop_name: ns,
  name: z.string(),
  category: z.string().default(''),
  price: z.number(),
  original_price: z.number().nullable().optional(),
  badge: ns,
  description: ns,
  image_url: z.string().default(''),
  in_stock: z.boolean().default(true),
  created_at: z.string(),
});

export function mapProduct(raw: unknown): Product {
  const p = productSchema.parse(raw);
  return {
    id: p.id,
    shopId: p.shop_id ?? null,
    shopName: p.shop_name || 'Gather Marketplace',
    name: p.name,
    category: p.category,
    price: p.price,
    originalPrice: p.original_price ?? null,
    badge: empty(p.badge),
    description: empty(p.description),
    imageUrl: p.image_url,
    inStock: p.in_stock,
    createdAt: p.created_at,
  };
}

export const mapProducts = (raw: unknown): Product[] =>
  z.array(z.unknown()).parse(raw).map(mapProduct);

const itemSchema = z.object({
  id: z.number(),
  product_id: z.number().nullable().optional(),
  product_name: z.string(),
  price: z.number(),
  quantity: z.number(),
  image_url: ns,
  description: ns,
});

const toItem = (i: z.infer<typeof itemSchema>): OrderItem => ({
  id: i.id,
  productId: i.product_id ?? null,
  productName: i.product_name,
  price: i.price,
  quantity: i.quantity,
  imageUrl: empty(i.image_url),
});

const orderBase = z.object({
  id: z.number(),
  order_code: z.string(),
  user_id: z.number(),
  total_amount: z.number(),
  shipping_name: z.string(),
  shipping_phone: z.string(),
  shipping_address: z.string(),
  shipping_city: z.string(),
  payment_method: z.string().default('cod'),
  status: z.string(),
  created_at: z.string(),
});

const orderSchema = orderBase.extend({ items: z.array(itemSchema).default([]) });
const merchantOrderSchema = orderBase.extend({
  merchant_subtotal: z.number(),
  items: z.array(itemSchema).default([]),
});

const toBase = (o: z.infer<typeof orderBase>) => ({
  id: o.id,
  code: o.order_code,
  userId: o.user_id,
  total: o.total_amount,
  shipping: {
    name: o.shipping_name,
    phone: o.shipping_phone,
    address: o.shipping_address,
    city: o.shipping_city,
  },
  paymentMethod: o.payment_method,
  status: o.status,
  createdAt: o.created_at,
});

export function mapOrder(raw: unknown): Order {
  const o = orderSchema.parse(raw);
  return { ...toBase(o), items: o.items.map(toItem) };
}
export const mapOrders = (raw: unknown): Order[] => z.array(z.unknown()).parse(raw).map(mapOrder);

export function mapMerchantOrder(raw: unknown): MerchantOrder {
  const o = merchantOrderSchema.parse(raw);
  return {
    ...toBase(o),
    merchantSubtotal: o.merchant_subtotal,
    items: o.items.map((i) => ({ ...toItem(i), description: empty(i.description) })),
  };
}
export const mapMerchantOrders = (raw: unknown): MerchantOrder[] =>
  z.array(z.unknown()).parse(raw).map(mapMerchantOrder);

export function mapAnalytics(raw: unknown): MerchantAnalytics {
  const a = z
    .object({
      total_orders: z.number(),
      total_revenue: z.number(),
      processing_count: z.number(),
      on_the_way_count: z.number(),
      delivered_count: z.number(),
      total_products: z.number(),
    })
    .parse(raw);
  return {
    totalOrders: a.total_orders,
    totalRevenue: a.total_revenue,
    processingCount: a.processing_count,
    onTheWayCount: a.on_the_way_count,
    deliveredCount: a.delivered_count,
    totalProducts: a.total_products,
  };
}

export function mapTracking(raw: unknown): Tracking {
  const t = z
    .object({
      order_code: z.string(),
      courier_name: z.string(),
      tracking_id: z.string(),
      status: z.string(),
      destination_city: z.string(),
      checkpoints: z
        .array(
          z.object({
            title: z.string(),
            desc: z.string().default(''),
            time: z.string().default(''),
            done: z.boolean().default(false),
          }),
        )
        .default([]),
    })
    .parse(raw);
  return {
    orderCode: t.order_code,
    courierName: t.courier_name,
    trackingId: t.tracking_id,
    status: t.status,
    destinationCity: t.destination_city,
    checkpoints: t.checkpoints,
  };
}
