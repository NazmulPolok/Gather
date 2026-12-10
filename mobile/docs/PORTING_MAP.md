# Porting Map (web to mobile)

Status as of Phase 10 (2026-12-10): rows marked Port were built in the phase shown, except the gap below; Drop and Defer rows were not built; see REGRESSION.md for how far each was verified. Message editing (own text messages, 15-minute window) and in-app reporting of messages, comments and accounts were added in Phase 10. Original audit: Phase 1 (2026-12-09). Evidence is from `frontend/src/*` and `backend/app/routers/*`. Data source values: **Backend**, **localStorage only**, **Simulated**. Re-verify each row in the phase that builds it. Not checked against a live API (Docker was not running).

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
| Watch feed, player, comments | `videos/WatchView.tsx` | Backend (`source=watch`) | Port | 8 | **Done (Phase 8).** Single progressive file via `expo-video`; speed, fullscreen, PiP, resume. Comments are flat (no threads). No thumbnails or durations exist server-side, so cards show a play tile. |
| Subscriptions, history, later, playlists | `videos/WatchView.tsx` | Backend (`watch.py`) mirrored in localStorage | Port from backend | 8 | **Done (Phase 8).** Server is the source of truth. Playlist reorder and rename are not possible (no endpoint). History keeps 100 items. |
| Channels, handle check, analytics | `videos/WatchView.tsx` | Backend (`watch.py`) | Port | 8 | **Done (Phase 8).** Analytics are real totals plus the top 5 videos; no time series. Channel playlists do not exist (playlists are per user). |
| Super Thanks | `videos/WatchView.tsx` | Backend endpoint exists, no payments (POST returns 501) | Drop | - | Not honest without payments. Not built (Phase 8 audit confirmed). |
| Offline downloads, Live, memberships, Content ID | `videos/WatchView.tsx` | localStorage or Simulated | Drop | - | |
| Dislike button | `videos/WatchView.tsx` | Simulated (local React state only) | Drop | - | Phase 8 audit: no backend notion. Not built. |
| Quality ladder, HLS/DASH, captions, dubbing | `videos/WatchView.tsx` | Simulated (`SAMPLE_SUBTITLES`, fake menus) | Drop | - | Phase 8 audit: videos are one progressive MP4. Not built. |
| Shorts | `videos/WatchView.tsx` | Simulated (same list as Watch, no short-form flag) | Defer | - | Phase 8 audit: no backend notion of a short. Not built. |
| Watch category chips | `videos/WatchView.tsx` | Client-side filter on a fixed list | Defer | - | Channel category is real, but filtering loaded pages only would mislead. Sort (recent, most liked) is offered instead. |
| Chunked upload progress, upload pause | `videos/WatchView.tsx` | Simulated (timers before one POST) | Drop | - | Mobile shows real byte progress of the single multipart upload. |
| Shop browse, cart, checkout, orders, tracking | `shop/ShopView.tsx` | Backend (`shop.py`) | Port (done) | 9 | Built; COD only, server prices, no ratings. See SHOP.md |
| Merchant dashboard, orders, inventory | `shop/ShopView.tsx` | Backend | Port (done) | 9 | Built, see SHOP.md |
| Coupons validate | `shop/ShopView.tsx` | Backend route exists; merchant coupon store is localStorage | Defer | - | No promo field in v1 |
| Staff, themes, apps, SaaS plan | `shop/ShopView.tsx` | localStorage only | Drop | - | |
| Courier integrations, payouts | `shop/ShopView.tsx` | Backend routes exist; payout honesty unverified | Defer | - | Phase 9 audit: not built (no payout flow in the app; COD only) |
| Cart | `App.tsx` (`CART_KEY`) | localStorage only | Adapt (MMKV `cart:{userId}`) | 9 | Done |
| Theme preference | `App.tsx` | localStorage | Adapt (MMKV) | 2 | |
