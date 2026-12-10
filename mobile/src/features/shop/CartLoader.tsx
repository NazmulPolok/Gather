import { useEffect } from 'react';

import { useSessionStore } from '@/auth/sessionStore';

import { useCart } from './cartStore';

/** Loads the signed-in user's saved cart (`cart:{userId}`) and swaps it when the account changes. */
export function CartLoader() {
  const userId = useSessionStore((s) => s.user?.id ?? null);
  useEffect(() => {
    useCart.getState().load(userId);
  }, [userId]);
  return null;
}
