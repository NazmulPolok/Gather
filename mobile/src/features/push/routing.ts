// Pure: turns a push payload's `data` into an in-app route. Unknown or malformed payloads return null.
export type PushRoute =
  | { pathname: '/chat/[id]'; params: { id: string } }
  | { pathname: '/u/[username]'; params: { username: string } }
  | { pathname: '/shop/order/[code]'; params: { code: string } }
  | { pathname: '/shop/merchant/orders'; params?: undefined }
  | { pathname: '/notifications'; params?: undefined };

const ORDER_CODE = /^[A-Za-z0-9_-]{3,32}$/;

const USERNAME = /^[A-Za-z0-9_]{3,24}$/;

export function routeForPush(data: unknown): PushRoute | null {
  if (typeof data !== 'object' || data === null) return null;
  const d = data as Record<string, unknown>;
  const groupId =
    typeof d.groupId === 'number' && Number.isInteger(d.groupId) && d.groupId > 0
      ? d.groupId
      : null;
  switch (d.type) {
    case 'message':
      return groupId ? { pathname: '/chat/[id]', params: { id: String(groupId) } } : null;
    case 'join_request':
      return { pathname: '/notifications' }; // Accept and Decline live in the notification center
    case 'friend_request':
    case 'friend_accepted':
      return typeof d.username === 'string' && USERNAME.test(d.username)
        ? { pathname: '/u/[username]', params: { username: d.username } }
        : { pathname: '/notifications' };
    case 'order':
      if (d.role === 'merchant') return { pathname: '/shop/merchant/orders' };
      return typeof d.orderCode === 'string' && ORDER_CODE.test(d.orderCode)
        ? { pathname: '/shop/order/[code]', params: { code: d.orderCode } }
        : null;
    default:
      return null;
  }
}
