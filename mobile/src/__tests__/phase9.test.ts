import { mapMerchantOrder, mapMyShop, mapOrder, mapProduct, mapTracking } from '@/api/shopMappers';
import type { MerchantAnalytics, MerchantOrder, Tracking } from '@/api/types/shop';
import { buildProductShare, parseProductShare } from '@/features/chat/productMarker';
import { routeForPush } from '@/features/push/routing';
import {
  addToCart,
  applyOrderStatus,
  buildCheckoutInput,
  cartCount,
  cartKey,
  cartSubtotal,
  clampQuantity,
  discountPercent,
  emptyProductForm,
  estimateShipping,
  estimateTotal,
  filterMerchantOrders,
  formatMoney,
  hasErrors,
  isShopOwner,
  ownsProduct,
  parseCart,
  parseMoneyInput,
  removeLine,
  serializeCart,
  setLineQuantity,
  shiftAnalytics,
  statusSteps,
  toProductInput,
  trackingSummary,
  validateProductForm,
  validateShipping,
} from '@/features/shop/shopLogic';

const product = { id: 1, name: 'Widget', price: 10, imageUrl: '/p.png', shopName: 'Shop' };

describe('money and cart', () => {
  it('formats dollars', () => {
    expect(formatMoney(9.99)).toBe('$9.99');
    expect(formatMoney(0)).toBe('$0.00');
    expect(formatMoney(NaN)).toBe('$0.00');
    expect(formatMoney(-2.5)).toBe('-$2.50');
  });
  it('merges lines and clamps quantity', () => {
    let lines = addToCart([], product);
    lines = addToCart(lines, product, 2);
    expect(lines).toHaveLength(1);
    expect(cartCount(lines)).toBe(3);
    expect(setLineQuantity(lines, 1, 500)[0]?.quantity).toBe(100);
    expect(setLineQuantity(lines, 1, 0)[0]?.quantity).toBe(1);
    expect(clampQuantity(NaN)).toBe(1);
    expect(removeLine(lines, 1)).toEqual([]);
  });
  it('sums without float drift and estimates shipping like the server', () => {
    const lines = addToCart(addToCart([], { ...product, price: 0.1 }, 3), { ...product, id: 2, price: 0.2 });
    expect(cartSubtotal(lines)).toBe(0.5);
    expect(estimateShipping(50)).toBe(9.99);
    expect(estimateShipping(50.01)).toBe(0);
    expect(estimateShipping(0)).toBe(0);
    expect(estimateTotal(addToCart([], product, 2))).toBe(29.99);
  });
  it('round-trips through storage and survives garbage', () => {
    const lines = addToCart([], product, 2);
    expect(parseCart(serializeCart(lines))).toEqual(lines);
    expect(parseCart(undefined)).toEqual([]);
    expect(parseCart('not json')).toEqual([]);
    expect(parseCart('{"a":1}')).toEqual([]);
    const bad = JSON.stringify([{ productId: 1, name: 'x', price: -1, quantity: 1 }, { productId: 2, name: 'ok', price: 1, quantity: 999 }, { productId: 2, name: 'dup', price: 1, quantity: 1 }]);
    const parsed = parseCart(bad);
    expect(parsed).toHaveLength(1);
    expect(parsed[0]?.quantity).toBe(100);
  });
  it('keys the cart per user', () => {
    expect(cartKey(7)).toBe('cart:7');
  });
  it('computes discounts only when the original is higher', () => {
    expect(discountPercent({ price: 75, originalPrice: 100 })).toBe(25);
    expect(discountPercent({ price: 100, originalPrice: 100 })).toBeNull();
    expect(discountPercent({ price: 10, originalPrice: null })).toBeNull();
  });
});

describe('checkout', () => {
  const good = { name: 'Sam Lee', phone: '0123456', address: '1 Road', city: 'Sylhet' };
  it('validates shipping', () => {
    expect(hasErrors(validateShipping(good))).toBe(false);
    const e = validateShipping({ name: '', phone: '1', address: '', city: '' });
    expect(Object.keys(e).sort()).toEqual(['address', 'city', 'name', 'phone']);
  });
  it('sends ids and quantities only, never prices', () => {
    const input = buildCheckoutInput({ ...good, name: '  Sam Lee ' }, addToCart([], product, 2));
    expect(input.shipping.name).toBe('Sam Lee');
    expect(input.items).toEqual([{ productId: 1, quantity: 2 }]);
    expect(JSON.stringify(input)).not.toMatch(/price/i);
  });
});

describe('status and tracking', () => {
  const order = (id: number, status: string): MerchantOrder =>
    mapMerchantOrder({
      id, order_code: `ORD-${id}`, user_id: 2, total_amount: 20, merchant_subtotal: 10, shipping_name: 'Ann', shipping_phone: '1', shipping_address: 'a', shipping_city: 'Dhaka', payment_method: 'cod', status, created_at: '2026-01-01T00:00:00Z',
      items: [{ id: 1, product_id: 1, product_name: 'Widget', price: 10, quantity: 1 }],
    });
  it('draws the stepper', () => {
    expect(statusSteps('On the Way').map((s) => s.state)).toEqual(['done', 'current', 'upcoming']);
    expect(statusSteps('delivered').map((s) => s.state)).toEqual(['done', 'done', 'current']);
    expect(statusSteps('Mystery').every((s) => s.state === 'upcoming')).toBe(true);
  });
  it('updates one order immutably so a rollback is a snapshot restore', () => {
    const before = [order(1, 'Processing'), order(2, 'Processing')];
    const after = applyOrderStatus(before, 1, 'Delivered');
    expect(after[0]?.status).toBe('Delivered');
    expect(after[1]?.status).toBe('Processing');
    expect(before[0]?.status).toBe('Processing');
  });
  it('shifts dashboard counters', () => {
    const a: MerchantAnalytics = { totalOrders: 2, totalRevenue: 20, processingCount: 2, onTheWayCount: 0, deliveredCount: 0, totalProducts: 1 };
    const b = shiftAnalytics(a, 'Processing', 'On the Way');
    expect([b.processingCount, b.onTheWayCount]).toEqual([1, 1]);
    expect(shiftAnalytics(b, 'On the Way', 'On the Way')).toEqual(b);
    expect(a.processingCount).toBe(2);
  });
  it('filters merchant orders by status and text', () => {
    const list = [order(1, 'Processing'), order(2, 'Delivered')];
    expect(filterMerchantOrders(list, { status: 'Delivered', query: '' }).map((o) => o.id)).toEqual([2]);
    expect(filterMerchantOrders(list, { status: 'all', query: 'ord-1' }).map((o) => o.id)).toEqual([1]);
    expect(filterMerchantOrders(list, { status: 'all', query: 'nobody' })).toEqual([]);
  });
  it('shows only real tracking data', () => {
    expect(trackingSummary(undefined)).toMatchObject({ courier: 'Not assigned yet', trackingId: 'Not assigned yet', emptyMessage: 'No tracking updates yet.' });
    const t: Tracking = mapTracking({ order_code: 'X', courier_name: 'Pathao', tracking_id: 'T1', status: 'On the Way', destination_city: 'Dhaka', checkpoints: [{ title: 'Picked up', desc: '', time: 'Mon', done: true }] });
    const s = trackingSummary(t);
    expect(s.courier).toBe('Pathao');
    expect(s.emptyMessage).toBeNull();
    expect(s.events).toHaveLength(1);
  });
});

describe('ownership and merchant forms', () => {
  it('gates by the shop the server returns', () => {
    expect(isShopOwner({ ownerId: 3 }, 3)).toBe(true);
    expect(isShopOwner({ ownerId: 3 }, 4)).toBe(false);
    expect(isShopOwner(null, 3)).toBe(false);
    expect(isShopOwner({ ownerId: 3 }, undefined)).toBe(false);
    expect(ownsProduct({ shopId: 5 }, { id: 5 })).toBe(true);
    expect(ownsProduct({ shopId: 5 }, null)).toBe(false);
  });
  it('parses prices strictly', () => {
    expect(parseMoneyInput('12')).toBe(12);
    expect(parseMoneyInput('12.5')).toBe(12.5);
    expect(parseMoneyInput('1e3')).toBeNull();
    expect(parseMoneyInput('-1')).toBeNull();
    expect(parseMoneyInput('1.234')).toBeNull();
    expect(parseMoneyInput('')).toBeNull();
  });
  it('validates a product form', () => {
    expect(Object.keys(validateProductForm(emptyProductForm())).sort()).toEqual(['imageUrl', 'name', 'price']);
    const ok = { ...emptyProductForm(), name: 'Mug', price: '8', imageUrl: '/a.png' };
    expect(hasErrors(validateProductForm(ok))).toBe(false);
    expect(validateProductForm({ ...ok, originalPrice: '5' }).originalPrice).toBeDefined();
    expect(toProductInput({ ...ok, originalPrice: '10' })).toMatchObject({ price: 8, originalPrice: 10, badge: null });
  });
});

describe('mappers', () => {
  it('maps products with defaults', () => {
    const p = mapProduct({ id: 1, name: 'A', price: 3, created_at: 'x', shop_name: null, image_url: '/a.png' });
    expect(p.shopName).toBe('Gather Marketplace');
    expect(p.inStock).toBe(true);
  });
  it('maps a missing shop to null', () => {
    expect(mapMyShop(null)).toBeNull();
  });
  it('rejects malformed payloads', () => {
    expect(() => mapOrder({ id: 'x' })).toThrow();
    expect(() => mapProduct({})).toThrow();
  });
});

describe('chat product share and push routing', () => {
  it('builds a marker the existing parser reads back', () => {
    const body = buildProductShare({ name: 'Cool | Thing]', price: 12.5, imageUrl: '/uploads/p.png' });
    expect(body.startsWith('\u{1F6CD}\u{FE0F} [Product: ')).toBe(true);
    expect(body).toContain('$12.50]');
    const parsed = parseProductShare(body);
    expect(parsed).toEqual({ name: 'Cool / Thing)', price: '$12.50', imageUrl: '/uploads/p.png' });
  });
  it('routes order pushes', () => {
    expect(routeForPush({ type: 'order', role: 'merchant', orderCode: 'ORD-1' })).toEqual({ pathname: '/shop/merchant/orders' });
    expect(routeForPush({ type: 'order', role: 'buyer', orderCode: 'ORD-1' })).toEqual({ pathname: '/shop/order/[code]', params: { code: 'ORD-1' } });
    expect(routeForPush({ type: 'order', role: 'buyer', orderCode: '../x' })).toBeNull();
    expect(routeForPush({ type: 'order', role: 'buyer' })).toBeNull();
  });
});
