# Architecture (Phase 10, 2026-12-10)

Gather Mobile is an Expo SDK 58 app (React Native 0.88, React 19, Hermes, React Compiler) in `mobile/`. It talks to the existing FastAPI backend over REST and two WebSockets. There is no server of its own.

## Layers

```
src/app/        Expo Router screens (file-based routes)
src/features/   Feature logic and UI: chat, feed, watch, shop, social, push
src/components/ Design system: ui/, layout/, icons/
src/api/        http client, endpoints/*, zod mappers (snake_case to camelCase), types, query keys
src/auth/       session store (zustand), token storage (SecureStore), refresh
src/realtime/   ReconnectingSocket, event parsing, lifecycle, user socket
src/lib/, hooks/, theme/, config/
```

Rules that keep it maintainable: screens call hooks in `features/*/queries.ts`; hooks call `api/endpoints/*`; endpoints return mapped, validated objects (a malformed payload throws at the mapper, never deep in the UI); query keys live only in `api/queryKeys.ts`.

## Navigation

```mermaid
flowchart TD
  Root["_layout (providers, splash, session restore)"] -->|signed out| Auth["(auth): sign-in, sign-up, forgot-password"]
  Root -->|signed in| App["(app) stack"]
  App --> Tabs["(tabs): Feed, Chats, Watch, Shop, Profile"]
  App --> Chat["chat/[id], chat-info/[id], new-chat"]
  App --> Social["u/[username], friends, search, notifications, edit-profile, settings/*"]
  App --> FeedScreens["post/[id], compose, spaces, space/[slug], saved"]
  App --> WatchScreens["watch/*: player, channel, library, studio, upload"]
  App --> ShopScreens["shop/*: product, cart, checkout, orders, merchant/*"]
  Push["Push notification tap"] -->|routeForPush validates payload| App
```

A sign-out from any cause (button, 401, revoked token, failed validation) flips the session store to `signedOut`; one subscriber in `auth/session.ts` then clears the query cache and every MMKV key except the theme.

## Data flow

```mermaid
flowchart LR
  UI[Screen / hook] -->|useQuery, useMutation| RQ[React Query cache]
  RQ -->|persisted subset| MMKV[(MMKV)]
  RQ --> EP[api/endpoints]
  EP --> HTTP["http client: bearer token, timeout, retry GET with backoff"]
  HTTP --> API[(FastAPI /api)]
  HTTP -->|401| SO[sign out and clear data]
  EP --> MAP["zod mappers"]
  MAP --> RQ
  TOK[(SecureStore: JWT)] --> HTTP
  HTTP -->|near expiry| RF[POST /auth/refresh, shared in-flight]
```

- Reads are cached 30 s fresh and kept 24 h; 4xx errors are not retried; GETs retry network and 5xx failures twice with jittered backoff; writes are never retried automatically.
- Optimistic updates (likes, comments, cart, order status, message send) roll back on error.
- Chat sends are idempotent through `client_msg_id`. Unsent messages live in an MMKV outbox and flush when the connection returns.
- The cart is local (`cart:{userId}`); orders send only ids and quantities, prices come from the server.
- Pagination is offset-based (the backend has no cursors); lists de-duplicate by id.

## Realtime

```mermaid
sequenceDiagram
  participant App
  participant WS as ReconnectingSocket
  participant API as FastAPI /api/ws and /api/groups/id/ws
  App->>WS: start(url, getToken)
  WS->>API: open
  WS->>API: first frame {"type":"auth","token":...}
  API-->>WS: hello / events
  WS-->>App: decoded, zod-validated events (unknown ones ignored)
  Note over WS,API: heartbeat every 25 s, jittered backoff reconnect
  App-->>WS: foreground => reconnectNow, offline => pause
  WS->>App: onOpen(reconnect=true) => refetch (missed frames are lost)
```

- `useUserSocket` (account-wide) invalidates inbox, groups, notifications and friend requests; `useGroupSocket` (per open chat) merges messages by id into the cache, plus typing, presence, reactions, pins and read state.
- A repeatedly rejected token stops the reconnect loop instead of hammering the server.
- The token is sent as the first frame, never in the URL.

## Push

```mermaid
sequenceDiagram
  participant App
  participant Expo as Expo push service
  participant API as Backend
  App->>Expo: getExpoPushTokenAsync (needs EAS project id)
  App->>API: POST /api/push/tokens
  API->>Expo: send (message, join request, friend, order events)
  Expo-->>App: notification (FCM or APNs)
  App->>App: tap => routeForPush(data) => screen
```

The backend respects the "previews" setting and disables tokens on immediate ticket errors; it does not poll receipts. The app hides a foreground push for the conversation that is open on screen (`features/chat/activeChat.ts`).

## Environments

`APP_VARIANT` (`development`, `preview`, `production`) sets the app name, package id suffix and cleartext policy. `EXPO_PUBLIC_API_URL` is validated at startup; production must be https.
