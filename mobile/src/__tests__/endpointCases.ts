import type { HttpClient, RequestOptions } from '@/api/http';
import { createAuthApi } from '@/api/endpoints/auth';
import { createChatApi } from '@/api/endpoints/chat';
import { createFeedApi } from '@/api/endpoints/feed';
import { createReportsApi } from '@/api/endpoints/reports';
import { createShopApi } from '@/api/endpoints/shop';
import { createSocialApi } from '@/api/endpoints/social';
import { createWatchApi } from '@/api/endpoints/watch';

export type Recorded = { path: string; options: RequestOptions | undefined };

/** Records the request an endpoint builds. Mapper failures on the empty reply are irrelevant here. */
export function recorder(reply: unknown = {}) {
  const calls: Recorded[] = [];
  const http: HttpClient = {
    request: (async (path: string, options?: RequestOptions) => {
      calls.push({ path, options });
      return reply;
    }) as HttpClient['request'],
  };
  return { http, calls };
}

export type Case = {
  name: string;
  run: (http: HttpClient) => Promise<unknown> | unknown;
  method: string;
  path: string | RegExp;
  body?: unknown;
  auth?: boolean;
  /** The call sends a full payload, so every field the schema requires must be present. */
  completeBody?: boolean;
};

export async function check(c: Case) {
  const { http, calls } = recorder();
  try {
    await c.run(http);
  } catch {
    // The mapper may reject the empty reply; the request was already recorded.
  }
  expect(calls.length).toBeGreaterThanOrEqual(1);
  const first = calls[0]!;
  if (typeof c.path === 'string') expect(first.path).toBe(c.path);
  else expect(first.path).toMatch(c.path);
  expect(first.options?.method ?? 'GET').toBe(c.method);
  if (c.body !== undefined) expect(first.options?.body).toEqual(c.body);
  if (c.auth !== undefined) expect(first.options?.auth).toBe(c.auth);
}

export const authCases: Case[] = [
  {
    name: 'signIn',
    completeBody: true,
    run: (h) => createAuthApi(h).signIn('a@b.co', 'pw'),
    method: 'POST',
    path: '/api/auth/login',
    body: { email: 'a@b.co', password: 'pw' },
    auth: false,
  },
  {
    name: 'signUp',
    completeBody: true,
    run: (h) =>
      createAuthApi(h).signUp({
        firstName: 'A',
        lastName: 'B',
        username: 'ab',
        email: 'a@b.co',
        password: 'pw',
      }),
    method: 'POST',
    path: '/api/auth/signup',
    body: { first_name: 'A', last_name: 'B', username: 'ab', email: 'a@b.co', password: 'pw' },
    auth: false,
  },
  {
    name: 'requestResetCode',
    completeBody: true,
    run: (h) => createAuthApi(h).requestResetCode('ab'),
    method: 'POST',
    path: '/api/auth/forgot-password/request-otp',
    body: { email: 'ab' },
    auth: false,
  },
  {
    name: 'resetPassword',
    completeBody: true,
    run: (h) => createAuthApi(h).resetPassword('ab', '123456', 'new'),
    method: 'POST',
    path: '/api/auth/forgot-password/verify-otp',
    body: { email: 'ab', otp: '123456', new_password: 'new' },
    auth: false,
  },
  { name: 'me', run: (h) => createAuthApi(h).me(), method: 'GET', path: '/api/auth/me' },
  {
    name: 'refresh',
    run: (h) => createAuthApi(h).refresh(),
    method: 'POST',
    path: '/api/auth/refresh',
  },
];

const chat = (h: HttpClient) => createChatApi(h, () => 1);
export const chatCases: Case[] = [
  { name: 'groups', run: (h) => chat(h).groups(), method: 'GET', path: '/api/groups' },
  {
    name: 'inboxSummary',
    run: (h) => chat(h).inboxSummary(),
    method: 'GET',
    path: '/api/groups/inbox-summary',
  },
  {
    name: 'createGroup',
    completeBody: true,
    run: (h) => chat(h).createGroup('Team', 'open'),
    method: 'POST',
    path: '/api/groups',
    body: { name: 'Team', join_policy: 'open', group_type: 'group' },
  },
  {
    name: 'joinByCode',
    run: (h) => chat(h).joinByCode('A B/C'),
    method: 'POST',
    path: '/api/groups/join/A%20B%2FC',
  },
  {
    name: 'openDirect',
    run: (h) => chat(h).openDirect(7),
    method: 'POST',
    path: '/api/groups/direct/7',
  },
  {
    name: 'messages first page',
    run: (h) => chat(h).messages(3),
    method: 'GET',
    path: '/api/groups/3/messages?limit=60',
  },
  {
    name: 'messages older page',
    run: (h) => chat(h).messages(3, 99),
    method: 'GET',
    path: '/api/groups/3/messages?limit=60&before_id=99',
  },
  {
    name: 'sendMessage',
    completeBody: true,
    run: (h) => chat(h).sendMessage(3, { clientMsgId: 'c1', body: 'hi' }),
    method: 'POST',
    path: '/api/groups/3/messages',
    body: {
      message_type: 'text',
      client_msg_id: 'c1',
      body: 'hi',
      reply_to_id: null,
      is_anonymous: false,
    },
  },
  {
    name: 'sendAttachment',
    run: (h) =>
      chat(h).sendAttachment(3, { clientMsgId: 'c2', messageType: 'image', imageUrl: '/u/a.png' }),
    method: 'POST',
    path: '/api/groups/3/messages',
    body: {
      message_type: 'image',
      client_msg_id: 'c2',
      body: null,
      image_url: '/u/a.png',
      file_url: null,
      file_name: null,
      file_size: null,
      file_type: null,
      voice_duration: null,
      reply_to_id: null,
    },
  },
  {
    name: 'forward',
    completeBody: true,
    run: (h) => chat(h).forward(3, 9, [4, 5]),
    method: 'POST',
    path: '/api/groups/3/messages/9/forward',
    body: { target_group_ids: [4, 5] },
  },
  {
    name: 'pin',
    run: (h) => chat(h).pin(3, 9),
    method: 'POST',
    path: '/api/groups/3/messages/9/pin',
  },
  {
    name: 'unpin',
    run: (h) => chat(h).unpin(3, 9),
    method: 'DELETE',
    path: '/api/groups/3/messages/9/pin',
  },
  {
    name: 'setDisappearing',
    run: (h) => chat(h).setDisappearing(3, 86400),
    method: 'PATCH',
    path: '/api/groups/3/disappearing?timer_seconds=86400',
  },
  {
    name: 'updateGroup',
    run: (h) => chat(h).updateGroup(3, { name: 'N', joinPolicy: 'approval' }),
    method: 'PATCH',
    path: '/api/groups/3',
    body: { name: 'N', join_policy: 'approval' },
  },
  {
    name: 'removeGroupAvatar',
    run: (h) => chat(h).removeGroupAvatar(3),
    method: 'DELETE',
    path: '/api/groups/3/avatar',
  },
  { name: 'members', run: (h) => chat(h).members(3), method: 'GET', path: '/api/groups/3/members' },
  {
    name: 'approveMember',
    run: (h) => chat(h).approveMember(3, 8),
    method: 'POST',
    path: '/api/groups/3/members/8/approve',
  },
  {
    name: 'removeMember',
    run: (h) => chat(h).removeMember(3, 8),
    method: 'DELETE',
    path: '/api/groups/3/members/8',
  },
  {
    name: 'setRole',
    completeBody: true,
    run: (h) => chat(h).setRole(3, 8, 'admin'),
    method: 'PATCH',
    path: '/api/groups/3/members/8/role',
    body: { role: 'admin' },
  },
  { name: 'leave', run: (h) => chat(h).leave(3), method: 'DELETE', path: '/api/groups/3/leave' },
  {
    name: 'friendStatus',
    run: (h) => chat(h).friendStatus(8),
    method: 'GET',
    path: '/api/friends/status/8',
  },
  { name: 'block', run: (h) => chat(h).block(8), method: 'POST', path: '/api/friends/block/8' },
  {
    name: 'unblock',
    run: (h) => chat(h).unblock(8),
    method: 'POST',
    path: '/api/friends/unblock/8',
  },
  {
    name: 'editMessage',
    completeBody: true,
    run: (h) => chat(h).editMessage(3, 9, 'fixed'),
    method: 'PATCH',
    path: '/api/groups/3/messages/9',
    body: { body: 'fixed' },
  },
  {
    name: 'deleteMessage',
    run: (h) => chat(h).deleteMessage(3, 9),
    method: 'DELETE',
    path: '/api/groups/3/messages/9',
  },
  {
    name: 'react',
    completeBody: true,
    run: (h) => chat(h).react(3, 9, 'x'),
    method: 'POST',
    path: '/api/groups/3/messages/9/react',
    body: { emoji: 'x' },
  },
  {
    name: 'markRead',
    run: (h) => chat(h).markRead(3),
    method: 'PATCH',
    path: '/api/notifications/groups/3/read',
  },
  {
    name: 'toggleArchive',
    run: (h) => chat(h).toggleArchive(3),
    method: 'POST',
    path: '/api/groups/3/archive',
  },
  {
    name: 'toggleMute',
    run: (h) => chat(h).toggleMute(3),
    method: 'POST',
    path: '/api/groups/3/mute',
  },
  {
    name: 'searchUsers encodes the query',
    run: (h) => chat(h).searchUsers('a&b c'),
    method: 'GET',
    path: '/api/friends/search-users?q=a%26b%20c&limit=20',
  },
];

export const feedCases: Case[] = [
  {
    name: 'feed with filters',
    run: (h) =>
      createFeedApi(h).feed({
        scope: 'following',
        sort: 'top',
        offset: 40,
        communitySlug: 'c1',
        authorUsername: 'bob',
      }),
    method: 'GET',
    path: '/api/feed?feed_type=following&sort=top&source=feed&limit=20&offset=40&community_slug=c1&author_username=bob',
  },
  {
    name: 'feed watch source',
    run: (h) => createFeedApi(h).feed({ scope: 'all', sort: 'new', source: 'watch', offset: 0 }),
    method: 'GET',
    path: '/api/feed?feed_type=all&sort=new&source=watch&limit=20&offset=0',
  },
  {
    name: 'userPosts',
    run: (h) => createFeedApi(h).userPosts('a b'),
    method: 'GET',
    path: '/api/feed/users/a%20b/posts?limit=50',
  },
  { name: 'saved', run: (h) => createFeedApi(h).saved(), method: 'GET', path: '/api/feed/saved' },
  { name: 'post', run: (h) => createFeedApi(h).post(5), method: 'GET', path: '/api/feed/posts/5' },
  {
    name: 'createPost defaults source to feed',
    run: (h) =>
      createFeedApi(h).createPost({
        communityId: 1,
        title: 't',
        content: 'c',
        audience: 'public',
      } as never),
    method: 'POST',
    path: '/api/feed/posts',
    body: {
      community_id: 1,
      title: 't',
      content: 'c',
      image_url: undefined,
      video_url: undefined,
      audience: 'public',
      feeling: undefined,
      location: undefined,
      source: 'feed',
    },
  },
  {
    name: 'updatePost',
    run: (h) => createFeedApi(h).updatePost(5, { title: 'n' }),
    method: 'PATCH',
    path: '/api/feed/posts/5',
    body: { title: 'n' },
  },
  {
    name: 'deletePost',
    run: (h) => createFeedApi(h).deletePost(5),
    method: 'DELETE',
    path: '/api/feed/posts/5',
  },
  {
    name: 'toggleLike',
    run: (h) => createFeedApi(h).toggleLike(5),
    method: 'POST',
    path: '/api/feed/posts/5/react',
  },
  {
    name: 'save',
    run: (h) => createFeedApi(h).save(5),
    method: 'POST',
    path: '/api/feed/posts/5/save',
  },
  {
    name: 'unsave',
    run: (h) => createFeedApi(h).unsave(5),
    method: 'DELETE',
    path: '/api/feed/posts/5/save',
  },
  {
    name: 'hide',
    run: (h) => createFeedApi(h).hide(5),
    method: 'POST',
    path: '/api/feed/posts/5/hide',
  },
  {
    name: 'snooze default 30 days',
    run: (h) => createFeedApi(h).snooze(5),
    method: 'POST',
    path: '/api/feed/posts/5/snooze?days=30',
  },
  {
    name: 'report encodes the reason',
    run: (h) => createFeedApi(h).report(5, 'spam & scams'),
    method: 'POST',
    path: '/api/feed/posts/5/report?reason=spam%20%26%20scams',
  },
  {
    name: 'view',
    run: (h) => createFeedApi(h).view(5),
    method: 'POST',
    path: '/api/feed/posts/5/view',
  },
  {
    name: 'comments',
    run: (h) => createFeedApi(h).comments(5),
    method: 'GET',
    path: '/api/feed/posts/5/comments?limit=100&offset=0',
  },
  {
    name: 'addComment',
    completeBody: true,
    run: (h) => createFeedApi(h).addComment(5, 'hi'),
    method: 'POST',
    path: '/api/feed/posts/5/comments',
    body: { content: 'hi' },
  },
  {
    name: 'deleteComment',
    run: (h) => createFeedApi(h).deleteComment(8),
    method: 'DELETE',
    path: '/api/feed/comments/8',
  },
  {
    name: 'communities',
    run: (h) => createFeedApi(h).communities(),
    method: 'GET',
    path: '/api/feed/communities',
  },
  {
    name: 'community',
    run: (h) => createFeedApi(h).community('a/b'),
    method: 'GET',
    path: '/api/feed/communities/a%2Fb',
  },
  {
    name: 'createCommunity defaults the category',
    run: (h) =>
      createFeedApi(h).createCommunity({
        name: 'N',
        slug: 'n',
        description: 'd',
        privacy: 'public',
        joinRule: 'open',
      } as never),
    method: 'POST',
    path: '/api/feed/communities',
    body: {
      name: 'N',
      slug: 'n',
      description: 'd',
      privacy_type: 'public',
      join_rule: 'open',
      category: 'General',
    },
  },
  {
    name: 'join',
    run: (h) => createFeedApi(h).join('s'),
    method: 'POST',
    path: '/api/feed/communities/s/join',
  },
  {
    name: 'join encodes a hostile slug',
    run: (h) => createFeedApi(h).join('../admin/x'),
    method: 'POST',
    path: '/api/feed/communities/..%2Fadmin%2Fx/join',
  },
  {
    name: 'leave',
    run: (h) => createFeedApi(h).leave('s'),
    method: 'POST',
    path: '/api/feed/communities/s/leave',
  },
  {
    name: 'deleteCommunity',
    run: (h) => createFeedApi(h).deleteCommunity('s'),
    method: 'DELETE',
    path: '/api/feed/communities/s',
  },
  {
    name: 'requests',
    run: (h) => createFeedApi(h).requests('s'),
    method: 'GET',
    path: '/api/feed/communities/s/requests',
  },
  {
    name: 'approve',
    run: (h) => createFeedApi(h).approve('s', 4),
    method: 'POST',
    path: '/api/feed/communities/s/requests/4/approve',
  },
  {
    name: 'reject',
    run: (h) => createFeedApi(h).reject('s', 4),
    method: 'POST',
    path: '/api/feed/communities/s/requests/4/reject',
  },
];

const social = (h: HttpClient) => createSocialApi(h);
export const socialCases: Case[] = [
  { name: 'friends', run: (h) => social(h).friends(), method: 'GET', path: '/api/friends' },
  {
    name: 'requests',
    run: (h) => social(h).requests(),
    method: 'GET',
    path: '/api/friends/requests',
  },
  {
    name: 'recommendations',
    run: (h) => social(h).recommendations(),
    method: 'GET',
    path: '/api/auth/recommendations?limit=10',
  },
  {
    name: 'blocked',
    run: (h) => social(h).blocked(),
    method: 'GET',
    path: '/api/friends/blocked',
  },
  {
    name: 'sendRequest',
    run: (h) => social(h).sendRequest(2),
    method: 'POST',
    path: '/api/friends/request/2',
  },
  {
    name: 'accept',
    run: (h) => social(h).accept(2),
    method: 'POST',
    path: '/api/friends/accept/2',
  },
  {
    name: 'decline',
    run: (h) => social(h).decline(2),
    method: 'POST',
    path: '/api/friends/decline/2',
  },
  {
    name: 'cancel uses DELETE',
    run: (h) => social(h).cancel(2),
    method: 'DELETE',
    path: '/api/friends/cancel/2',
  },
  {
    name: 'unfriend',
    run: (h) => social(h).unfriend(2),
    method: 'POST',
    path: '/api/friends/unfriend/2',
  },
  { name: 'block', run: (h) => social(h).block(2), method: 'POST', path: '/api/friends/block/2' },
  {
    name: 'unblock',
    run: (h) => social(h).unblock(2),
    method: 'POST',
    path: '/api/friends/unblock/2',
  },
  {
    name: 'profile',
    run: (h) => social(h).profile('a b'),
    method: 'GET',
    path: '/api/auth/users/a%20b/profile',
  },
  {
    name: 'userFriends',
    run: (h) => social(h).userFriends('a b'),
    method: 'GET',
    path: '/api/friends/user/a%20b',
  },
  {
    name: 'updateProfile sends only the given fields',
    run: (h) => social(h).updateProfile({ nickname: null }),
    method: 'PATCH',
    path: '/api/auth/profile',
    body: { nickname: null },
  },
  {
    name: 'updateProfile avatar',
    run: (h) => social(h).updateProfile({ avatarUrl: 'preset:x' }),
    method: 'PATCH',
    path: '/api/auth/profile',
    body: { avatar_url: 'preset:x' },
  },
  {
    name: 'removeAvatar',
    run: (h) => social(h).removeAvatar(),
    method: 'DELETE',
    path: '/api/auth/avatar',
  },
  {
    name: 'notifications',
    run: (h) => social(h).notifications(),
    method: 'GET',
    path: '/api/notifications?limit=50',
  },
  {
    name: 'markNotificationRead',
    run: (h) => social(h).markNotificationRead(4),
    method: 'PATCH',
    path: '/api/notifications/4/read',
  },
  {
    name: 'markAllNotificationsRead',
    run: (h) => social(h).markAllNotificationsRead(),
    method: 'PATCH',
    path: '/api/notifications/read-all',
  },
  {
    name: 'respondToRequest',
    completeBody: true,
    run: (h) => social(h).respondToRequest(4, 'accept'),
    method: 'POST',
    path: '/api/notifications/4/respond',
    body: { action: 'accept' },
  },
  {
    name: 'settings',
    run: (h) => social(h).settings(),
    method: 'GET',
    path: '/api/user/settings',
  },
  {
    name: 'updateSettings sends only changed fields',
    run: (h) => social(h).updateSettings({ soundEnabled: false }),
    method: 'PATCH',
    path: '/api/user/settings',
    body: { sound_enabled: false },
  },
  {
    name: 'updateSettings all fields',
    run: (h) =>
      social(h).updateSettings({
        notificationPreviews: true,
        soundEnabled: true,
        postNotificationsEnabled: false,
      }),
    method: 'PATCH',
    path: '/api/user/settings',
    body: {
      notification_previews: true,
      sound_enabled: true,
      post_notifications_enabled: false,
    },
  },
  {
    name: 'logoutOthers',
    run: (h) => social(h).logoutOthers(),
    method: 'POST',
    path: '/api/user/sessions/logout-others',
  },
  {
    name: 'registerPushToken',
    completeBody: true,
    run: (h) => social(h).registerPushToken({ token: 't', platform: 'android' }),
    method: 'POST',
    path: '/api/push/tokens',
    body: { token: 't', platform: 'android', device_name: null, app_version: null },
  },
  {
    name: 'unregisterPushToken',
    completeBody: true,
    run: (h) => social(h).unregisterPushToken('t'),
    method: 'DELETE',
    path: '/api/push/tokens',
    body: { token: 't' },
  },
  {
    name: 'deleteAccount',
    completeBody: true,
    run: (h) => social(h).deleteAccount('pw'),
    method: 'DELETE',
    path: '/api/auth/me',
    body: { password: 'pw' },
  },
];

const shop = (h: HttpClient) => createShopApi(h);
export const shopCases: Case[] = [
  { name: 'myShop', run: (h) => shop(h).myShop(), method: 'GET', path: '/api/shop/me' },
  {
    name: 'createShop',
    run: (h) => shop(h).createShop({ name: 'S' } as never),
    method: 'POST',
    path: '/api/shop',
  },
  {
    name: 'updateShop',
    run: (h) => shop(h).updateShop({ name: 'S2' }),
    method: 'PATCH',
    path: '/api/shop/me',
  },
  {
    name: 'publicShop',
    run: (h) => shop(h).publicShop('a b'),
    method: 'GET',
    path: '/api/shop/public/a%20b',
  },
  {
    name: 'products default query',
    run: (h) => shop(h).products(),
    method: 'GET',
    path: '/api/shop/products?limit=20&offset=0',
  },
  {
    name: 'products with filters',
    run: (h) =>
      shop(h).products({
        category: 'toys',
        query: ' cat ',
        shopId: 3,
        sort: 'price_asc' as never,
        limit: 5,
        offset: 10,
      }),
    method: 'GET',
    path: '/api/shop/products?category=toys&query=cat&shop_id=3&sort_by=price_asc&limit=5&offset=10',
  },
  {
    name: 'products ignore category all',
    run: (h) => shop(h).products({ category: 'all' }),
    method: 'GET',
    path: '/api/shop/products?limit=20&offset=0',
  },
  {
    name: 'createProduct',
    run: (h) => shop(h).createProduct({ name: 'P', price: 5 } as never),
    method: 'POST',
    path: '/api/shop/products',
  },
  {
    name: 'updateProduct',
    run: (h) => shop(h).updateProduct(9, { inStock: false }),
    method: 'PATCH',
    path: '/api/shop/products/9',
  },
  {
    name: 'deleteProduct',
    run: (h) => shop(h).deleteProduct(9),
    method: 'DELETE',
    path: '/api/shop/products/9',
  },
  {
    name: 'placeOrder sends ids and quantities only, cash on delivery',
    completeBody: true,
    run: (h) =>
      shop(h).placeOrder({
        shipping: { name: 'N', phone: '1', address: 'A', city: 'C' },
        items: [{ productId: 2, quantity: 3, price: 999, name: 'ignored' }],
      } as never),
    method: 'POST',
    path: '/api/shop/orders',
    body: {
      shipping_name: 'N',
      shipping_phone: '1',
      shipping_address: 'A',
      shipping_city: 'C',
      payment_method: 'cod',
      items: [{ product_id: 2, quantity: 3 }],
    },
  },
  { name: 'myOrders', run: (h) => shop(h).myOrders(), method: 'GET', path: '/api/shop/orders/me' },
  {
    name: 'tracking',
    run: (h) => shop(h).tracking('A/1'),
    method: 'GET',
    path: '/api/shop/orders/A%2F1/tracking',
  },
  {
    name: 'merchantOrders',
    run: (h) => shop(h).merchantOrders(),
    method: 'GET',
    path: '/api/shop/merchant/orders',
  },
  {
    name: 'setOrderStatus',
    run: (h) => shop(h).setOrderStatus(4, 'shipped' as never),
    method: 'PATCH',
    path: '/api/shop/merchant/orders/4/status',
    body: { status: 'shipped' },
  },
  {
    name: 'analytics',
    run: (h) => shop(h).analytics(),
    method: 'GET',
    path: '/api/shop/merchant/analytics',
  },
];

const watch = (h: HttpClient) => createWatchApi(h);
export const watchCases: Case[] = [
  {
    name: 'subscriptions',
    run: (h) => watch(h).subscriptions(),
    method: 'GET',
    path: '/api/watch/subscriptions',
  },
  {
    name: 'toggleSubscription',
    run: (h) => watch(h).toggleSubscription('a b'),
    method: 'POST',
    path: '/api/watch/subscriptions/a%20b',
  },
  {
    name: 'setBell',
    completeBody: true,
    run: (h) => watch(h).setBell('ch', 'all' as never),
    method: 'PATCH',
    path: '/api/watch/subscriptions/ch',
    body: { notification_level: 'all' },
  },
  { name: 'history', run: (h) => watch(h).history(), method: 'GET', path: '/api/watch/history' },
  {
    name: 'recordHistory',
    completeBody: true,
    run: (h) => watch(h).recordHistory(4, 0.5, 30),
    method: 'POST',
    path: '/api/watch/history/4',
    body: { progress: 0.5, last_position_seconds: 30 },
  },
  {
    name: 'clearHistory',
    run: (h) => watch(h).clearHistory(),
    method: 'DELETE',
    path: '/api/watch/history',
  },
  { name: 'later', run: (h) => watch(h).later(), method: 'GET', path: '/api/watch/later' },
  {
    name: 'toggleLater',
    run: (h) => watch(h).toggleLater(4),
    method: 'POST',
    path: '/api/watch/later/4',
  },
  {
    name: 'playlists',
    run: (h) => watch(h).playlists(),
    method: 'GET',
    path: '/api/watch/playlists',
  },
  {
    name: 'createPlaylist',
    completeBody: true,
    run: (h) => watch(h).createPlaylist('Mix'),
    method: 'POST',
    path: '/api/watch/playlists',
    body: { name: 'Mix' },
  },
  {
    name: 'deletePlaylist',
    run: (h) => watch(h).deletePlaylist(2),
    method: 'DELETE',
    path: '/api/watch/playlists/2',
  },
  {
    name: 'togglePlaylistItem',
    run: (h) => watch(h).togglePlaylistItem(2, 4),
    method: 'POST',
    path: '/api/watch/playlists/2/items/4',
  },
  {
    name: 'checkHandle encodes the handle',
    run: (h) => watch(h).checkHandle('a&b'),
    method: 'GET',
    path: '/api/watch/channels/check-handle?slug=a%26b',
  },
  {
    name: 'updateChannel',
    run: (h) => watch(h).updateChannel('ch', { name: 'N', privacy: 'public' } as never),
    method: 'PATCH',
    path: '/api/watch/channels/ch',
    body: { name: 'N', description: undefined, category: undefined, privacy_type: 'public' },
  },
  {
    name: 'analytics',
    run: (h) => watch(h).analytics(),
    method: 'GET',
    path: '/api/watch/analytics',
  },
];

export const reportCases: Case[] = [
  {
    name: 'report a message',
    completeBody: true,
    run: (h) => createReportsApi(h).create({ targetType: 'message', targetId: 5, reason: 'spam' }),
    method: 'POST',
    path: '/api/reports',
    body: { target_type: 'message', target_id: 5, reason: 'spam' },
  },
  {
    name: 'report an account with trimmed details',
    completeBody: true,
    run: (h) =>
      createReportsApi(h).create({
        targetType: 'user',
        targetId: 7,
        reason: 'other',
        details: '  rude  ',
      }),
    method: 'POST',
    path: '/api/reports',
    body: { target_type: 'user', target_id: 7, reason: 'other', details: 'rude' },
  },
];

export const allCases: Case[] = [
  ...authCases,
  ...reportCases,
  ...chatCases,
  ...feedCases,
  ...socialCases,
  ...shopCases,
  ...watchCases,
];
