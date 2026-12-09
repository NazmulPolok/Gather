# API Contract (Gather backend)

Source: `app.openapi()` generated from `backend/app` on 2026-12-09, cross-checked with `backend/app/routers/*.py` and `frontend/src/api/client.ts`. In Phase 3 the auth endpoints and the path count (136, including `/api/auth/refresh`) were re-checked against a live `GET /openapi.json` from the running backend. Regenerate before each phase that uses new endpoints.

## Conventions

- **Base URL:** `{API}`; all REST routes are under `/api` except `GET /health` and `GET /health/cache`. Uploaded files are served from relative `/uploads/...` URLs (convert with one helper).
- **Auth:** `Authorization: Bearer <JWT>` (HS256). Claims: `sub`, `ver` (checked against `users.token_version`), `exp`.
- **Token lifetime:** `access_token_minutes = 30` (`backend/app/core/config.py`). The web app signs the user out on any 401 (`frontend/src/api/client.ts`). Phase 3 added `POST /api/auth/refresh` (below) so mobile sessions renew silently.
- **Login identifier:** `POST /api/auth/login` accepts an **email only** (`LoginRequest.email: EmailStr`), not a username. Forgot-password accepts an email or a username.
- **Sign-up limits:** names 1-50, username 3-24 `[A-Za-z0-9_]` (lowercased by the server), password 8-128 and not only spaces. Sign-up and login conflicts return 409 "That email address or username is already in use".
- **Errors:** FastAPI `{"detail": string | [{loc, msg, type}]}`. 401 means expired or revoked token. 429 on rate-limited routes (messages, uploads, invite joins, friend requests, auth).
- **Case:** responses are snake_case; the app maps to camelCase in `src/api/mappers.ts`.
- **Pagination:** messages use `limit` and `before_id`; other lists are noted per endpoint (`limit`, cursor, or none).
- **Idempotency:** `POST` messages accept `client_msg_id`; duplicates are rejected server-side (`routers/messages.py`).

## WebSockets (token currently in the query string)

| Socket | Path | Client to server | Server to client |
|---|---|---|---|
| User | `/api/ws?token=` | `{"type":"ping"}` | `hello`, `pong`, `notification` (`notification_type`, `group_id`), `incoming_call`, `call_signal` |
| Group | `/api/groups/{group_id}/ws?token=` | `typing` (`is_typing`, `is_anonymous`), `mark_read`, `call_signal`, message send/ack frames | `presence_state`, `presence`, `messages_delivered`, `messages_read`, `typing`, `new_message`, `message_ack`, `message_reaction`, `message_pinned`, `message_unpinned`, `delete_message`, `edit_message`, `call_signal` |

Auth failure closes with code 1008. The group manager is in-process (single worker). Note: older notes say `/live`; the real paths are `/ws` as above.

## Findings that change the plan

1. **30-minute token with no refresh.** Fixed in Phase 3: `POST /api/auth/refresh` (see below).
2. **No account-deletion endpoint** (confirmed: none under `auth` or `settings`). Phase 6 adds it.
3. **No username-availability endpoint** (only `GET /api/watch/channels/check-handle` for channels). Sign-up shows server errors inline instead of a live check.
4. **No push-token endpoints.** Phase 6 adds them.
5. **Calls are signaling only** (`/api/e2ee/calls/*`, `incoming_call`, `call_signal`); no media path exists, so calls stay out of v1.
6. **Sessions endpoints exist** (`/api/user/sessions*`) but per-device termination is not honest per project rules; only `logout-others` is used.
7. Alembic head is `0022_user_token_version`; the backend test suite has 52 tests by `def test_` count (the prompt's "69" is likely a parametrized count; re-run `pytest` to confirm).

## Token refresh (added in Phase 3)

`POST /api/auth/refresh`, Bearer required, no body, returns `TokenResponse` (fresh token, same `ver`, same user).

- Rejects (401) expired tokens, revoked tokens (`token_version` bumped by password reset or "sign out of other devices"), and sessions older than `session_max_days` (default 30) since the original sign-in. The sign-in time travels in a new `auth` claim, so refreshing can never extend a session beyond the cap. Tokens issued before the claim existed fall back to `iat`, then to `exp` minus the token lifetime.
- Rate limited per user: 20 per 60 seconds (429 with `Retry-After`).
- Mobile renews when fewer than 10 minutes remain, before an authenticated call and when the app returns to the foreground. Concurrent calls share one refresh. A 401 from refresh signs the user out; a network failure keeps the current token.
- No migration: the change adds JWT claims only. Alembic head is still `0022_user_token_version`.

## REST endpoints


### health

| Method | Path | Auth | Request body | Query | Response |
|---|---|---|---|---|---|
| GET | `/health` | none | - | - | 200 object |
| GET | `/health/cache` | none | - | - | 200 object |

### auth

| Method | Path | Auth | Request body | Query | Response |
|---|---|---|---|---|---|
| POST | `/api/auth/signup` | none | json:SignupRequest | - | 201 TokenResponse |
| POST | `/api/auth/login` | none | json:LoginRequest | - | 200 TokenResponse |
| POST | `/api/auth/forgot-password/request-otp` | none | json:ForgotPasswordRequestOTP | - | 200 object |
| POST | `/api/auth/forgot-password/verify-otp` | none | json:ForgotPasswordVerifyOTP | - | 200 TokenResponse |
| POST | `/api/auth/refresh` | Bearer | - | - | 200 TokenResponse |
| GET | `/api/auth/me` | Bearer | - | - | 200 UserResponse |
| POST | `/api/auth/avatar` | Bearer | form-data:Body_upload_avatar_api_auth_avatar_post | - | 200 UserResponse |
| DELETE | `/api/auth/avatar` | Bearer | - | - | 200 UserResponse |
| PATCH | `/api/auth/profile` | Bearer | json:ProfileUpdate | - | 200 UserResponse |
| GET | `/api/auth/users/{username}/profile` | Bearer | - | - | 200 UserProfileResponse |
| GET | `/api/auth/recommendations` | Bearer | - | limit | 200 array |
| POST | `/api/auth/heartbeat` | Bearer | - | - | 200 object |

### groups

| Method | Path | Auth | Request body | Query | Response |
|---|---|---|---|---|---|
| POST | `/api/groups/direct/{peer_id}` | Bearer | - | - | 200 GroupResponse |
| GET | `/api/groups` | Bearer | - | - | 200 array |
| POST | `/api/groups` | Bearer | json:GroupCreate | - | 201 GroupResponse |
| GET | `/api/groups/{group_id}` | Bearer | - | - | 200 GroupResponse |
| PATCH | `/api/groups/{group_id}` | Bearer | json:GroupUpdate | - | 200 GroupResponse |
| POST | `/api/groups/{group_id}/avatar` | Bearer | form-data:Body_upload_group_avatar_api_groups__group_id__avatar_post | - | 200 GroupResponse |
| DELETE | `/api/groups/{group_id}/avatar` | Bearer | - | - | 200 GroupResponse |

### members

| Method | Path | Auth | Request body | Query | Response |
|---|---|---|---|---|---|
| POST | `/api/groups/join/{invite_code}` | Bearer | - | - | 200 object |
| GET | `/api/groups/{group_id}/members` | Bearer | - | - | 200 array |
| PATCH | `/api/groups/{group_id}/members/{target_user_id}/nickname` | Bearer | json:NicknameUpdate | - | 200 object |
| PATCH | `/api/groups/{group_id}/members/{target_user_id}/role` | Bearer | json:RoleUpdate | - | 200 object |
| POST | `/api/groups/{group_id}/members/{user_id}/approve` | Bearer | - | - | 200 object |
| DELETE | `/api/groups/{group_id}/leave` | Bearer | - | - | 200 object |
| DELETE | `/api/groups/{group_id}/members/{target_user_id}` | Bearer | - | - | 200 object |

### messages

| Method | Path | Auth | Request body | Query | Response |
|---|---|---|---|---|---|
| GET | `/api/groups/{group_id}/messages` | Bearer | - | limit,before_id | 200 array |
| POST | `/api/groups/{group_id}/messages` | Bearer | json:MessageCreate | - | 201 MessageResponse |
| POST | `/api/groups/{group_id}/upload-attachment` | Bearer | form-data:Body_upload_attachment_api_groups__group_id__upload_attachment_post | - | 200 object |
| POST | `/api/groups/{group_id}/upload-image` | Bearer | form-data:Body_upload_group_image_api_groups__group_id__upload_image_post | - | 200 object |
| POST | `/api/groups/{group_id}/messages/{message_id}/react` | Bearer | json:MessageReactionRequest | - | 200 |
| POST | `/api/groups/{group_id}/messages/{message_id}/pin` | Bearer | - | - | 200 |
| DELETE | `/api/groups/{group_id}/messages/{message_id}/pin` | Bearer | - | - | 200 |
| POST | `/api/groups/{group_id}/messages/{message_id}/forward` | Bearer | json:ForwardMessageRequest | - | 200 |
| POST | `/api/groups/{group_id}/messages/{message_id}/ack` | Bearer | - | delivery_status | 200 |
| PATCH | `/api/groups/{group_id}/disappearing` | Bearer | - | timer_seconds | 200 |
| POST | `/api/groups/{group_id}/archive` | Bearer | - | - | 200 |
| POST | `/api/groups/{group_id}/mute` | Bearer | - | - | 200 |
| DELETE | `/api/groups/{group_id}/messages/{message_id}` | Bearer | - | - | 200 object |
| PATCH | `/api/groups/{group_id}/messages/{message_id}` | Bearer | json:MessageUpdate | - | 200 MessageResponse |

### notifications

| Method | Path | Auth | Request body | Query | Response |
|---|---|---|---|---|---|
| GET | `/api/notifications` | Bearer | - | limit | 200 NotificationFeed |
| POST | `/api/notifications/{notification_id}/respond` | Bearer | json:JoinRequestResponse-Input | - | 200 object |
| PATCH | `/api/notifications/read-all` | Bearer | - | - | 200 object |
| PATCH | `/api/notifications/groups/{group_id}/read` | Bearer | - | - | 200 object |
| PATCH | `/api/notifications/{notification_id}/read` | Bearer | - | - | 200 object |

### feed

| Method | Path | Auth | Request body | Query | Response |
|---|---|---|---|---|---|
| GET | `/api/feed/communities` | Bearer | - | - | 200 array |
| POST | `/api/feed/communities` | Bearer | json:CommunityCreate | - | 201 CommunitySummary |
| GET | `/api/communities` | Bearer | - | - | 200 array |
| POST | `/api/communities` | Bearer | json:CommunityCreate | - | 201 CommunitySummary |
| GET | `/api/feed/communities/{slug}` | Bearer | - | - | 200 CommunitySummary |
| DELETE | `/api/feed/communities/{slug}` | Bearer | - | - | 200 object |
| GET | `/api/communities/{slug}` | Bearer | - | - | 200 CommunitySummary |
| DELETE | `/api/communities/{slug}` | Bearer | - | - | 200 object |
| POST | `/api/feed/communities/{slug}/join` | Bearer | - | - | 200 object |
| POST | `/api/communities/{slug}/join` | Bearer | - | - | 200 object |
| GET | `/api/feed/communities/{slug}/requests` | Bearer | - | - | 200 array |
| POST | `/api/feed/communities/{slug}/requests/{target_user_id}/approve` | Bearer | - | - | 200 object |
| POST | `/api/feed/communities/{slug}/requests/{target_user_id}/reject` | Bearer | - | - | 200 object |
| POST | `/api/feed/communities/{slug}/leave` | Bearer | - | - | 200 object |
| POST | `/api/communities/{slug}/leave` | Bearer | - | - | 200 object |
| POST | `/api/feed/communities/{slug}/avatar` | Bearer | form-data:Body_upload_community_avatar_api_feed_communities__slug__avatar_post | - | 200 CommunitySummary |
| POST | `/api/feed/communities/{slug}/banner` | Bearer | form-data:Body_upload_community_banner_api_feed_communities__slug__banner_post | - | 200 CommunitySummary |
| POST | `/api/feed/upload-image` | Bearer | form-data:Body_upload_post_media_api_feed_upload_image_post | - | 200 object |
| POST | `/api/feed/upload-media` | Bearer | form-data:Body_upload_post_media_api_feed_upload_media_post | - | 200 object |
| GET | `/api/feed` | Bearer | - | feed_type,community_slug,author_username,source,sort,limit,offset | 200 array |
| GET | `/api/feed/users/{username}/posts` | Bearer | - | limit | 200 array |
| POST | `/api/feed/posts` | Bearer | json:PostCreate | - | 201 PostResponse |
| POST | `/api/feed/posts/{post_id}/view` | Bearer | - | - | 200 object |
| GET | `/api/feed/posts/{post_id}` | Bearer | - | - | 200 PostResponse |
| PATCH | `/api/feed/posts/{post_id}` | Bearer | json:PostUpdate | - | 200 PostResponse |
| DELETE | `/api/feed/posts/{post_id}` | Bearer | - | - | 200 object |
| PATCH | `/api/posts/{post_id}` | Bearer | json:PostUpdate | - | 200 PostResponse |
| DELETE | `/api/posts/{post_id}` | Bearer | - | - | 200 object |
| POST | `/api/posts/{post_id}/archive` | Bearer | - | - | 200 PostResponse |
| POST | `/api/feed/posts/{post_id}/archive` | Bearer | - | - | 200 PostResponse |
| POST | `/api/posts/{post_id}/unarchive` | Bearer | - | - | 200 PostResponse |
| POST | `/api/feed/posts/{post_id}/unarchive` | Bearer | - | - | 200 PostResponse |
| POST | `/api/posts/{post_id}/trash` | Bearer | - | - | 200 PostResponse |
| POST | `/api/feed/posts/{post_id}/trash` | Bearer | - | - | 200 PostResponse |
| POST | `/api/posts/{post_id}/restore` | Bearer | - | - | 200 PostResponse |
| POST | `/api/feed/posts/{post_id}/restore` | Bearer | - | - | 200 PostResponse |
| GET | `/api/feed/trash` | Bearer | - | - | 200 array |
| GET | `/api/feed/archive` | Bearer | - | - | 200 array |
| POST | `/api/feed/posts/{post_id}/save` | Bearer | - | collection | 200 |
| DELETE | `/api/feed/posts/{post_id}/save` | Bearer | - | - | 200 |
| GET | `/api/feed/saved` | Bearer | - | collection | 200 array |
| POST | `/api/feed/posts/{post_id}/hide` | Bearer | - | - | 200 |
| POST | `/api/feed/posts/{post_id}/snooze` | Bearer | - | days | 200 |
| POST | `/api/feed/posts/{post_id}/report` | Bearer | - | reason | 200 |
| POST | `/api/feed/posts/{post_id}/notifications` | Bearer | - | - | 200 |
| POST | `/api/posts/{post_id}/react` | Bearer | - | - | 200 object |
| POST | `/api/feed/posts/{post_id}/upvote` | Bearer | - | - | 200 object |
| POST | `/api/feed/posts/{post_id}/react` | Bearer | - | - | 200 object |
| GET | `/api/posts/{post_id}/comments` | Bearer | - | limit,offset | 200 array |
| POST | `/api/posts/{post_id}/comments` | Bearer | json:CommentCreate | - | 201 CommentResponse |
| GET | `/api/feed/posts/{post_id}/comments` | Bearer | - | limit,offset | 200 array |
| POST | `/api/feed/posts/{post_id}/comments` | Bearer | json:CommentCreate | - | 201 CommentResponse |
| DELETE | `/api/posts/comments/{comment_id}` | Bearer | - | - | 200 object |
| DELETE | `/api/feed/comments/{comment_id}` | Bearer | - | - | 200 object |

### shop

| Method | Path | Auth | Request body | Query | Response |
|---|---|---|---|---|---|
| POST | `/api/shop/upload` | Bearer | form-data:Body_upload_shop_image_api_shop_upload_post | - | 200 |
| GET | `/api/shop/me` | Bearer | - | - | 200  |
| PATCH | `/api/shop/me` | Bearer | json:ShopUpdate | - | 200 ShopResponse |
| POST | `/api/shop` | Bearer | json:ShopCreate | - | 201 ShopResponse |
| GET | `/api/shop/public/{shop_id_or_slug}` | none | - | - | 200 ShopResponse |
| GET | `/api/shop/products` | none | - | category,query,shop_id,sort_by,limit,offset | 200 array |
| POST | `/api/shop/products` | Bearer | json:ProductCreate | - | 201 ProductResponse |
| PATCH | `/api/shop/products/{product_id}` | Bearer | json:ProductUpdate | - | 200 ProductResponse |
| DELETE | `/api/shop/products/{product_id}` | Bearer | - | - | 200 object |
| POST | `/api/shop/orders` | Bearer | json:OrderCreate | - | 201 OrderResponse |
| GET | `/api/shop/orders/me` | Bearer | - | limit,offset | 200 array |
| GET | `/api/shop/merchant/orders` | Bearer | - | - | 200 array |
| PATCH | `/api/shop/merchant/orders/{order_id}/status` | Bearer | json:OrderStatusUpdate | - | 200 MerchantOrderResponse |
| GET | `/api/shop/merchant/analytics` | Bearer | - | - | 200 MerchantAnalyticsResponse |
| POST | `/api/shop/coupons/validate` | Bearer | json:CouponValidateRequest | - | 200 CouponValidateResponse |
| GET | `/api/shop/merchant/couriers` | Bearer | - | - | 200 array |
| POST | `/api/shop/merchant/couriers` | Bearer | json:CourierIntegrationCreate | - | 201 CourierIntegrationResponse |
| PATCH | `/api/shop/merchant/couriers/{integration_id}` | Bearer | json:CourierIntegrationUpdate | - | 200 CourierIntegrationResponse |
| DELETE | `/api/shop/merchant/couriers/{integration_id}` | Bearer | - | - | 200 object |
| POST | `/api/shop/merchant/couriers/{integration_id}/test` | Bearer | - | - | 200 CourierIntegrationResponse |
| POST | `/api/shop/merchant/orders/{order_id}/tracking` | Bearer | json:OrderTrackingPushRequest | - | 200 CourierTrackingResponse |
| POST | `/api/shop/couriers/webhook/{webhook_token}` | none | json:CourierWebhookPayload | - | 200 object |
| GET | `/api/shop/orders/{order_code}/tracking` | Bearer | - | - | 200 CourierTrackingResponse |
| POST | `/api/shop/merchant/payouts` | Bearer | json:PayoutRequest | - | 200 PayoutResponse |

### friends

| Method | Path | Auth | Request body | Query | Response |
|---|---|---|---|---|---|
| POST | `/api/friends/request/{target_user_id}` | Bearer | - | - | 200 FriendStatusResponse |
| POST | `/api/friends/accept/{target_user_id}` | Bearer | - | - | 200 FriendStatusResponse |
| POST | `/api/friends/decline/{target_user_id}` | Bearer | - | - | 200 FriendStatusResponse |
| DELETE | `/api/friends/cancel/{target_user_id}` | Bearer | - | - | 200 FriendStatusResponse |
| GET | `/api/friends/requests` | Bearer | - | - | 200 array |
| GET | `/api/friends` | Bearer | - | - | 200 array |
| GET | `/api/friends/status/{target_user_id}` | Bearer | - | - | 200 FriendStatusResponse |
| POST | `/api/friends/unfriend/{target_user_id}` | Bearer | - | - | 200 FriendStatusResponse |
| POST | `/api/friends/block/{target_user_id}` | Bearer | - | - | 200 FriendStatusResponse |
| POST | `/api/friends/unblock/{target_user_id}` | Bearer | - | - | 200 FriendStatusResponse |
| GET | `/api/friends/user/{identifier}` | Bearer | - | - | 200 array |
| GET | `/api/friends/search-users` | Bearer | - | q,limit | 200 array |

### settings

| Method | Path | Auth | Request body | Query | Response |
|---|---|---|---|---|---|
| GET | `/api/user/settings` | Bearer | - | - | 200 UserSettingsResponse |
| PATCH | `/api/user/settings` | Bearer | json:UserSettingsUpdate | - | 200 UserSettingsResponse |
| GET | `/api/user/sessions` | Bearer | - | - | 200 array |
| DELETE | `/api/user/sessions/{session_id}` | Bearer | - | - | 204 |
| POST | `/api/user/sessions/logout-others` | Bearer | - | - | 200 TokenResponse |
| GET | `/api/user/activity-log` | Bearer | - | - | 200 |

### e2ee

| Method | Path | Auth | Request body | Query | Response |
|---|---|---|---|---|---|
| POST | `/api/e2ee/calls/{group_id}/start` | Bearer | json:CallInitiateRequest | - | 200 CallSessionResponse |
| POST | `/api/e2ee/calls/{call_id}/signal` | Bearer | json:CallSignalRequest | - | 200 |
| GET | `/api/e2ee/calls/{group_id}/active` | Bearer | - | - | 200  |

### watch

| Method | Path | Auth | Request body | Query | Response |
|---|---|---|---|---|---|
| GET | `/api/watch/subscriptions` | Bearer | - | - | 200 array |
| POST | `/api/watch/subscriptions/{slug}` | Bearer | - | - | 200 object |
| PATCH | `/api/watch/subscriptions/{slug}` | Bearer | json:WatchSubscriptionUpdate | - | 200 WatchSubscriptionOut |
| GET | `/api/watch/history` | Bearer | - | - | 200 array |
| DELETE | `/api/watch/history` | Bearer | - | - | 200 object |
| POST | `/api/watch/history/{post_id}` | Bearer | json:WatchHistoryUpsert | - | 200 WatchHistoryItemOut |
| GET | `/api/watch/later` | Bearer | - | - | 200 array |
| POST | `/api/watch/later/{post_id}` | Bearer | - | - | 200 object |
| GET | `/api/watch/playlists` | Bearer | - | - | 200 array |
| POST | `/api/watch/playlists` | Bearer | json:WatchPlaylistCreate | - | 200 WatchPlaylistOut |
| DELETE | `/api/watch/playlists/{playlist_id}` | Bearer | - | - | 200 object |
| POST | `/api/watch/playlists/{playlist_id}/items/{post_id}` | Bearer | - | - | 200 object |
| GET | `/api/watch/channels/check-handle` | Bearer | - | slug | 200 object |
| PATCH | `/api/watch/channels/{slug}` | Bearer | json:WatchChannelUpdate | - | 200 CommunitySummary |
| GET | `/api/watch/analytics` | Bearer | - | - | 200 WatchAnalyticsOut |
| POST | `/api/watch/posts/{post_id}/super-thanks` | Bearer | json:WatchSuperThanksCreate | - | 200 WatchSuperThanksOut |
| GET | `/api/watch/posts/{post_id}/super-thanks` | Bearer | - | - | 200 array |
