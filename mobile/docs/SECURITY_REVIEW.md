# Security review (Phase 10, 2026-12-10)

Scope: the mobile app in `mobile/` and how it talks to the backend. Method: reading the code, running the commands shown, and reading the generated Expo config. Nothing here was tested on a device.

| # | Check | Result | Evidence |
|---|---|---|---|
| 1 | Token stored only in the OS keystore | Pass | `src/auth/tokenStorage.ts` is the only writer (`expo-secure-store`). `grep` finds no `AsyncStorage`, and MMKV is never given the token. A unit test pins the key name. |
| 2 | No PII or tokens in logs | Pass | `grep -rn "console\." src` returns nothing outside tests. The only `__DEV__` branches are the dev gallery and a dev link on the profile tab. |
| 3 | HTTPS and WSS only in production | **Fixed** | Before: nothing stopped a production build from using `http://`. Now `src/config/apiUrl.ts` throws at startup when `APP_VARIANT=production` and the URL is not `https://`. WebSocket URLs derive from the API URL (`http` becomes `ws`, `https` becomes `wss`), so they follow. Covered by tests. |
| 4 | Cleartext traffic disabled in production | Pass | `expo config` with `APP_VARIANT=production` shows `usesCleartextTraffic: false`; development and preview keep it on for a local backend. |
| 5 | Deep-link and push-payload input validation | Pass, with one fix | `routeForPush` and `u/[username]` validate shape (username and order-code patterns, positive integer ids). Numeric ids in routes are passed to the API and the server rejects bad ones. **Fixed:** community slugs were interpolated into API paths without encoding (`../` could redirect a request to another endpoint with the user's own token). They are now `encodeURIComponent`-ed, with a test. |
| 6 | `allowBackup` off | Pass | `expo config` shows `android.allowBackup: false`. |
| 7 | No secrets in the bundle | Pass | The only `EXPO_PUBLIC_*` values are the API URL and the optional legal links, which are public by definition. `eas.json` holds no credentials. `.env` is git-ignored (`git check-ignore`). Signing keys (`*.jks`, `*.p8`, `*.p12`, `*.key`, `*.mobileprovision`) are git-ignored. |
| 8 | Dependency audit | Pass for high and critical | `npm audit --omit=dev --audit-level=high` exits 0. 24 moderate findings remain, all the same advisory (`minimatch` denial of service) reached through `expo` and `@expo/fingerprint` build tooling. They do not ship in the app, and the only suggested fix is a downgrade to Expo 52, so it was not applied. CI fails on high or above. |
| 9 | Lockfile committed | Pass | `git ls-files mobile/package-lock.json` lists it. CI uses `npm ci`. |
| 10 | WebSocket auth | Pass | `ReconnectingSocket` sends `{type: "auth", token}` as the first frame; the token is never in the URL (`src/realtime/ReconnectingSocket.ts`). The backend accepts both (`routers/realtime.py`, `core/ws_auth.py`). **The web app still passes `?token=` in the query string** (`frontend/src/api/client.ts:12`), which can end up in server and proxy logs. Migrating it needs approval and a coordinated deploy; it is not done. |
| 11 | Session handling | Pass | Token refresh is renewed ahead of expiry, a 401 signs the user out and clears every cache and MMKV key except the theme (`clearUserData`), and account deletion is verified by backend tests. |
| 12 | Uploads | Pass | Files are sent as multipart from a local URI; the URI never becomes a message field. Size and type rules are enforced client-side and again by the server. |

## Open items (need a human or approval)

- Migrate the web app to first-message WebSocket auth, then remove the query-string path from the backend.
- Reports are stored but nobody reviews them yet (see `STORE_COMPLIANCE.md`).
- Certificate pinning is not implemented; it is not required by the stores and adds operational risk.
- The backend WebSocket manager is in-process, so the API must run as a single worker.
