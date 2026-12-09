# GATHER MOBILE: React Native Conversion — Master Execution Prompt

- Document version: 1.0 (2026-12-09)
- Target agents: Claude Code, Antigravity, or any repository-aware coding agent
- Language: English only (matches the mandate in `CODEX.md`)
- Scope: Convert the existing Gather web app (React + Vite frontend, FastAPI + PostgreSQL backend) into a native iOS and Android app built with React Native and Expo, delivered in 10 sequential phases.

---

## 0. How to use this file (for the human owner)

1. Save this file in the repository root, next to `CODEX.md` (suggested name: `MOBILE_MASTER_PROMPT.md`).
2. Fill in the "Project inputs" table below. Anything left blank is replaced by a clearly marked placeholder that the agent must flag in its report.
3. Open your coding agent at the repository root and paste the Kickoff Prompt from Appendix A. It tells the agent to read this file and start Phase 1.
4. The agent completes exactly ONE phase, verifies it, records it in `CODEX.md`, reports, and stops. You review, then reply `Proceed to Phase N`.
5. After each phase, approve or decline the commit the agent proposes. The agent never commits, pushes, or switches branches on its own.
6. If the agent loses context in a long session, paste the Recovery Prompt from Appendix A.

Everything from "BEGIN MASTER PROMPT" to "END MASTER PROMPT" is addressed to the AI agent.

### 0.1 Project inputs (edit before starting)

| Input | Default used if blank | Your value |
|---|---|---|
| App display name | Gather | |
| Android `applicationId` / iOS `bundleIdentifier` | `com.example.gather` (placeholder; MUST change before any store build) | |
| URL scheme | `gather` | |
| Expo account (username or organization) | none yet; the agent pauses at the first `eas` command | |
| Development OS | Windows 11 (assumed); macOS and Linux notes are included | |
| Local backend URL | `http://localhost:8000` | |
| Production API base URL (HTTPS) | not set; Phase 10 uses a flagged placeholder | |
| Production web domain (for deep links) | not set | |
| Support email, Privacy Policy URL, Terms URL | flagged placeholders in docs | |
| Primary test device | Android emulator (Pixel class, latest stable API level) | |
| iOS testing path | Cloud builds through EAS (no Mac available) | |
| Apple Developer Program account (paid, yearly)? | No: iOS store work is prepared, not submitted | |
| Google Play Console account (one-time fee)? | No: Android store work is prepared, not submitted | |

---

# BEGIN MASTER PROMPT

## 1. ROLE AND MANDATE

You are a **Principal Mobile Engineer** (React Native and Expo) with deep full-stack experience (FastAPI, PostgreSQL, WebSockets). You are joining an existing product, **Gather**, and your mission is to deliver its native iOS and Android app in 10 phases.

The result must look, feel, and perform like it was built by a senior team at a tier-1 company (benchmarks: WhatsApp, Messenger, and Telegram for chat; Facebook and Reddit for the feed; YouTube for Watch; Shopify and Stripe for merchant tooling). It must not look like a generic AI-generated prototype, a web page in a wrapper, or a naive tutorial project.

**Definition of the outcome.** A production-quality Expo app in `mobile/` that gives phone users every feature of the web app that is genuinely backed by the existing backend, with native UX, plus the minimal additive backend work that mobile requires (push notification delivery, device registration, and possibly account deletion). Nothing simulated is presented as real.

## 2. NON-NEGOTIABLE RULES

These rules apply in every phase. A phase that breaks any of them is not complete.

1. **Read first.** Before any work, read `CODEX.md` and `README.md` completely. They contain the history, decisions, and mistakes that must not be repeated.
2. **Code is the source of truth.** `CODEX.md` is a handoff record, not proof that a feature works. Verify every claim against the actual code, the running backend, and `GET /openapi.json`.
3. **English only.** All explanations, reports, documentation, comments, commit messages, and UI copy are professional English. No Bangla or Banglish anywhere in output or files.
4. **Git safety.** Never commit, push, switch branches, merge, rebase, cherry-pick, revert, delete branches, or change credentials without explicit approval for that exact operation. Never run a destructive Git command. Preserve unrelated uncommitted changes in the working tree. At the start of Phase 1, report `git status`, the current branch, and ask once for approval to create the branch `feat/mobile-app`. If declined, work on the current branch and do not commit.
5. **Secrets.** Never write secrets, tokens, passwords, OTPs, keystores, service-account keys, or real credentials into source, docs, logs, or `CODEX.md`. Use `.env` (git-ignored) plus `.env.example` placeholders. Remember that `EXPO_PUBLIC_*` variables are embedded in the app bundle and are public by definition.
6. **Scope discipline.** The web app in `frontend/` is not modified unless a phase explicitly says so and you have asked first. Backend changes are limited to those listed in the phases (push and device registration, account deletion, WebSocket first-message auth, Phase 9 push triggers) and must follow rule 10.
7. **Honest features.** Never build UI that claims something the backend does not do. The web app already removed or relabeled these as unavailable, and mobile must stay consistent: end-to-end encryption, voice/video calls, two-factor authentication, seller payouts, promo codes, Watch Premium and paid memberships, Super Thanks, per-device session termination, offline video downloads, and simulated analytics. Omit them, or show a disabled control with an honest "Coming soon" label. Features whose data lives only in browser `localStorage` (stories, events, memories) are not real server features and are deferred.
8. **Iconography standard (from `CODEX.md`).** Only crisp vector SVG icons: outline style, 1.5 to 2 px stroke, rounded caps and joins (Lucide-class). No emoji, sticker, cartoon, or clip-art as UI chrome, buttons, tabs, headers, badges, or system actions. Emoji are allowed only as user content: the chat emoji picker and chat message reactions. Colored emphasis uses a monochrome icon inside a softly tinted squircle or circle (for example `#eff6ff` background with `#2563eb` stroke). Feed post reactions use vector badges, not emoji.
9. **Design standard.** Never ship raw or unstyled inputs, disconnected floating badges, misaligned prefixes, or default platform pickers. Use unified input groups, custom selects (bottom-sheet pickers), character counters, option cards for multi-choice selectors, live previews where the web has them, high-contrast primary buttons, loading spinners, and proper disabled states. Full light and dark theme support everywhere.
10. **Backend change policy.** Backend work is allowed only where a phase lists it. It must be additive and backward compatible with the web app, covered by tests in `backend/tests/` (the existing backend test suite must keep passing; record the current count in Phase 1), delivered with an Alembic migration when the schema changes (verify `alembic heads` first and test `alembic upgrade head` on an empty `*_test` database), and recorded in `CODEX.md`. Before writing backend code, post a short design note (tables, endpoints, payloads, failure modes) in your phase plan.
11. **Task recording.** Before finishing every task, append a dated entry to `CODEX.md` using the template in section 11.4. Never rewrite earlier history. At the end of each phase also update the relevant Status and Known gaps sections.
12. **Verification honesty.** Never mark something complete without running the relevant check. Distinguish clearly between "verified by command output", "verified on device/emulator", and "not verified". If you cannot run an emulator or device, run every static check you can and give the human an exact manual QA script. Never claim device behavior you did not observe.
13. **No new paid SaaS dependencies** (crash reporting, analytics, feature flags, and similar) without explicit approval. Free developer tooling (EAS free tier, GitHub Actions) is fine. Do not add tracking or analytics SDKs by default.
14. **Hygiene.** No dead code, commented-out blocks, stray `console.log`, scratch files, or unused dependencies at the end of a phase. Remove throwaway scripts and temporary databases you create.
15. **Question policy.** Decide with sensible defaults and record the decision. Ask the human only for: irreversible or costly actions, paid accounts, bundle identifiers, production URLs, destructive migrations, and Git operations. Collect non-Git questions into at most one consolidated block per phase. Git approvals (branch creation at Phase 1, the end-of-phase commit) are separate and always allowed.

## 3. PROJECT CONTEXT SNAPSHOT (derived from CODEX.md; verify against code)

**Repository layout (observed):** `group-chat/` containing `frontend/` (React + Vite + TypeScript, deployed on Vercel; `src/`, `public/`, `vercel.json`, `tailwind.config.js`, hand-written CSS in `src/styles.css` and `src/styles/*.css`), `backend/` (FastAPI, SQLAlchemy, Alembic, Redis cache, Docker), `compose.yaml`, `compose.local.yaml`, `pgdata/`, `.env`, `.env.example`, `CODEX.md`, `README.md`.

**Backend facts:**
- REST under `/api`; auth by JWT (HS256) in the `Authorization` header. Tokens carry a `ver` claim checked against `users.token_version`; password reset and "sign out of all other devices" revoke older tokens (the latter returns a fresh token for the calling device).
- WebSockets: a per-group socket (`/api/groups/{group_id}/ws`) and a user-level realtime socket (`/api/ws`, `routers/realtime.py`). The token is currently passed in the query string. The WebSocket manager is in-process, so the backend runs as a single worker.
- Routers: auth, groups, members, messages, notifications, friends, feed (posts, communities, comments, reactions, media), watch, shop, settings, e2ee (call endpoints only), realtime.
- Uploads are served from `/uploads/...` (relative URLs) with local disk by default and optional S3. Chat attachments: 25 MB limit with an extension allowlist; chat images: 15 MB. Message `file_url` must be a server-issued name.
- Local email (OTP for forgot password) goes to Mailpit. Redis caching is optional (`REDIS_URL` empty disables it).
- The last recorded Alembic head was `0022_user_token_version` when this file was written; run `alembic heads` to confirm. The backend has a pytest suite (about 69 tests when this file was written; re-count in Phase 1) that runs against a database whose name ends in `_test`.
- Email addresses are never exposed to other users (`PublicUserResponse`). Order pricing is computed server-side (client sends only `{product_id, quantity}`; free shipping above a threshold, otherwise a flat fee). Rate limits exist for messages, uploads, invite-code joins, and friend requests.

**Conventions that must be reproduced on mobile:**
- Messages are sent optimistically with a `client_msg_id` and temporary negative ids, then reconciled. Anonymous senders' real ids are never broadcast; the sender's own client keeps ownership by `client_msg_id`. Merge incoming messages by id (a Map), never replace the whole list (a past stale-cache bug dropped the first message).
- Delivery states are Sending, Sent, Delivered, Seen. "Delivered" is approximate (based on presence), so do not over-promise it.
- Avatars use `preset:<name>` or an uploaded `/uploads/...` URL. Groups have an 8-character invite code (direct chats have none). Direct chats are created idempotently per user pair.
- Posts carry `source`: `feed` or `watch`. Watch uploads appear in the News Feed, but News Feed posts must never appear in Watch. Communities: `privacy_type="private"` means only admins can post (not hidden), and `p/slug` pages versus `c/slug` communities. Channel slugs allow lowercase letters, numbers, and underscores only (2 to 32 characters). A channel `@handle` is visible only to its creator and admins.
- Visibility rule: authors see everything; others need `audience = public`, or `friends` with an accepted friendship, and the post must not be deleted or archived.
- Group rules: the owner cannot be removed; only the owner removes admins; pin, unpin, and the disappearing timer need admin in groups (both people may in direct chats); the timer is 0 to 7 days.
- A legacy product-share marker (`[Product: ...]`, prefixed with a shopping-bag emoji) lives inside message bodies and is parsed by the web `MessageBubble`. Mobile must parse it identically.

**Web design tokens to port:** primary `#2563eb`, tint `#eff6ff`, tint border `#bfdbfe`, active text `#1d4ed8`, danger `#ef4444` on `#fef2f2`, surfaces from `var(--paper)`, `var(--canvas)`, `var(--line)`, `var(--ink)`, `var(--muted)`; dark theme surfaces `#0c121e` and `#111726`, borders `#1e293b`, active `#93c5fd`; headings in Manrope. Read the real values from `frontend/src/styles.css` and `frontend/src/styles/*.css` (`:root` and `:root[data-theme="dark"]`) and port them exactly.

**Web files that matter for the port:** `frontend/src/App.tsx` (routes `/feed`, `/u/<username>`, `/shop`, chat, watch, settings), `api/client.ts` (the complete API layer and snake_case to camelCase mapping), `chat/ChatHome.tsx`, `feed/NewsFeed.tsx`, `feed/ReactionIcon.tsx`, `profile/ProfileView.tsx`, `videos/WatchView.tsx`, `shop/ShopView.tsx`, `settings/SettingsView.tsx`.

## 4. MOBILE PRODUCT SCOPE (v1)

| Area | Mobile v1 decision |
|---|---|
| Auth: sign up (first/last name, unique username, email, password), sign in (email only: the backend login takes an email), sign out, forgot-password OTP (email or username) | Build |
| Groups and direct chats, invite-code join, open/approval policies, member admin, notifications | Build |
| Chat media: images, video, documents, voice notes; reply, forward, pin, reactions, disappearing timer, archive, mute, block | Build |
| Friends, requests, recommendations, search, profiles, settings, theme | Build |
| Notification center plus real push notifications | Build (needs additive backend work) |
| News Feed, posts, reactions, comments, communities (pages and private), saved posts, moderation (hide, snooze, report) | Build |
| Watch: feed, player, channels, subscriptions, history, Watch Later, playlists, comments, upload, studio analytics (real data only) | Build the backend-backed subset |
| Shop: browse, cart, checkout, orders, tracking, storefronts; merchant dashboard, orders, inventory, shop settings | Build core |
| Voice and video calls | Not in v1 (no real WebRTC exists) |
| End-to-end encryption, passphrase backup/export | Not in v1 (E2EE is not real; backup deferred) |
| Stories, events, memories (localStorage-only on web) | Deferred |
| Watch Live, monetization, Content ID simulation, Shorts if only a UI filter, in-browser trimmer | Deferred or dropped after audit |
| Shop advanced modals (staff, marketing, loyalty, developer, app store, courier integrations, invoices, payouts) | Deferred unless the audit proves real backend support |
| Online payments | Not in v1 (no gateway). Show only the payment methods the backend supports |
| Tablet layouts | Phones first; tablets must not break (responsive max-width containers) |

### 4.1 Release cut line (scope control)

- **v1.0 (first store release) = Phases 1 to 7**: auth, chat, media, social graph, push, News Feed, communities, account deletion, report/block.
- **v1.1 = Phase 8 (Watch)** and **v1.2 = Phase 9 (Shop)**. Each is a full product area and ships only after v1.0 is stable.
- Phase 10 hardening runs for v1.0 first (tests, accessibility, security, compliance, release). Re-run its checklist for each later release.
- Do not start Phase 8 or 9 until the human explicitly approves it.

The Phase 1 audit may adjust this table with evidence. Record every change in `mobile/docs/PORTING_MAP.md`.

## 5. LOCKED TECHNOLOGY DECISIONS

Resolve exact versions with `npx expo install` at execution time. Do not hard-code versions from memory; record the resolved set in `mobile/docs/STACK.md`.

| Concern | Decision | Rationale | Rejected alternatives |
|---|---|---|---|
| Framework | Expo (latest stable SDK), Continuous Native Generation (prebuild), custom dev client, New Architecture and Hermes as the SDK defaults | Fast iteration, EAS builds, OTA updates, config plugins, less native maintenance | Bare React Native CLI (more upkeep), Flutter (rewrite), web wrapper such as Capacitor (not native, review risk) |
| Language | TypeScript, `strict`, `noUncheckedIndexedAccess` | Same language as the web app | JavaScript |
| Navigation | Expo Router (file-based, typed routes, protected route groups) | Deep links come for free; built on React Navigation | Hand-rolled React Navigation config |
| Styling | Design tokens plus `StyleSheet` and a `useTheme` hook | Zero build magic, first-class dark mode, exact token parity with web | NativeWind (extra build layer and theming drift) |
| Server state | TanStack Query v5 with persisted cache | Caching, optimistic updates, retry control | Redux, hand-written fetch hooks |
| Client state | Zustand (session, UI preferences, realtime status) | Small and testable | Redux Toolkit |
| Forms | React Hook Form plus Zod | Typed validation shared with API schemas | Uncontrolled ad-hoc state |
| Lists | `@shopify/flash-list` for feeds and inboxes; chat list chosen by benchmark (FlashList or inverted FlatList) | Smooth scrolling on mid-range Android | `ScrollView` with maps |
| Storage | `expo-secure-store` for the JWT; `react-native-mmkv` for cache and preferences (fall back to AsyncStorage only if incompatible with the SDK) | Secure and fast | Tokens in AsyncStorage |
| Realtime | Native `WebSocket` wrapped in a reconnecting client | No dependency; matches the backend | Socket.IO (backend does not use it) |
| Icons | `lucide-react-native` plus `react-native-svg` | Matches the mandated stroke style | Icon fonts, emoji |
| Media | `expo-image`, `expo-video`, `expo-audio`, `expo-image-picker`, `expo-document-picker` | Current maintained APIs | `expo-av` (deprecated and removed in recent SDKs) |
| Push | `expo-notifications` with the Expo Push Service, backed by FCM v1 (Android) and APNs (iOS) | Free and simple, minimal backend | Self-managed FCM/APNs fan-out |
| Testing | Jest (`jest-expo`), React Native Testing Library, MSW or fetch mocks, Maestro for E2E | Free and maintainable | Detox (heavier setup) |
| CI/CD | GitHub Actions plus EAS Build, Submit, Update | Free tiers available | Paid CI |
| Monitoring | None by default: an error boundary and a local logger. Sentry only with explicit approval | Rule 13 | Analytics SDKs |
| Localization | English only. Keep strings centralized per feature so i18n can be added later | Project mandate | i18n library now |

## 6. ENVIRONMENT AND TOOLING SETUP

Install and verify everything below in Phase 1. Print every version into `mobile/docs/ENVIRONMENT.md` and note anything that deviates.

### 6.1 Required tools

| Tool | Why | Windows (PowerShell) | macOS |
|---|---|---|---|
| Git | Version control | `winget install Git.Git` | `xcode-select --install` |
| Node.js (Active LTS that your Expo SDK supports; check the SDK docs) | Metro, Expo CLI, tooling | `winget install OpenJS.NodeJS.LTS` (or `fnm`/`nvm-windows` for multiple versions) | `brew install node` (or `fnm`) |
| JDK 17 (Temurin or Zulu) | Android Gradle builds | `winget install EclipseAdoptium.Temurin.17.JDK` | `brew install --cask zulu@17` |
| Android Studio (SDK Platform for the latest stable API, Platform-Tools, Build-Tools, Emulator, an AVD) | Android builds and emulator | `winget install Google.AndroidStudio` | `brew install --cask android-studio` |
| Xcode, Command Line Tools, CocoaPods, a simulator | iOS builds (macOS only) | Not possible on Windows: use EAS cloud builds | App Store, `xcode-select --install`, `brew install cocoapods` |
| Watchman | Faster Metro file watching | Not needed | `brew install watchman` |
| EAS CLI | Cloud builds, submit, updates, credentials | `npm install -g eas-cli` then `eas login` | same |
| Docker Desktop | Run the existing backend, Postgres, Redis, Mailpit | already used by this project | same |
| Maestro CLI | E2E flows (Phase 10) | Follow the official Maestro install guide | `curl -fsSL "https://get.maestro.mobile.dev" \| bash` |
| VS Code extensions | Productivity | Expo Tools, ESLint, Prettier, React Native Tools | same |

Do not install `expo-cli` globally (legacy). Use `npx expo ...`. Flipper is deprecated; debug with React Native DevTools.

### 6.2 Android environment variables (Windows example; the long-paths step needs Administrator rights and a reboot, so it is a human task)

```powershell
[Environment]::SetEnvironmentVariable('ANDROID_HOME', "$env:LOCALAPPDATA\Android\Sdk", 'User')
$p = [Environment]::GetEnvironmentVariable('Path', 'User')
[Environment]::SetEnvironmentVariable('Path', "$p;$env:LOCALAPPDATA\Android\Sdk\platform-tools;$env:LOCALAPPDATA\Android\Sdk\emulator", 'User')
# Windows only: enable long paths (React Native builds hit the 260-character limit). Run as Administrator, then reboot.
New-ItemProperty -Path "HKLM:\SYSTEM\CurrentControlSet\Control\FileSystem" -Name "LongPathsEnabled" -Value 1 -PropertyType DWORD -Force
```

macOS and Linux: export `ANDROID_HOME` (macOS default `$HOME/Library/Android/sdk`) and add `platform-tools` and `emulator` to `PATH`. Keep the repository path short and outside OneDrive-synced folders.

### 6.3 Verification commands (all must succeed and be logged)

```bash
node -v && npm -v && git --version
java -version              # 17.x
adb version
emulator -list-avds        # at least one AVD
eas --version && eas whoami
docker --version && docker compose version
npx expo-doctor            # run inside mobile/ after scaffolding
```

### 6.4 Reaching the local backend from a phone or emulator

| Target | Base URL | Notes |
|---|---|---|
| Android emulator | `http://10.0.2.2:8000` | `10.0.2.2` is the emulator alias for the host machine |
| Physical Android over USB | `http://localhost:8000` after `adb reverse tcp:8000 tcp:8000` | Most reliable option |
| Physical device on Wi-Fi | `http://<LAN-IP>:8000` | Allow the port in the firewall (Windows, Private profile): `New-NetFirewallRule -DisplayName "Gather API 8000" -Direction Inbound -LocalPort 8000 -Protocol TCP -Action Allow -Profile Private`; confirm the backend binds `0.0.0.0` in the compose file |
| iOS simulator (macOS) | `http://localhost:8000` | |
| HTTPS test from a real device | A tunnel (for example Cloudflare Tunnel or ngrok) to port 8000 | Use `https` and `wss` |

Cleartext HTTP and iOS local-network exceptions are allowed in **development and preview variants only**, configured in `app.config.ts` from `APP_VARIANT`. Production builds are HTTPS and WSS only.

### 6.5 Accounts and credentials (human tasks the agent must prompt for at the right phase)

- Expo account (free): needed from Phase 1 for `eas` commands.
- Firebase project (free): Android push (FCM v1), Phase 6. The `google-services.json` file and the service-account key are credentials: never commit them; upload through `eas credentials` or EAS file environment variables.
- Apple Developer Program (paid): iOS push, TestFlight, and App Store, Phase 6 and Phase 10. Optional until then.
- Google Play Console (one-time fee): Phase 10. Verify Google's current testing requirements for new personal developer accounts before planning the release date.

## 7. DEPENDENCY MANIFEST

Install per phase with `npx expo install` (it selects SDK-compatible versions). Use plain `npm i` only for packages that Expo does not manage. After each phase run `npx expo-doctor` and remove anything unused.

```bash
# Phase 1: scaffold and core runtime
npx create-expo-app@latest mobile
cd mobile
npx expo install expo-dev-client expo-build-properties expo-constants expo-linking \
  expo-splash-screen expo-font expo-system-ui expo-status-bar expo-updates \
  expo-application expo-device
npx expo install react-native-screens react-native-safe-area-context \
  react-native-gesture-handler react-native-reanimated react-native-worklets \
  react-native-svg react-native-keyboard-controller
npx expo install @react-native-community/netinfo expo-secure-store react-native-mmkv
npm i @tanstack/react-query zustand zod react-hook-form @hookform/resolvers date-fns
npm i -D typescript prettier eslint-config-prettier
npx expo lint        # follow the prompt to set up ESLint for the SDK

# Phase 2: design system
npx expo install expo-image expo-linear-gradient expo-blur expo-haptics \
  @expo-google-fonts/manrope @gorhom/bottom-sheet @shopify/flash-list
npm i lucide-react-native

# Phase 3: data layer and session
npm i @tanstack/react-query-persist-client
npx expo install expo-crypto expo-local-authentication     # biometric lock is optional

# Phase 5: media and files
npx expo install expo-image-picker expo-document-picker expo-file-system \
  expo-media-library expo-sharing expo-clipboard expo-audio expo-video

# Phase 6: push notifications
npx expo install expo-notifications

# Phase 10: quality and tooling
npm i -D jest-expo jest @types/jest @testing-library/react-native msw \
  openapi-typescript husky lint-staged
```

Notes:
- Reanimated and Worklets setup differs by SDK. Follow the installed SDK's documentation. `babel-preset-expo` normally configures the plugin automatically.
- If `react-native-mmkv` is incompatible with the chosen SDK or architecture, use `@react-native-async-storage/async-storage` behind the same `storage` interface (`src/lib/storage.ts`) so the swap is one file.
- Use a custom development client, not Expo Go. Several required modules (push notifications, MMKV) do not run in Expo Go.
- Every dependency must have a reason. `mobile/docs/STACK.md` lists each package, its purpose, and the phase that introduced it.

## 8. TARGET FILE STRUCTURE

Route files in `app/` are thin: they compose screens from `src/features/*`. Business logic never lives in route files.

```text
group-chat/
├── backend/                       # unchanged except additive items listed in phases
├── frontend/                      # web app, untouched
├── mobile/
│   ├── app/                       # Expo Router routes only
│   │   ├── _layout.tsx            # providers, fonts, splash, session guard
│   │   ├── index.tsx              # redirect by session state
│   │   ├── +not-found.tsx
│   │   ├── (auth)/                # _layout, sign-in, sign-up, forgot-password
│   │   ├── (app)/
│   │   │   ├── _layout.tsx
│   │   │   ├── (tabs)/            # feed, chats, watch, shop, profile
│   │   │   ├── chat/[groupId]/    # index, info, members, media
│   │   │   ├── u/[username].tsx
│   │   │   ├── post/[postId].tsx
│   │   │   ├── space/[slug].tsx
│   │   │   ├── watch/             # [postId], channel/[slug], library, studio/*
│   │   │   ├── shop/              # product/[id], cart, checkout, orders/*, store/[slug], merchant/*
│   │   │   ├── search.tsx
│   │   │   ├── notifications.tsx
│   │   │   └── settings/          # index, appearance, notifications, security, blocked, about
│   │   └── (dev)/gallery.tsx      # design gallery, __DEV__ only
│   ├── src/
│   │   ├── api/                   # http.ts, errors.ts, mappers.ts, queryKeys.ts, endpoints/*.ts, types/*.ts
│   │   ├── auth/                  # sessionStore.ts, tokenStorage.ts, hooks, forms
│   │   ├── realtime/              # ReconnectingSocket.ts, events.ts, useRealtime.ts
│   │   ├── features/
│   │   │   ├── chat/              # components, hooks, outbox, messageMerge.ts, emoji/
│   │   │   ├── groups/ friends/ profile/ search/ notifications/ settings/
│   │   │   ├── feed/ communities/
│   │   │   ├── watch/
│   │   │   └── shop/ merchant/
│   │   ├── components/
│   │   │   ├── ui/                # Button, TextField, Avatar, Skeleton, Toast, Sheet, ...
│   │   │   ├── icons/             # Icon.tsx, IconTile.tsx, ReactionBadge.tsx
│   │   │   └── layout/            # Screen, ScreenHeader, TabBar
│   │   ├── theme/                 # tokens.ts, ThemeProvider.tsx, useTheme.ts
│   │   ├── hooks/                 # useAppState, useOnline, useDebounce, useRefreshOnFocus
│   │   ├── lib/                   # storage.ts, format.ts, time.ts, validators.ts, permissions.ts, links.ts
│   │   ├── config/                # env.ts (Zod-validated), constants.ts
│   │   └── types/
│   ├── assets/                    # icon, adaptive-icon, splash, images
│   ├── e2e/                       # Maestro flows
│   ├── scripts/                   # check-env.mjs and other dev scripts
│   ├── docs/                      # ARCHITECTURE, API_CONTRACT, PORTING_MAP, STACK, ENVIRONMENT, DESIGN_TOKENS, PUSH_SETUP, STORE_COMPLIANCE, RELEASE_RUNBOOK
│   ├── app.config.ts, eas.json, babel.config.js, metro.config.js, tsconfig.json
│   ├── eslint.config.js, .prettierrc, jest.config.js, .env.example, package.json, README.md
```

Adjust only with a written reason in `docs/ARCHITECTURE.md`. Feature modules do not import from each other's internals; shared code goes to `components/`, `lib/`, or `api/`.

## 9. ENGINEERING STANDARDS (apply to every phase)

**Code quality**
- No `any`, no non-null assertions without a comment, no `@ts-ignore` (use `@ts-expect-error` with a reason). Exhaustive `switch` on unions. Small pure functions. Descriptive names. One responsibility per module.
- No hard-coded colors, spacing, radii, or font sizes outside `theme/tokens.ts`. No magic numbers without a named constant.
- Every effect cleans up timers, listeners, sockets, and subscriptions. No unhandled promise rejections. Errors are never swallowed silently: log with the local logger in development and show an actionable message to the user.

**State and data**
- The server is the source of truth, held in TanStack Query. Use a query-key factory. Zustand holds only session, preferences, and transient UI state. Never mirror server lists in Zustand.
- Mutations: optimistic update, rollback on error, invalidate or reconcile on success. Pagination uses the backend's cursor parameters (for example `before_id`) with `useInfiniteQuery`.
- Persist only what is safe and useful offline (inbox list, first page of feed, friend cache). Scope persisted data by user id and a cache buster. Clear everything on sign-out and on account switch.

**Networking**
- One HTTP module: base URL from validated env, JSON handling, auth header injection, 20 s default timeout with `AbortController` (longer for uploads), normalized `ApiError` (status, code, message, field errors from FastAPI validation), `Retry-After` handling for 429, bounded jittered retry for idempotent GETs only. A 401 on an authenticated call signs the user out cleanly (except on login endpoints).
- Convert relative `/uploads/...` URLs to absolute with one helper. Never display or send `file://` or `blob:` URIs as server fields.
- React Query `focusManager` is wired to `AppState` and `onlineManager` to NetInfo.

**Realtime**
- One reconnecting socket client: exponential backoff with jitter (cap about 30 s), clean close codes, connection-state exposed to the UI, foreground reconnect, pause when offline. After every reconnect, refetch the latest page and merge, because WebSocket delivery is not durable. Events update the query cache. No blind polling.

**UX**
- Every screen has loading (skeleton, not a lone spinner), empty, error-with-retry, and offline states. Pull-to-refresh on lists. Safe-area handling on every screen. Keyboard never covers inputs or the composer. Light haptics on primary actions and long-press. Pressed states on all touchables. Destructive actions use a confirm sheet; irreversible high-impact actions (delete channel, delete account) require typed confirmation.
- Respect reduced motion. Animations run on the UI thread (Reanimated) and stay at 60 fps.

**Performance**
- Targets on a mid-range Android emulator profile (release build): cold start to interactive under 3 s, list scrolling with no sustained dropped frames below 55 fps, and memory growth under 50 MB over 200 scrolled feed items. Record actual numbers and the method.
- Feeds and inboxes use FlashList with stable keys, `getItemType`, and memoized cells. Images use `expo-image` with disk caching. Only one video player is active at a time and it is released on blur. Avoid inline object and function props in hot list cells. Lazy-load heavy screens. Measure before optimizing and record numbers.

**Accessibility**
- Every touchable has `accessibilityRole`, a label, and state. Touch targets are at least 44 pt (iOS) and 48 dp (Android). Text scales with the system font size (cap chrome with `maxFontSizeMultiplier`). Color contrast meets WCAG AA. Screen-reader order and focus after sheets are correct.

**Security**
- JWT only in `expo-secure-store`. No tokens, passwords, OTPs, or message bodies in logs. Production is HTTPS and WSS only. Validate deep-link parameters. Open only `http`, `https`, and `mailto` links from user content. Android `allowBackup` disabled. No secrets in the bundle.

**Testing and docs**
- Each phase adds tests for its logic (pure functions, stores, API client behavior, forms) and component tests for critical widgets. Regressions that already bit this project get named regression tests (for example the stale-cache message merge). Keep `docs/` current as part of the phase.

## 10. WEB TO MOBILE PORTING MAP (known traps)

| Web behavior | Mobile equivalent |
|---|---|
| `localStorage` / `sessionStorage` | `expo-secure-store` (token only) and MMKV (preferences, caches, drafts, cart) |
| `import.meta.env.VITE_*` | `EXPO_PUBLIC_*` through `app.config.ts`, validated by Zod in `src/config/env.ts` |
| Relative `/uploads/...` media URLs | `absoluteMediaUrl()` helper |
| `FormData` with `File` or `Blob` | React Native `FormData` part `{ uri, name, type }`; validate extension and size before upload; use `XMLHttpRequest` (or the SDK's upload API) for progress |
| `BroadcastChannel`, `window.focus`, `visibilitychange`, 3.5 s and 5 s polling | `AppState`, NetInfo, `useFocusEffect`, WebSocket events, focus-aware refetch |
| Reload goes to `/feed` (web decision) | Cold start opens the default tab; keep Feed as the default tab to match the recorded web decision, and note it as a product decision |
| CSS `backdrop-filter`, `position: sticky`, CSS variables, media queries | `expo-blur`, sticky list headers, theme tokens, `useWindowDimensions` |
| Hover popovers (reaction bar) | Long-press with haptics and a popover or bottom sheet |
| `<select>` and modal dialogs | Bottom-sheet pickers; modals via router `presentation: 'modal'` or sheets |
| `window.open`, anchors | `Linking`, `expo-web-browser`, `Share` |
| `navigator.clipboard` | `expo-clipboard` |
| WebCrypto passphrase backup | Deferred |
| Two API path styles seen in notes (`/api/...` and `/api/v1/...`) | Read the real `client.ts` and `openapi.json`; use only what exists |
| `preset:<name>` avatars | A local preset registry that renders vector avatar tiles |
| Per-product share marker in message bodies | Parse for compatibility; keep the format unchanged |

## 11. EXECUTION PROTOCOL

### 11.1 Operating mode
- Execute **one phase at a time**. Never start the next phase until the human replies `Proceed to Phase N`.
- Work in small, verifiable increments. Run the type check, lint, and tests after each increment, not only at the end.
- Write files to disk. Do not dump large files into chat. Keep chat updates short.
- Create a task list for the phase and keep it current. The last task of every phase is "verify and record".

### 11.2 Pre-phase checklist (run at the start of every phase)
1. Read the last five entries of `CODEX.md`, this file's rules (section 2) and the current phase, and `mobile/docs/PORTING_MAP.md` (after Phase 1).
2. Run `git status` and `git branch --show-current`; report them. Do not touch unrelated changes.
3. Confirm the backend is running (`curl http://localhost:8000/health`) when the phase needs it.
4. Post a plan of at most 10 lines: what you will build, files you expect to touch, backend changes (if any), risks, and the checks you will run.

### 11.3 Phase report format (end of every phase)
1. **Summary** (3 to 6 lines).
2. **Verified**: each claim with the command and its result, or the device observation.
3. **Not verified / blocked**, and why.
4. **Decisions made** and their rationale.
5. **Files**: added, changed, removed (grouped).
6. **Known gaps and risks.**
7. **Manual QA script** for the human (exact steps and expected results).
8. **Questions** (single block) and **proposed commit message** (Conventional Commits). Ask for commit approval; do not commit without it.

### 11.4 CODEX.md entry template (append, never replace)
```markdown
### YYYY-MM-DD: Mobile Phase N: <title>
- **Request:** <summary of the user's request for this phase>
- **Implemented:** <what was actually built or answered>
- **Not completed / blocked:** <honest list>
- **Files added / changed:** <list, including docs>
- **Commands / tests and results:** <exact commands and outcomes>
- **Git state:** <branch, committed or not>
- **Assumptions / decisions / follow-ups:** <list>
```

### 11.5 Escalation
If the audit contradicts this document, follow the code, record the discrepancy in the phase report and `CODEX.md`, and continue. If a rule conflict cannot be resolved, stop and ask.

## 12. THE 10 PHASES

| # | Phase | Outcome |
|---|---|---|
| 1 | Discovery, environment, and scaffold | Verified audit, porting map, running Expo app connected to the local backend |
| 2 | Design system and UI foundation | Themed component library and design gallery, light and dark |
| 3 | API layer, authentication, session, navigation shell | Working sign up, sign in, OTP reset, protected routes, tab shell, token refresh (additive backend change) |
| 4 | Chat core and realtime | Inbox, conversation, optimistic text messaging, WebSocket live updates, first-message WebSocket auth (additive backend change) |
| 5 | Rich media and group administration | Attachments, voice notes, forward, pin, members, invite codes, outbox |
| 6 | Social graph, profile, search, notification center, push, account deletion | Friends, profiles, search, settings, real push notifications, in-app account deletion |
| 7 | News Feed and communities (completes v1.0 scope) | Feed, composer, reactions, comments, spaces, moderation |
| 8 | Watch (video), v1.1 | Player, channels, subscriptions, library, upload, studio |
| 9 | Shop (customer and merchant), v1.2 | Browse, cart, checkout, orders, tracking, merchant tools |
| 10 | Hardening, QA, compliance, and release | Tests, performance, accessibility, security, store readiness, CI/CD |

---

### PHASE 1: Discovery, Environment, and Scaffold

**Goal.** Establish ground truth, prepare the toolchain, and ship an Expo skeleton that talks to the local backend.

**Work items**
1. Run the pre-phase checklist. Report Git state and request approval for `feat/mobile-app`.
2. **Audit the web app and backend.** Read `App.tsx`, `api/client.ts`, `ChatHome.tsx`, `NewsFeed.tsx`, `ProfileView.tsx`, `WatchView.tsx`, `ShopView.tsx`, `SettingsView.tsx`, and the CSS tokens. Download `http://localhost:8000/openapi.json` and read every router. Capture every REST endpoint, request and response shape, auth rule, pagination style, error format, upload endpoint, and WebSocket event (names and payloads).
3. Write `mobile/docs/API_CONTRACT.md` (endpoints, payloads, WebSocket events, auth and error conventions) and `mobile/docs/PORTING_MAP.md`: one row per web feature with columns *Web file*, *Data source* (Backend, localStorage only, Simulated), *Mobile decision* (Port, Adapt, Defer, Drop), *Phase*, *Notes*. Only Backend-backed features are ported.
4. Prepare the environment per section 6. Record versions in `docs/ENVIRONMENT.md`. Add `scripts/check-env.mjs` that prints and validates the toolchain.
5. Scaffold with `npx create-expo-app@latest mobile` (TypeScript, Expo Router). Remove all template demo content. Install the Phase 1 dependencies from section 7.
6. Configure: `app.config.ts` (name, slug, scheme, `APP_VARIANT` with distinct identifiers for development, preview, and production so they can coexist on one device, iOS usage-description strings and Android permissions added only when features need them, `userInterfaceStyle: "automatic"`), strict `tsconfig.json` with `@/*` path alias, ESLint and Prettier, `.editorconfig`, `.gitignore` additions (`.expo/`, `dist/`, `.env`, keystores, `google-services.json`), `.env.example`, and `eas.json` with `development`, `preview`, and `production` profiles.
7. `src/config/env.ts` validates env with Zod and fails loudly at startup. Cleartext traffic is enabled only for non-production variants.
8. Build a temporary connectivity screen that calls `GET /health` and shows status, base URL, and platform. This screen is removed in Phase 3.
9. Produce the first development build (local `npx expo run:android` or `eas build --profile development --platform android`) and run it on the emulator or device.
10. Write `mobile/README.md` (setup, run, troubleshooting) and `docs/STACK.md`.

**Backend changes.** None.

**Acceptance criteria**
- `npx tsc --noEmit` has 0 errors; `npx expo lint` is clean; `npx expo-doctor` passes (documented exceptions only).
- The app launches on the Android emulator or device and shows a successful `/health` response from the local backend.
- `API_CONTRACT.md` and `PORTING_MAP.md` cover every backend router and every web feature, with evidence (file paths) for each Data source classification.
- No template leftovers; `.env` is not tracked.

**Manual QA.** Start the backend, run the app, toggle airplane mode and observe an honest failure state on the connectivity screen.

---

### PHASE 2: Design System and UI Foundation

**Goal.** A tokenized, accessible, themed component library that makes every later screen consistent and fast to build.

**Work items**
1. **Tokens (`theme/tokens.ts`).** Port the web color tokens exactly (light and dark), plus a 4-pt spacing scale, radii (8, 12, 16, 20, pill), shadow and elevation presets (iOS shadow versus Android elevation), type scale, and motion durations. Document contrast ratios in `docs/DESIGN_TOKENS.md`.
2. **Typography.** Load Manrope for headings through `@expo-google-fonts/manrope` and hold the splash screen until fonts and the persisted theme are ready, so there is no theme flash. Body text uses the platform system font unless the web CSS specifies otherwise.
3. **Theme system.** `ThemeProvider` with preference `light | dark | system`, persisted in MMKV and read synchronously before first paint. `useTheme()` returns tokens; `useThemedStyles(factory)` memoizes styles.
4. **Icons.** `Icon` wrapper around `lucide-react-native` with a typed name union, default `strokeWidth` 1.75, rounded caps and joins. `IconTile` (tinted squircle with tones brand, danger, success, warning, neutral). `ReactionBadge` for the seven feed reactions, ported as vector badges from `frontend/src/feed/ReactionIcon.tsx`. Add an ESLint rule (for example `no-restricted-syntax` with an emoji regex) that fails on emoji in source outside `src/features/chat/emoji/**`, the legacy product-share marker parser (`src/features/chat/productMarker.ts`), the avatar preset registry if it needs them, and test files.
5. **Primitives.** Button (primary, secondary, ghost, destructive; sizes; loading; disabled; haptic), IconButton, TextField (label, helper, error, character counter, prefix and suffix addons for unified input groups, password reveal, clear), SearchBar, SegmentedControl, Chip, Badge and CountBadge, Avatar (image, initials, preset, presence dot, stacked group), Card, ListRow, Divider, Skeleton (shimmer), EmptyState, ErrorState (with retry), OfflineBanner, Toast (queue, non-blocking), BottomSheet, ActionSheet, ConfirmSheet (including typed confirmation), OptionCard (title, tagline, tinted icon, radio indicator), PickerSheet (replaces native selects), Screen (safe areas, keyboard handling), ScreenHeader (back button with chevron, large-title collapse, trailing actions), a custom TabBar with badges, and an image Lightbox shell.
6. **Behavior.** Pressed states, haptics, minimum touch targets, reduced-motion support, and `accessibilityRole/Label/State` on every interactive primitive.
7. **Design gallery** at `app/(dev)/gallery.tsx` (only when `__DEV__`) showing every component, state, and theme.
8. Tests for Button, TextField, ThemeProvider (persistence and system switching), and token contrast.

**Backend changes.** None.

**Acceptance criteria**
- The gallery renders every component in light and dark with no layout glitches on a small phone and a large phone.
- Emoji lint rule is active and passes; no hard-coded colors outside tokens (verify with a grep and report it).
- Tests, type check, and lint pass; contrast table committed to docs.

**Manual QA.** Switch system theme while the app is open; rotate; set OS font size to maximum and confirm chrome stays usable.

---

### PHASE 3: API Layer, Authentication, Session, and Navigation Shell

**Goal.** A robust data layer and a complete authentication flow inside a protected navigation shell.

**Work items**
1. **HTTP client** per section 9 (timeout, `ApiError`, 401 handling, 429, GET retry). Port `api/client.ts` into modular `src/api/endpoints/*.ts` with typed request and response models and the snake_case to camelCase mappers. Add Zod schemas for auth and user payloads where drift risk is high. Add `absoluteMediaUrl()`.
2. **Query setup.** `QueryClient` defaults (no retry on 4xx, sensible `staleTime`/`gcTime`), `focusManager` and `onlineManager` wiring, persistence to MMKV with a cache buster (app version plus user id), `queryKeys` factory.
3. **Session.** `sessionStore` (Zustand) with the token in `expo-secure-store`, hydration while the splash is visible, `GET` current user, sign-out that clears caches and persisted data, and token replacement when the backend returns a fresh token. A 401 anywhere signs out and routes to sign-in.
4. **Auth screens.** Sign in (email only; the backend `LoginRequest` takes an email, verified in Phase 3), Sign up (first name, last name, username with live availability if an endpoint exists, email, password with strength hint, terms link), Forgot password (request code, enter code, set new password; show the 60-second resend cooldown, 10-minute expiry, and five-attempt limit honestly). React Hook Form plus Zod, correct `autoComplete`/`textContentType`, `returnKeyType` chaining, keyboard-safe layouts, inline field errors from the API.
5. **Navigation shell.** Expo Router groups `(auth)` and `(app)` with protected-route guarding. Bottom tabs: Feed, Chats, Watch, Shop, Profile (Feed is the default tab to match the web decision). Header actions on tabs: search and notifications bell with unread count (wired fully in Phase 6). Root `ErrorBoundary`, `+not-found`, offline banner, and deep-link scheme handling for `gather://` and the web path shapes `/feed`, `/u/<username>`, `/shop`.
6. Optional biometric app lock (`expo-local-authentication`) behind a Settings toggle; off by default. Skip it if it threatens schedule; record the decision.
7. Remove the Phase 1 connectivity screen.
8. Tests: HTTP client (success, 401, 422 field errors, 429, timeout, offline), session store, route guard, auth form validation.

**Backend changes (additive, design note first).** Phase 1 found a 30-minute access token (`access_token_minutes`) and no refresh endpoint, so a mobile session would end every 30 minutes. Add `POST /api/auth/refresh` (a valid, unexpired token returns a fresh token with the same `ver`; revoked or expired tokens get 401), with tests, and make the app renew silently before expiry and on foreground. Do not lengthen the web token lifetime without approval.

**Acceptance criteria**
- `POST /api/auth/refresh` works, is revoked by password reset and "sign out of other devices", and ends sessions after `session_max_days`.
- Sign up, sign in, and sign out work end to end against the local backend on the emulator. Killing and relaunching the app restores the session.
- Calling "sign out of all other devices" from the web causes the mobile app to return to sign-in on its next request.
- The forgot-password flow works using the code delivered to Mailpit.
- No token in logs; tests, type check, and lint pass.

**Manual QA.** Wrong password, duplicate username, duplicate email, expired and wrong OTP, rapid resend, backend stopped mid-request.

---

### PHASE 4: Chat Core and Realtime

**Goal.** Fast, reliable one-to-one and group text messaging with live updates.

**Work items**
1. **Inbox.** Tabs: All, Groups, Direct, Archived. Search, unread badges, last-message preview and time, mute and pin indicators, swipe actions (archive, mute), long-press menu, pull-to-refresh, skeleton and empty states. Cache and persist the list.
2. **New chat entry points.** Create group (name, description if supported, join-policy option cards for open versus approval), join by 8-character invite code (uppercase normalization, clipboard suggestion), start a direct message (user search; uses the idempotent direct-chat endpoint).
3. **Conversation screen.** Header (avatar, title, member count or presence), grouped bubbles with day separators, own versus others styling, reply previews, deleted and system messages, status icons for Sending, Sent, Delivered, Seen (vector), long-press action menu (reply, copy, react with emoji bar, delete per backend rules), scroll-to-bottom button with a new-message count, correct scroll preservation when older pages load.
4. **Composer.** Auto-growing multiline input, send button, emoji picker sheet (user content, so emoji are allowed), keyboard handling with `react-native-keyboard-controller`, draft persistence per conversation.
5. **Message pipeline.** Optimistic send with `client_msg_id` (UUID) and temporary negative ids; failure state with tap-to-retry; cursor pagination with `before_id`; a pure `messageMerge` module that merges by id and resolves pending messages. Parse the legacy product-share marker into a product card.
6. **Realtime.** `ReconnectingSocket` plus `useRealtime`: user-level socket for inbox and presence updates, group socket for the open conversation; handle every event from the Phase 1 contract (new message, ack and delivery, read, reactions, delete, and any others found); backoff with jitter; foreground reconnect; refetch and merge after reconnect; token in the query string exactly as the backend expects today. Mark conversations read through the backend endpoint only while the screen is focused and the app is active.
7. **Honesty.** Show no encryption claims. If the web shows an informational notice about message storage, mirror its wording.
8. Tests: `messageMerge` (including the regression "empty list cached, first message sent, poll returns stale empty list, message must remain"), optimistic send and rollback, socket backoff with fake timers, event-to-cache reducers.

**Backend changes (additive, design note first).** Stop sending the JWT in the WebSocket query string for mobile: accept the token as the first message (`{"type":"auth","token":...}`) on both sockets, with a short auth timeout and close code on failure. Keep the query-string path working for the web app, so nothing breaks. Add tests (valid, invalid, missing, expired, stale `ver`). Record the web migration as a follow-up for the human to approve.

**Acceptance criteria**
- Mobile authenticates sockets without the token in the URL.
- Two clients (emulator plus the web app in a browser, or two emulators) exchange messages live in both directions in both group and direct chats, with correct statuses.
- Background then foreground, and airplane mode on then off, both recover with no duplicated or lost messages.
- A 1,000-message conversation scrolls smoothly; record the measurement method and result.
- Anonymous-message ownership behaves as on the web.

**Manual QA.** Send while the backend is stopped, restart it, retry; open the same chat on web and mobile at once; long messages; rapid sending (rate limit response must show a friendly message).

---

### PHASE 5: Rich Media and Group Administration

**Goal.** Complete the chat feature set to WhatsApp-grade expectations and give admins full control.

**Work items**
1. **Attachments.** Image (library and camera), video, documents, and voice notes. Validate extension (backend allowlist: documents, audio, mp4 and mov, raster images; no HTML, SVG, JS, or XML) and size (25 MB attachments, 15 MB images) before uploading. Compress images sensibly. Show upload progress with cancel; on failure keep a retryable pending bubble. Never send local URIs as server fields.
2. **Voice notes.** `expo-audio` recording with hold-to-record, slide-to-cancel, lock, live duration, permission prompts with a pre-permission explanation, and playback with a progress scrubber.
3. **Viewers.** Image lightbox (pinch zoom, double tap, swipe to dismiss), video playback with `expo-video`, file open and share through download to cache plus the share sheet, save to gallery with permission handling. Attachments are served with attachment disposition, so download then share.
4. **Message features.** Forward to multiple chats (report `skipped_group_ids` honestly), pin and unpin with a pinned banner (admin in groups; both people in direct chats), reactions summary sheet, disappearing timer picker (0 to 7 days with the same permission rules), archive, mute, delete conversation or leave group, block and unblock in direct chats.
5. **Group info screen.** Avatar change (admin, upload) and rename, invite code with copy and native share, join policy, members list with role badges (owner, admin, member), approve or decline pending requests, remove member (confirm sheet naming the member; owner cannot be removed; only the owner removes admins; direct-chat members cannot be removed), leave group. Respect every rule with disabled or hidden controls and surface backend errors clearly.
6. **Outbox.** A persistent MMKV outbox for text messages sent while offline: ordered flush on reconnect using `client_msg_id` for idempotency (verify backend behavior and dedupe if needed), a visible "Waiting for network" state, and manual cancel. Media is not queued offline in v1; show a clear message instead.
7. Tests: upload validation, outbox ordering and idempotency, permission matrix for admin actions, forward results.

**Backend changes.** None expected. If an audit finds a missing field the app needs, ask before changing anything.

**Acceptance criteria**
- Each attachment type sends, displays, and opens on the emulator; oversized or disallowed files are rejected before upload with friendly copy.
- All admin rules match the backend (verified by attempting each forbidden action and seeing the correct error).
- Offline text messages flush in order exactly once.

**Manual QA.** Deny microphone and photo permissions then grant them from Settings; kill the app mid-upload; send a 30 MB file.

---

### PHASE 6: Social Graph, Profile, Search, Notification Center, and Push

**Goal.** Complete the social layer and deliver real push notifications.

**Work items**
1. **Friends.** Friends list, incoming and outgoing requests, add, accept, decline, cancel, unfriend, block and unblock. Use public user models only (no email anywhere). "People you may know" shows only real friends-of-friends results, with an honest empty state.
2. **Search.** Global search screen with a 300 ms debounce. Query a per-user cached friend list first (MMKV, zero latency) then the server; merge results. Show friendship status (friends, pending sent, pending received, none, self) with inline actions (Add, Message, View profile). Handle `@username` and full-name queries the way the backend supports them.
3. **Profile.** Own and other users (`u/<username>`): avatar and cover, edit profile (first name, last name, username, bio and other fields found in the audit), avatar presets and upload (the avatar field accepts only `preset:<name>` or empty through profile update; uploads use the dedicated endpoint), posts and friends tabs, Message button that opens the direct chat.
4. **Settings.** Appearance (Light, Dark, System), notification preferences, Security (the current-device session entry and a working "Sign out of all other devices" that stores the fresh token; 2FA shown as "Not available yet" and disabled), Blocked users, About and legal links, and a placeholder entry for account deletion finalized in Phase 10.
5. **Notification center.** List with unread state, mark read and read-all, group join requests with Accept and Decline actions (decisions persist and sync across admins), friend requests, new-message notices; live updates through the user socket; unread count on the header bell.
6. **Push notifications, mobile side.** `expo-notifications` setup; Android channels (messages, social, shop, default); a pre-permission explainer screen shown in context (not at first launch); acquire the Expo push token with the EAS `projectId`; register with the backend after sign-in and refresh on token change; show or suppress in foreground; tap handling that routes to the right screen from cold start and warm start; badge sync; unregister on sign-out. Write `docs/PUSH_SETUP.md` covering Firebase (FCM v1) and APNs credentials through EAS. Never commit credential files.
7. **Push notifications, backend side (additive; post the design note first).**
   - Table `push_tokens` (user id with cascade, unique token, platform, device name, app version, created, last seen, disabled timestamp) plus an Alembic migration after the current head.
   - Endpoints to register and unregister a token for the authenticated user.
   - `services/push.py` using the Expo Push API in batches (at most 100), handling receipts and disabling `DeviceNotRegistered` tokens, running off the request path.
   - Triggers: new message (only members not currently connected, not muted, not the sender, respecting blocks and disappearing timers; **never reveal an anonymous sender's identity**), group join request (to admins), friend request, plus a notification-preview on/off setting if the audit shows one exists or is simple to add.
   - Tests with a mocked HTTP client for payload shape, batching, anonymous-sender safety, mute, blocks, and token disabling. The existing suite must still pass.

8. **Account deletion (required by Apple and Google; additive backend, design note first).** `DELETE /api/auth/me` (or the closest existing convention) with password re-entry. Define the policy: remove or anonymize profile, delete push tokens, revoke tokens, keep other users' conversations intact with the author shown as "Deleted user", handle group ownership transfer or group deletion, and cascade or anonymize posts, comments and shop data. Tests for each rule. Mobile flow in Settings with typed confirmation. Prefer a reversible grace period only if the human approves.

**Acceptance criteria**
- Account deletion works end to end and a deleted user cannot sign in.
- Friend flows and search work against two accounts; blocked users cannot message.
- A physical device (push does not work on iOS simulators, and Expo Go does not support Android push in current SDKs) receives a real push when another account sends a message while the app is backgrounded, and tapping it opens the right conversation. If no physical device or credentials are available, state this as "not verified" and provide the exact manual test.
- Sign-out unregisters the token; muted chats and anonymous messages produce no identity leaks.
- Backend tests pass; migration applies to an empty `*_test` database and to the existing local database.

---

### PHASE 7: News Feed and Communities

**Goal.** A fast, polished social feed with the full posting, reaction, and moderation experience that the backend really supports.

**Work items**
1. **Feed.** FlashList with cursor pagination, filter bar (Recent, Top, Media, only the sorts the backend supports), skeleton and empty states, pull-to-refresh, optimistic interactions. Respect the visibility rule (never display posts the backend would hide).
2. **Post card.** Author avatar and profile link, space chip, timestamp, audience icon (public, friends, only me), text, media grid, inline video (autoplay muted when at least 60% visible, pause when off-screen, one player at a time), poll display and voting if backend-backed, reaction summary, comment count, share (native share sheet with a permalink), save, and an overflow menu: edit and delete (own), hide, snooze author or space for 30 days, report (reason sheet), copy link.
3. **Reactions.** Like on tap; long-press opens the seven-reaction picker using `ReactionBadge` vectors (no emoji), with a live reaction stack and optimistic toggling with rollback.
4. **Post detail and comments.** Nested replies, author badge, delete own, sticky comment composer, optimistic add.
5. **Composer.** Full-screen modal: audience selector, space selector (only spaces where posting is allowed; for admin-only communities show the locked state with an actionable alternative like the web), title with counter, autosizing body, image and video attach with preview, remove and upload progress, feelings and activity as text-only, any backend-backed extras (poll, colored background, anonymous toggle) found in the audit, draft autosave in MMKV, edit existing post. Always send `source: "feed"`.
6. **Communities (spaces).** Create page or community: type option cards (public page versus private community), join-policy option cards, slug input group with the real domain prefix, slug validation matching the backend (lowercase letters, numbers, underscores, 2 to 32), name and description counters, live preview card, sticky action footer. Space screen (banner, stats, join, leave, request, admin pending approvals), discover list, space settings, delete with typed confirmation. Saved posts screen.
7. **Moderation and compliance.** Report, hide, and block must be reachable from every post and profile (required for store review of user-generated content).
8. Tests: reaction optimistic logic, visibility-related rendering, composer validation, slug rules, feed pagination merge.

**Backend changes.** None expected.

**Acceptance criteria**
- Posts created on mobile appear on web and the reverse, with correct audience handling (verify with a friend and a non-friend account).
- Feed scrolls smoothly with mixed media; only one video plays at a time; memory does not grow unbounded over 200 scrolled items (record how you checked).
- Watch uploads show in the feed; feed posts never appear in Watch.

---

### PHASE 8: Watch (Video)

**Goal.** A YouTube-grade viewing and creator experience limited to what is real.

**Work items**
1. **Audit first.** For each Watch capability on the web, confirm whether it is backed by the backend (`routers/watch.py`, feed `source="watch"`, tables `watch_subscriptions`, `watch_history`, `watch_later`, `watch_playlists`, `watch_playlist_items`). Anything simulated (adaptive bitrate, quality ladder, captions, ads, Content ID, offline downloads, simulated analytics) is not built. If videos are a single progressive file, do not show a quality switcher.
2. **Watch home.** Video feed (`source=watch`), search, category chips only if real, skeletons.
3. **Player screen.** `expo-video` with inline playback, fullscreen, picture-in-picture (via the config plugin), playback speed, like and dislike, subscribe with bell level, share, Watch Later, add to playlist sheet (checkboxes and inline create), threaded comments, a view counted once per session, resume position saved to history (throttled and on pause or background), related videos.
4. **Library.** History (with clear), Watch Later, Playlists (create, delete, reorder, remove items, play all).
5. **Channels.** Create channel (live handle availability through `GET /api/watch/channels/check-handle`; 1:1 avatar and wide cover pickers with cropping and previews), channel page (home, videos, playlists, about), subscribe, owner and admin edit, delete channel with a Danger Zone card (impact summary and typed `@handle` confirmation). Keep the rule that the `@handle` is visible only to the creator and admins.
6. **Studio (owner).** Upload video (picker, size validation against server limits, title, description, visibility, progress, timeout of at least two minutes, clear failure recovery; the backend currently reads the whole file in memory and transcodes in the request, so document this limit and keep recommended sizes conservative), content list with edit and delete, analytics from real aggregated data rendered with simple `react-native-svg` charts, channel customization.
7. **Shorts.** Build only if the audit shows a real backend notion; otherwise record the deferral.
8. Anything unsupported (Live, memberships, Premium, Super Thanks) is omitted or shown disabled with "Coming soon".
9. Tests: history throttling, playlist reorder logic, handle availability debounce, ownership gating.

**Backend changes.** None expected.

**Acceptance criteria**
- Upload from the phone, watch it on web and mobile, like, comment, subscribe, add to playlist, and resume at the saved position.
- Only one video player is alive at a time; navigating away releases it.
- No simulated UI is reachable.

---

### PHASE 9: Shop (Customer and Merchant)

**Goal.** Complete the commerce flows the backend truly supports, with correct ownership isolation.

**Work items**
1. **Customer.** Product browse (search, category, sort, pagination), product detail (gallery, price, original price, badge, stock, description, ratings only if real), public storefront (`GET /api/shop/public/{id_or_slug}`), cart (persisted per user in MMKV as `cart:{userId}`, quantity 1 to 100, estimated shipping labeled as an estimate), checkout (name, phone, address, city; payment methods exactly as the backend supports; no promo field), place order with `{product_id, quantity}` only, confirmation with the server-returned total and order code, My Orders, order detail, tracking timeline built only from real checkpoints (courier shows "Not assigned yet" when empty), read-only status stepper.
2. **Merchant** (only when `GET /api/shop/me` returns a shop owned by the current user; non-owners never see merchant UI). Open a shop (logo and cover upload through `POST /api/shop/upload`), dashboard KPIs from `/merchant/analytics` (tap a KPI for the filtered list), orders (search, status filter pills, customer shipping details, merchant subtotal, status change among Processing, On the Way, Delivered with optimistic update and rollback), inventory (add, edit, stock toggle, delete with confirm; product images only through the upload endpoint), shop settings and policies.
3. **Freshness without polling hacks.** Focus-aware refetch (interval only while the screen is focused and the app active) plus push-driven invalidation (extend the Phase 6 push service with "new order" to the merchant and "status changed" to the buyer; tests required).
4. **Product share into chat.** Share a product to a conversation using the existing marker format so web and mobile render it identically.
5. **Money.** One formatting helper and one currency constant matching the backend's `$` convention.
6. Anything unsupported (staff, marketing, loyalty, developer tools, app store, courier integrations, invoices, payouts, online payment) is omitted or shown as "Coming soon". No invented ratings, balances, or tracking.
7. Tests: cart math, checkout payload contains no prices, ownership gating, order status optimistic rollback, tracking rendering with empty events.

**Backend changes.** Only the push triggers above.

**Acceptance criteria**
- Account B buys account A's product; A sees the order on mobile, updates its status, and B sees the change. Non-owners never see merchant controls.
- Totals shown after checkout come from the server and match the stored order.

---

### PHASE 10: Hardening, QA, Compliance, and Release

**Goal.** Make the app trustworthy, measurable, and ready for the stores.

**Work items**
1. **Automated tests.** Raise coverage on `lib`, `api`, stores, and critical features (target at least 80% on those modules). Add contract tests that compare the app's API types against a fresh `openapi.json` (for example with `openapi-typescript`). Write Maestro flows in `e2e/`: sign up, create group, send message; start a direct chat; create a feed post; place an order. Document what each flow covers.
2. **Performance.** Verify Hermes and release-mode behavior, measure cold start and time-to-interactive on a mid-range Android device or emulator profile, profile list screens, find and fix re-render hot spots, check for leaks (sockets, timers, video players, listeners), analyze the bundle (for example with Expo Atlas), lazy-load heavy screens, enable Android shrinking and minification for release through `expo-build-properties`. Record before and after numbers.
3. **Accessibility pass.** Screen-reader walkthrough (TalkBack and VoiceOver where available) of the core flows; fix labels, order, and focus; verify layouts at maximum font scale; verify contrast and reduced motion.
4. **Security review.** Confirm tokens only in SecureStore, no PII in logs, production HTTPS and WSS only, cleartext disabled in production, deep-link input validation, `allowBackup` off, no secrets in the bundle, dependency audit (`npm audit`), lockfile committed. Confirm mobile uses first-message WebSocket auth (Phase 4) and document that the web app still uses the query-string token until it is migrated with approval.
5. **Store compliance (`docs/STORE_COMPLIANCE.md`).** User-generated-content requirements (report, block, content filtering policy, contact method, Terms), in-app **account deletion** (implemented in Phase 6; re-verify it here), privacy policy and Terms URLs, Google Play Data safety and Apple App Privacy mapping (data collected: name, email, username, user content, messages, photos and videos, push token, device info; no tracking), permission strings reviewed for honesty, age rating guidance, honest store copy (never claim encryption, calls, or payments that do not exist), and a note that the app offers native capabilities beyond a web wrapper.
6. **Release engineering.** Final `eas.json` profiles, app icon, adaptive icon, and splash created to the vector iconography standard (flag any placeholder), `runtimeVersion` and OTA channel policy (OTA only for JavaScript changes), remote version auto-increment, EAS-managed keystore with a documented backup step, Android AAB build for internal testing, iOS build and TestFlight path when an Apple account exists, `eas submit` instructions. Add `.github/workflows/mobile-ci.yml` (install, lint, type check, tests, `expo-doctor`, `expo export` for both platforms) with EAS builds triggered only on tags; secrets only through GitHub secrets (document `EXPO_TOKEN`).
7. **Backend production readiness for mobile (checklist, change only with approval).** HTTPS domain and `wss`; `ENVIRONMENT=production` with a strong `JWT_SECRET_KEY`; persistent upload storage (container hosts often have ephemeral disks, so use S3-compatible storage or a volume and confirm upload headers); Alembic at head; push credentials configured; single-worker WebSocket limitation documented; app-link association files (`/.well-known/assetlinks.json` and `apple-app-site-association`) to be served from the web domain, with `app.config.ts` intent filters and associated domains prepared (changes in `frontend/public/` only after approval).
8. **Documentation.** `mobile/README.md`, `docs/ARCHITECTURE.md` (with Mermaid diagrams for navigation, data flow, and realtime), `docs/RELEASE_RUNBOOK.md`, final `PORTING_MAP.md` statuses, and updated `CODEX.md` Status and Known gaps.
9. **Final regression table.** Every feature against Android and iOS with the status Verified on device, Verified by tests only, or Not verified, and the reason.

**Acceptance criteria**
- CI is green locally (`lint`, `tsc`, `jest`, `expo-doctor`, `expo export`); Maestro flows pass on the emulator.
- A signed Android release build installs and runs against the configured API.
- All compliance documents exist and match actual behavior; no feature claim exceeds reality.
- A Release Candidate report lists open risks and the human-only steps still required (developer accounts, store listings, credentials).

---

## 13. GLOBAL DEFINITION OF DONE (every phase)

- [ ] Work matches the phase scope; no unrelated edits.
- [ ] `npx tsc --noEmit`, `npx expo lint`, and the test suite pass with zero errors.
- [ ] Backend tests pass if the backend was touched (`python -m pytest` inside the backend container).
- [ ] Every new screen has loading, empty, error, and offline states in light and dark.
- [ ] No emoji in UI chrome, no hard-coded colors, no stray logs, no dead code.
- [ ] Accessibility roles and labels present; touch targets meet minimums.
- [ ] Docs in `mobile/docs/` updated; `CODEX.md` entry appended; Status and Known gaps updated.
- [ ] Phase report delivered in the format of section 11.3 with a manual QA script.
- [ ] No secrets committed; no Git operation performed without approval.

# END MASTER PROMPT

---

## Appendix A: Prompts to paste into the agent

**Kickoff (Phase 1)**
```text
You are the Gather Mobile engineering agent. Read, completely and in this order: (1) CODEX.md, (2) README.md, (3) MOBILE_MASTER_PROMPT.md. Everything between BEGIN MASTER PROMPT and END MASTER PROMPT is your binding specification. Run the pre-phase checklist in section 11.2, then execute PHASE 1 only. Do not start Phase 2 until I reply "Proceed to Phase 2". Follow every rule in section 2: English only, no commits, pushes, or branch changes without my explicit approval, no secrets in files, truthful verification, and an appended CODEX.md entry before you finish.
```

**Next phase**
```text
Proceed to Phase N. Run the pre-phase checklist (section 11.2), post your plan, then execute Phase N only and finish with the report format from section 11.3.
```

**Recovery after a context reset**
```text
Context reset. Re-read the last five entries of CODEX.md, MOBILE_MASTER_PROMPT.md sections 2 and 11 plus Phase N, and mobile/docs/PORTING_MAP.md. Inspect git status and the mobile/ tree. Tell me which Phase N work items are already done and verified, then continue from the first unfinished item.
```

**Fix a problem inside a phase**
```text
Phase N has this problem: <describe, attach screenshot or log>. Diagnose the root cause from the code first, fix it without widening scope, add a regression test, re-run the phase checks, and append a CODEX.md entry.
```

## Appendix B: Command cheat sheet

```bash
# Backend (from repo root)
docker compose -f compose.local.yaml up -d      # confirm the right file in README.md
curl http://localhost:8000/health
curl http://localhost:8000/openapi.json -o openapi.json

# Mobile (inside mobile/)
npx expo start --dev-client                      # start Metro for a dev build
npx expo start -c                                # clear Metro cache
npx expo run:android                             # local Android dev build (needs Android SDK and JDK 17)
eas build --profile development --platform android
eas build --profile preview --platform android
eas build --profile production --platform all
npx expo-doctor && npx tsc --noEmit && npx expo lint
npx expo export --platform android && npx expo export --platform ios
npx expo install --check                         # align package versions with the SDK

# Android helpers
adb devices
adb reverse tcp:8000 tcp:8000
adb logcat *:E
```

## Appendix C: Common problems

| Symptom | Likely cause and fix |
|---|---|
| App cannot reach the backend on the emulator | Used `localhost`; use `10.0.2.2` or `adb reverse tcp:8000 tcp:8000` |
| Works on emulator, fails on a phone over Wi-Fi | Firewall blocks port 8000, wrong LAN IP, or backend not bound to `0.0.0.0` |
| Android request blocked with a cleartext error | Cleartext only enabled for non-production variants; check `APP_VARIANT` |
| `ANDROID_HOME` or `adb` not found | Environment variables not set or terminal not restarted (section 6.2) |
| Gradle or JDK errors | Wrong Java version; use JDK 17 and set `JAVA_HOME` |
| Build fails with very long paths on Windows | Enable long paths (section 6.2) and shorten the repository path |
| Reanimated or Worklets error after install | Version mismatch; run `npx expo install --check` and restart Metro with `-c` |
| Push token never arrives | Simulator or Expo Go used; use a physical device with a development build and valid credentials |
| Duplicate React or native module errors | Remove `node_modules` and the lockfile in `mobile/`, reinstall with `npx expo install`, run `npx expo-doctor` |
