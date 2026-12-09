import { signOutAndClear } from '@/auth/session';

import { unregisterPushToken } from './pushToken';

/** User-initiated sign-out: stop pushes for this device first, then clear the session. */
export async function signOutUser(): Promise<void> {
  await Promise.race([
    unregisterPushToken().catch(() => undefined),
    new Promise<void>((resolve) => setTimeout(resolve, 3000)), // never trap the user on a slow network
  ]);
  await signOutAndClear();
}
