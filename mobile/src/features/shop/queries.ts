import {
  type InfiniteData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { PRODUCT_PAGE_SIZE } from '@/api/endpoints/shop';
import { ApiError, userMessage } from '@/api/errors';
import { queryKeys } from '@/api/queryKeys';
import type {
  CheckoutInput,
  MerchantAnalytics,
  MerchantOrder,
  Order,
  OrderStatus,
  Product,
  ProductInput,
  ProductSort,
  ShopInput,
} from '@/api/types/shop';
import { shopApi } from '@/auth/session';
import { useToast } from '@/components/ui/Toast';
import { useAppActive } from '@/hooks/useAppActive';

import { useCart } from './cartStore';
import { applyOrderStatus, shiftAnalytics } from './shopLogic';

/** How often live screens refresh. Only while the screen is focused and the app is in the foreground. */
export const LIVE_REFRESH_MS = 30_000;

export function useLiveInterval(ms: number = LIVE_REFRESH_MS): number | false {
  const active = useAppActive();
  const [focused, setFocused] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );
  return focused && active ? ms : false;
}

// --- Catalog ---------------------------------------------------------------

export function useProducts(opts: { category: string; query: string; sort: ProductSort }) {
  const q = useInfiniteQuery({
    queryKey: queryKeys.products(opts.category, opts.query, opts.sort),
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      shopApi.products({
        category: opts.category,
        query: opts.query,
        sort: opts.sort,
        offset: pageParam,
      }),
    getNextPageParam: (last, all) =>
      last.length >= PRODUCT_PAGE_SIZE ? all.length * PRODUCT_PAGE_SIZE : undefined,
  });
  return { ...q, products: dedupe(q.data?.pages.flat() ?? []) };
}

function dedupe(list: readonly Product[]): Product[] {
  const seen = new Set<number>();
  return list.filter((p) => (seen.has(p.id) ? false : (seen.add(p.id), true)));
}

/**
 * The backend has no single-product endpoint. Look in the lists already loaded first; otherwise fetch the
 * newest 200 products and pick it out.
 */
export function useProduct(id: number, enabled = true) {
  const qc = useQueryClient();
  return useQuery({
    queryKey: queryKeys.product(id),
    enabled,
    queryFn: async () => {
      for (const [, data] of qc.getQueriesData<InfiniteData<Product[]>>({ queryKey: ['products'] })) {
        const hit = data?.pages.flat().find((p) => p.id === id);
        if (hit) return hit;
      }
      const all = await shopApi.products({ limit: 200 });
      const found = all.find((p) => p.id === id);
      if (!found) throw new ApiError({ status: 404, code: 'http', message: 'This product is no longer available.' });
      return found;
    },
  });
}

export const useStorefront = (slug: string) =>
  useQuery({ queryKey: queryKeys.storefront(slug), queryFn: () => shopApi.publicShop(slug) });

export function useShopProducts(shopId: number | undefined) {
  const q = useInfiniteQuery({
    queryKey: queryKeys.storefrontProducts(shopId ?? 0),
    initialPageParam: 0,
    enabled: shopId !== undefined,
    queryFn: ({ pageParam }) => shopApi.products({ shopId, offset: pageParam }),
    getNextPageParam: (last, all) =>
      last.length >= PRODUCT_PAGE_SIZE ? all.length * PRODUCT_PAGE_SIZE : undefined,
  });
  return { ...q, products: dedupe(q.data?.pages.flat() ?? []) };
}

// --- Customer orders -------------------------------------------------------

export function useMyOrders() {
  const interval = useLiveInterval();
  return useQuery({
    queryKey: queryKeys.myOrders,
    queryFn: shopApi.myOrders,
    refetchInterval: interval,
  });
}

export function useTracking(code: string) {
  const interval = useLiveInterval();
  return useQuery({
    queryKey: queryKeys.tracking(code),
    queryFn: () => shopApi.tracking(code),
    refetchInterval: interval,
  });
}

export function usePlaceOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CheckoutInput) => shopApi.placeOrder(input),
    onSuccess: (order) => {
      useCart.getState().clear();
      qc.setQueryData<Order[]>(queryKeys.myOrders, (old = []) => [order, ...old]);
      void qc.invalidateQueries({ queryKey: queryKeys.myOrders });
    },
  });
}

// --- Merchant --------------------------------------------------------------

export const useMyShop = () => useQuery({ queryKey: queryKeys.myShop, queryFn: shopApi.myShop });

export function useMerchantOrders(enabled: boolean) {
  const interval = useLiveInterval();
  return useQuery({
    queryKey: queryKeys.merchantOrders,
    queryFn: shopApi.merchantOrders,
    enabled,
    refetchInterval: interval,
  });
}

export function useMerchantAnalytics(enabled: boolean) {
  const interval = useLiveInterval();
  return useQuery({
    queryKey: queryKeys.merchantAnalytics,
    queryFn: shopApi.analytics,
    enabled,
    refetchInterval: interval,
  });
}

/** Optimistic status change for the dashboard and the order list, with a rollback if the server refuses. */
export function useSetOrderStatus() {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: ({ order, status }: { order: MerchantOrder; status: OrderStatus }) =>
      shopApi.setOrderStatus(order.id, status),
    onMutate: async ({ order, status }) => {
      await qc.cancelQueries({ queryKey: queryKeys.merchantOrders });
      await qc.cancelQueries({ queryKey: queryKeys.merchantAnalytics });
      const orders = qc.getQueryData<MerchantOrder[]>(queryKeys.merchantOrders);
      const analytics = qc.getQueryData<MerchantAnalytics>(queryKeys.merchantAnalytics);
      if (orders) qc.setQueryData(queryKeys.merchantOrders, applyOrderStatus(orders, order.id, status));
      if (analytics)
        qc.setQueryData(queryKeys.merchantAnalytics, shiftAnalytics(analytics, order.status, status));
      return { orders, analytics };
    },
    onError: (e, _v, ctx) => {
      qc.setQueryData(queryKeys.merchantOrders, ctx?.orders);
      qc.setQueryData(queryKeys.merchantAnalytics, ctx?.analytics);
      toast.show(userMessage(e), 'error');
    },
    onSuccess: (_order, { order, status }) =>
      toast.show(`Order ${order.code} marked ${status}`, 'success'),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.merchantOrders });
      void qc.invalidateQueries({ queryKey: queryKeys.merchantAnalytics });
    },
  });
}

export function useCreateShop() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: ShopInput) => shopApi.createShop(input),
    onSuccess: (shop) => qc.setQueryData(queryKeys.myShop, shop),
  });
}

export function useUpdateShop() {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (patch: Partial<ShopInput>) => shopApi.updateShop(patch),
    onSuccess: (shop) => {
      qc.setQueryData(queryKeys.myShop, shop);
      void qc.invalidateQueries({ queryKey: queryKeys.storefront(shop.slug) });
      toast.show('Shop updated', 'success');
    },
    onError: (e) => toast.show(userMessage(e), 'error'),
  });
}

function useRefreshCatalog() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: ['products'] });
    void qc.invalidateQueries({ queryKey: ['product'] });
    void qc.invalidateQueries({ queryKey: ['storefront-products'] });
    void qc.invalidateQueries({ queryKey: ['merchant-products'] });
    void qc.invalidateQueries({ queryKey: queryKeys.myShop });
    void qc.invalidateQueries({ queryKey: queryKeys.merchantAnalytics });
  };
}

export function useSaveProduct() {
  const refresh = useRefreshCatalog();
  return useMutation({
    mutationFn: ({ id, input }: { id: number | null; input: ProductInput }) =>
      id === null ? shopApi.createProduct(input) : shopApi.updateProduct(id, input),
    onSuccess: refresh,
  });
}

export function useToggleStock() {
  const refresh = useRefreshCatalog();
  const toast = useToast();
  return useMutation({
    mutationFn: (p: Product) => shopApi.updateProduct(p.id, { inStock: !p.inStock }),
    onSuccess: refresh,
    onError: (e) => toast.show(userMessage(e), 'error'),
  });
}

export function useDeleteProduct() {
  const refresh = useRefreshCatalog();
  const toast = useToast();
  return useMutation({
    mutationFn: (p: Product) => shopApi.deleteProduct(p.id),
    onSuccess: () => {
      refresh();
      toast.show('Product deleted', 'success');
    },
    onError: (e) => toast.show(userMessage(e), 'error'),
  });
}
