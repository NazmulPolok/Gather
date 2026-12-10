# Final regression table (Phase 10, 2026-12-10)

Status vocabulary: **Verified on device** (seen working on hardware or an emulator), **Verified by tests only** (automated tests on logic, mappers, stores and request building, but the screen itself was not run), **Not verified**.

**Honest summary: no row is "Verified on device".** The app has never run on an emulator or phone in the recorded history: the native build was blocked by the Windows 260-character path limit (a fix was applied and needed a reboot), and the Docker backend was not running during this phase. iOS has never been built. Every row below is therefore capped at "Verified by tests only", and screens, gestures, keyboard behaviour, media playback, permissions and push are Not verified.

| Area | Feature | Android | iOS | What is covered, and why not more |
|---|---|---|---|---|
| Auth | Sign up, sign in, sign out, forgot-password OTP | Tests only | Not verified | Form rules, request bodies and session store tested. Phase 3 reported OTP against Mailpit by hand. |
| Auth | Token refresh, 401 sign-out, cache wipe | Tests only | Not verified | `session.test.ts`, `stores-session.test.ts`. |
| Chat | Groups, direct chats, invite join | Tests only | Not verified | Mappers and request building. No device run. |
| Chat | Send, optimistic merge, outbox, reactions, reply, pin, forward, delete | Tests only | Not verified | Merge and outbox logic tested; UI not run. |
| Chat | Realtime (group and user sockets) | Tests only | Not verified | `ReconnectingSocket`, event parsing, lifecycle tested with fakes; never connected to the live server from the app. |
| Chat | Images, video, documents, voice notes | Not verified | Not verified | Upload rules and request tested; picking, recording and playback need a device. |
| Chat | Disappearing timer, archive, mute, block | Tests only | Not verified | Request building only. |
| Chat | Edit own message (15 min), report message, comment and account | Tests only (backend tests for both; mobile rules and request building) | Not verified | Report endpoint also exercised live against the local backend with curl-style calls (success, duplicate, self-report refused). Sheets not seen on a device. |
| Social | Friends, requests, search, profiles, settings | Tests only | Not verified | |
| Social | Notification center | Tests only | Not verified | |
| Push | Registration, delivery, tap routing | Tests only (routing, mocked backend call) | Not verified | **No real push has ever been sent or received.** Needs a device, EAS project id and FCM credentials. |
| Account | Account deletion | Tests only (backend) | Not verified | Backend tests cover deletion; the mobile screen and live server were not exercised. |
| Feed | Feed, composer, likes, comments, save, hide, snooze, report | Tests only | Not verified | Includes the one-video-at-a-time choice; scrolling performance unmeasured. |
| Feed | Communities (create, join, approve, delete) | Tests only | Not verified | |
| Watch | Player, resume, history, Watch Later, playlists | Tests only | Not verified | Playback, PiP and fullscreen need a device. |
| Watch | Channels, subscribe, upload, studio analytics | Tests only | Not verified | Large upload and server transcode never exercised. |
| Shop | Browse, cart, checkout (COD), orders, tracking | Tests only | Not verified | |
| Shop | Merchant dashboard, orders, products, shop settings | Tests only | Not verified | Order push events covered by backend tests with a mocked sender. |
| Platform | Light and dark themes, theme contrast | Tests only (contrast) | Not verified | |
| Platform | Offline banner, query persistence | Not verified | Not verified | |
| Platform | Account-wide and per-feature accessibility | Not verified | Not verified | See `ACCESSIBILITY.md`. |
| Release | Signed release build, R8 shrinking | Not verified | Not verified | Never built. |
| Release | Production HTTPS enforcement | Tests only | Tests only | `checkApiUrl` unit-tested; the production config verified with `expo config`. |
| Release | Maestro flows | Not verified | n/a | Written, not run (`e2e/README.md`). |

## Automated checks recorded this phase

`npx tsc --noEmit` 0 errors; `npx expo lint` clean; `npx jest` 22 suites, 554 tests; coverage gate on `lib`, `api`, `auth`, `config`, `realtime` and small stores: 93.9% lines, 92.3% statements, 89.1% branches, 94.8% functions (thresholds 85/85/80/85); `npx expo-doctor` 20/20; `npx expo export` succeeds for Android and iOS; `npm audit --omit=dev --audit-level=high` exits 0.
