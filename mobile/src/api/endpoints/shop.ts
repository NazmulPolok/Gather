import type { HttpClient } from '../http';
import {
  mapAnalytics,
  mapMerchantOrder,
  mapMerchantOrders,
  mapMyShop,
  mapOrder,
  mapOrders,
  mapProduct,
  mapProducts,
  mapShop,
  mapTracking,
} from '../shopMappers';
import type {
  CheckoutInput,
  OrderStatus,
  ProductInput,
  ProductQuery,
  ShopInput,
} from '../types/shop';

export const PRODUCT_PAGE_SIZE = 20;

const shopBody = (s: Partial<ShopInput>) => ({
  name: s.name,
  tagline: s.tagline,
  category: s.category,
  description: s.description,
  email: s.email,
  phone: s.phone,
  address: s.address,
  city: s.city,
  logo_url: s.logoUrl,
  cover_url: s.coverUrl,
  return_policy: s.returnPolicy,
});

const productBody = (p: Partial<ProductInput>) => ({
  name: p.name,
  category: p.category,
  price: p.price,
  original_price: p.originalPrice,
  badge: p.badge,
  description: p.description,
  image_url: p.imageUrl,
  in_stock: p.inStock,
});

/** Everything under `/api/shop`. Image uploads go through `uploadFile` to `/api/shop/upload`. */
export function createShopApi(http: HttpClient) {
  return {
    // --- shops
    myShop: async () => mapMyShop(await http.request('/api/shop/me')),
    createShop: async (input: ShopInput) =>
      mapShop(await http.request('/api/shop', { method: 'POST', body: shopBody(input) })),
    updateShop: async (patch: Partial<ShopInput>) =>
      mapShop(await http.request('/api/shop/me', { method: 'PATCH', body: shopBody(patch) })),
    publicShop: async (idOrSlug: string) =>
      mapShop(await http.request(`/api/shop/public/${encodeURIComponent(idOrSlug)}`)),

    // --- catalog (public; the server has no single-product endpoint)
    products: async (q: ProductQuery = {}) => {
      const params = new URLSearchParams();
      if (q.category && q.category !== 'all') params.set('category', q.category);
      if (q.query?.trim()) params.set('query', q.query.trim());
      if (q.shopId !== undefined) params.set('shop_id', String(q.shopId));
      if (q.sort) params.set('sort_by', q.sort);
      params.set('limit', String(q.limit ?? PRODUCT_PAGE_SIZE));
      params.set('offset', String(q.offset ?? 0));
      return mapProducts(await http.request(`/api/shop/products?${params.toString()}`));
    },
    createProduct: async (input: ProductInput) =>
      mapProduct(
        await http.request('/api/shop/products', { method: 'POST', body: productBody(input) }),
      ),
    updateProduct: async (id: number, patch: Partial<ProductInput>) =>
      mapProduct(
        await http.request(`/api/shop/products/${id}`, {
          method: 'PATCH',
          body: productBody(patch),
        }),
      ),
    deleteProduct: (id: number) =>
      http.request<unknown>(`/api/shop/products/${id}`, { method: 'DELETE' }),

    // --- customer orders
    placeOrder: async (input: CheckoutInput) =>
      mapOrder(
        await http.request('/api/shop/orders', {
          method: 'POST',
          body: {
            shipping_name: input.shipping.name,
            shipping_phone: input.shipping.phone,
            shipping_address: input.shipping.address,
            shipping_city: input.shipping.city,
            // The only method the server actually supports: there is no payment gateway.
            payment_method: 'cod',
            // Ids and quantities only. Names and prices are read from the database.
            items: input.items.map((i) => ({ product_id: i.productId, quantity: i.quantity })),
          },
        }),
      ),
    myOrders: async () => mapOrders(await http.request('/api/shop/orders/me')),
    tracking: async (code: string) =>
      mapTracking(await http.request(`/api/shop/orders/${encodeURIComponent(code)}/tracking`)),

    // --- merchant
    merchantOrders: async () => mapMerchantOrders(await http.request('/api/shop/merchant/orders')),
    setOrderStatus: async (orderId: number, status: OrderStatus) =>
      mapMerchantOrder(
        await http.request(`/api/shop/merchant/orders/${orderId}/status`, {
          method: 'PATCH',
          body: { status },
        }),
      ),
    analytics: async () => mapAnalytics(await http.request('/api/shop/merchant/analytics')),
  };
}

export type ShopApi = ReturnType<typeof createShopApi>;
