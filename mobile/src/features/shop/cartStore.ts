import { create } from 'zustand';

import type { Product } from '@/api/types/shop';
import { storage } from '@/lib/storage';

import {
  addToCart,
  cartKey,
  parseCart,
  removeLine,
  serializeCart,
  setLineQuantity,
  type CartLine,
} from './shopLogic';

type CartProduct = Pick<Product, 'id' | 'name' | 'price' | 'imageUrl' | 'shopName'>;

type CartState = {
  userId: number | null;
  lines: CartLine[];
  /** Switches to a user's saved cart (or an empty one when signed out). */
  load: (userId: number | null) => void;
  add: (product: CartProduct, quantity?: number) => void;
  setQuantity: (productId: number, quantity: number) => void;
  remove: (productId: number) => void;
  clear: () => void;
};

function persist(userId: number | null, lines: CartLine[]): void {
  if (userId === null) return;
  if (lines.length === 0) storage.remove(cartKey(userId));
  else storage.setString(cartKey(userId), serializeCart(lines));
}

/** The cart lives on the device, per user, under `cart:{userId}`. Orders are only ever placed with ids and quantities. */
export const useCart = create<CartState>((set, get) => {
  const commit = (lines: CartLine[]) => {
    persist(get().userId, lines);
    set({ lines });
  };
  return {
    userId: null,
    lines: [],
    load: (userId) =>
      set({ userId, lines: userId === null ? [] : parseCart(storage.getString(cartKey(userId))) }),
    add: (product, quantity = 1) => commit(addToCart(get().lines, product, quantity)),
    setQuantity: (productId, quantity) => commit(setLineQuantity(get().lines, productId, quantity)),
    remove: (productId) => commit(removeLine(get().lines, productId)),
    clear: () => commit([]),
  };
});
