# Release runbook (Phase 10, 2026-12-10)

Nothing below has been run end to end yet: there is no EAS login, no Expo project id and no signed build. Steps are written from the configuration in this repository; treat the first run as a rehearsal.

## 0. One-time setup (human)

1. Create an Expo account and run `npm install -g eas-cli`, then `eas login`.
2. In `mobile/`: `eas init`. Put the printed project id in `EAS_PROJECT_ID` (an environment variable or an `eas.json` env block); `app.config.ts` reads it. Push tokens need it (`PUSH_SETUP.md`).
3. **Replace the placeholder identifier** `com.example.gather` in `app.config.ts` (`BASE_ID`) with your real reverse-domain id. It is permanent once published.
4. Replace the placeholder icon, adaptive icon and splash in `assets/images/` (see "Placeholders" below).
5. Decide the production API (https) and web domain, and set: `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_PRIVACY_URL`, `EXPO_PUBLIC_TERMS_URL`, `EXPO_PUBLIC_SUPPORT_EMAIL` as EAS environment variables for the `production` profile (they are public by definition), and optionally `APP_LINK_HOST`.

## 1. Profiles (`eas.json`)

| Profile | Use | Output | Cleartext HTTP |
|---|---|---|---|
| `development` | Dev client for local work (`APP_VARIANT=development`, id suffix `.dev`) | APK | allowed |
| `preview` | Internal testers (`.preview`) | APK | allowed |
| `production` | Store (`APP_VARIANT=production`) | AAB (`app-bundle`) | **blocked, and https is enforced at startup** |

`appVersionSource` is `remote` and the production profile has `autoIncrement: true`, so EAS owns the build number; bump `version` in `app.config.ts` for user-visible releases.

## 2. Android internal test build

```bash
cd mobile
eas build --platform android --profile production      # first run: let EAS generate and store the keystore
eas submit --platform android --profile production      # needs a Play Console app and a service account (human)
```

`eas.json` submits to the `internal` track as a `draft`. The Play service-account JSON is a secret: never commit it; supply it through `eas credentials` or the `--key` flag from a secure location.

**Keystore backup (required).** After the first build run `eas credentials --platform android`, choose the production profile, and download the keystore and its passwords; store them in a password manager or an encrypted vault outside the repository (`*.jks` is git-ignored). Losing the upload key means asking Google Play support for a reset. Enrol the app in Play App Signing so the upload key is replaceable.

## 3. iOS

Needs a paid Apple Developer account, which does not exist yet, so iOS is prepared and not submitted. When it does: `eas build --platform ios --profile production`, then `eas submit --platform ios` to TestFlight. No Mac is required. `ios.bundleIdentifier` and `associatedDomains` are already configured.

## 4. Over-the-air updates

**Not enabled in v1.0.** `expo-updates` is not installed, so there is no `runtimeVersion` or update channel. Policy when it is added: install `expo-updates`, set `runtimeVersion: { policy: 'appVersion' }`, one channel per profile, and ship only JavaScript and asset changes by OTA; any change to a native module, `app.config.ts` plugin or SDK version needs a new store build. Adding `expo-updates` is itself a native change.

## 5. CI

`.github/workflows/mobile-ci.yml`:

- Every push or pull request touching `mobile/`: type check, lint, tests with the coverage gate, `expo-doctor`, `expo export` for Android and iOS, and `npm audit` (fails on high or above).
- An advisory job re-generates `mobile/contract/openapi.json` and flags a stale snapshot.
- Pushing a tag named `mobile-v*` queues an EAS Android production build (`--no-wait`). **Required secret:** `EXPO_TOKEN` (expo.dev, Account settings, Access tokens), stored as a GitHub repository secret. No other secrets are used.

Cut a release: `git tag mobile-v1.0.0 && git push origin mobile-v1.0.0` (only with approval to push).

## 6. Backend checklist for production (changes need approval)

| Item | State |
|---|---|
| HTTPS domain, WSS | Terminate TLS at the proxy; the app derives `wss://` from `https://`. Not set up. |
| `ENVIRONMENT=production`, strong `JWT_SECRET_KEY` | Enforced: the API refuses to start in production with a weak key (`app/core/config.py`). Set both. |
| Persistent upload storage | Local disk by default. On hosts with ephemeral disks use S3-compatible storage (`S3_BUCKET`, `S3_PUBLIC_BASE_URL`, and the credentials) or a volume. Mobile resolves relative `/uploads/...` and absolute CDN URLs. |
| Database migrations | `alembic upgrade head` runs on container start. Confirm `alembic heads` is a single head before deploying. |
| Push | Expo push is called directly from the backend; set up the EAS project and FCM credentials (`PUSH_SETUP.md`). Delivery uses an in-memory pool, so a restart can drop pushes. |
| Single worker | The WebSocket manager is in-process: run one API worker (the Dockerfile does). Scaling out needs a shared pub/sub first. |
| Rate limits and CORS | CORS does not apply to native apps; rate limits exist for messages, uploads, invite codes and friend requests. |
| App links | See below. Not done. |

### App links (prepared, not published)

`app.config.ts` already adds the Android intent filter (`autoVerify`) and iOS associated domain when `APP_LINK_HOST` is set. The web domain must serve, **after approval** to touch `frontend/public/`:

- `/.well-known/assetlinks.json` with the app's package name and the SHA-256 certificate fingerprint from Play App Signing (`eas credentials`):
  `[{"relation":["delegate_permission/common.handle_all_urls"],"target":{"namespace":"android_app","package_name":"<your.package>","sha256_cert_fingerprints":["<FINGERPRINT>"]}}]`
- `/.well-known/apple-app-site-association` (no extension, `application/json`) with `{"applinks":{"details":[{"appIDs":["<TEAMID>.<your.bundle.id>"],"components":[{"/":"/*"}]}]}}`.

The app has no screens for web paths such as `/#post-<id>` yet, so links would only open the app, not the post.

## 7. Placeholders to flag

- Bundle and package id `com.example.gather`.
- App icon, adaptive icon and splash in `assets/images/` were generated during scaffolding and have not been reviewed against the vector iconography standard; replace them with final artwork before submission.
- Privacy Policy, Terms and support email (see `STORE_COMPLIANCE.md`).

## 8. Before every release

Run `npm run verify` in `mobile/`, run the Maestro flows (`e2e/README.md`) against a **release** build (R8 shrinking is on), walk through `REGRESSION.md`, and update `PORTING_MAP.md` and `CODEX.md`.
