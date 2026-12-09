# Porting Map (web to mobile)

Status: Phase 1 audit (2026-12-09). Evidence is from `frontend/src/*` and `backend/app/routers/*`. Data source values: **Backend**, **localStorage only**, **Simulated**. Re-verify each row in the phase that builds it. Not checked against a live API (Docker was not running).

| Web feature | Web file | Data source | Mobile decision | Phase | Notes |
|---|---|---|---|---|---|
| Sign up, sign in, sign out | `auth/AuthForm.tsx`, `api/client.ts` | Backend (`/api/auth/*`) | Port (done, Phase 3) | 3 | Sign-in is email only (backend `LoginRequest`). Token refresh added (`POST /api/auth/refresh`) |
| Forgot password OTP | `auth/*` | Backend | Port (done, Phase 3) | 3 | Email or username; 60 s resend, 10 min expiry, 5 attempts; verified live against Mailpit |
| Groups, direct chats, invite join, policies | `chat/ChatHome.tsx` | Backend | Port | 4-5 | Direct chat idempotent per pair |
| Messages, reply, react, pin, forward, edit, delete | `chat/*` | Backend (`messages.py`) | Port | 4-5 | Edit exists (`PATCH .../messages/{id}`); include it |
| Attachments, images, voice notes | `chat/*` | Backend (`upload-attachment`, `upload-image`) | Port | 5 | 25 MB / 15 MB limits |
| Offline text queue | `chat/offlineQueue.ts` | localStorage queue, Backend send | Adapt (MMKV outbox) | 5 | Idempotent via `client_msg_id` |
| Starred chats | `chat/ChatHome.tsx` (`gather_starred_chats_*`) | localStorage only | Defer | - | Not a server feature |
| Typing, presence, read receipts | WebSocket | Backend | Port | 4 | Delivered is approximate |
| Disappearing timer, archive, mute | `chat/*` | Backend | Port | 5 | |
| Friends, requests, block, search | `feed/NewsFeed.tsx`, profile | Backend (`friends.py`) | Port | 6 | Friend cache in `gather_friend_cache_*` is a client cache only |
| Profile, avatar, edit profile | `profile/ProfileView.tsx` | Backend (`auth.py`) | Port | 6 | Avatar update accepts `preset:<name>` only; uploads via `/auth/avatar` |
| Settings (theme, notifications) | `settings/*` | Backend `/api/user/settings` plus local theme | Port | 6 | |
| Sessions list / revoke one | `settings/*` | Backend exists | Drop per-device revoke | - | Only `logout-others` is honest |
| Two-factor, E2EE keys, backup | `settings/*`, `e2ee` | Simulated | Drop | - | Show "Not available yet" |
| Voice and video calls | `e2ee.py`, chat | Signaling only, no media | Drop | - | |
| Notification center | `chat/*` | Backend (`notifications.py`) | Port | 6 | |
| Push notifications | none | Not present | Build (new backend) | 6 | `push_tokens` table, `services/push.py` |
| Account deletion | none | Not present | Build (new backend) | 6 | Store requirement |
| News Feed, posts, reactions, comments | `feed/NewsFeed.tsx` | Backend (`feed.py`) | Port | 7 | Always `source: "feed"` |
| Communities / pages, requests | `feed/NewsFeed.tsx` | Backend | Port | 7 | Slug 2-32, `[a-z0-9_]` |
| Save, hide, snooze, report, archive, trash | `feed/NewsFeed.tsx` | Backend | Port | 7 | Report and block are store requirements |
| Stories | `feed/NewsFeed.tsx` (`gather_active_stories_v1`) | localStorage only | Defer | - | |
| Events, memories | `feed/*` | localStorage only (verify) | Defer | - | |
| Watch feed, player, comments | `videos/WatchView.tsx` | Backend (`source=watch`) | Port | 8 | v1.1 |
| Subscriptions, history, later, playlists | `videos/WatchView.tsx` | Backend (`watch.py`) mirrored in localStorage | Port from backend | 8 | |
| Channels, handle check, analytics | `videos/WatchView.tsx` | Backend (`watch.py`) | Port | 8 | Analytics to be checked for real aggregation |
| Super Thanks | `videos/WatchView.tsx` | Backend endpoint exists, no payments | Drop | - | Not honest without payments |
| Offline downloads, Live, memberships, Content ID | `videos/WatchView.tsx` | localStorage or Simulated | Drop | - | |
| Shop browse, cart, checkout, orders, tracking | `shop/ShopView.tsx` | Backend (`shop.py`) | Port | 9 | v1.2; server computes prices |
| Merchant dashboard, orders, inventory | `shop/ShopView.tsx` | Backend | Port | 9 | |
| Coupons validate | `shop/ShopView.tsx` | Backend route exists; merchant coupon store is localStorage | Defer | - | No promo field in v1 |
| Staff, themes, apps, SaaS plan | `shop/ShopView.tsx` | localStorage only | Drop | - | |
| Courier integrations, payouts | `shop/ShopView.tsx` | Backend routes exist; payout honesty unverified | Defer | - | Re-audit in Phase 9 |
| Cart | `App.tsx` (`CART_KEY`) | localStorage only | Adapt (MMKV `cart:{userId}`) | 9 | |
| Theme preference | `App.tsx` | localStorage | Adapt (MMKV) | 2 | |
