# Gather Mobile

React Native (Expo SDK 58) app for the Gather backend. See `../MOBILE_MASTER_PROMPT.md` for the plan and `docs/` for the contract, porting map and stack.

## Setup

1. Install the toolchain in `docs/ENVIRONMENT.md`, then run `npm run check-env`.
2. `npm install`, then copy `.env.example` to `.env` and set `EXPO_PUBLIC_API_URL`.
3. Start the backend from the repo root (see the root `README.md`) and check `curl http://localhost:8000/health`.
4. Build and run a development client: `npx expo run:android` (or `eas build --profile development --platform android`), then `npx expo start --dev-client`.

## Reaching the backend

| Target | `EXPO_PUBLIC_API_URL` |
|---|---|
| Android emulator | `http://10.0.2.2:8000` |
| USB device | `http://localhost:8000` after `adb reverse tcp:8000 tcp:8000` |
| Wi-Fi device | `http://<LAN-IP>:8000` (allow the port in the firewall) |

Cleartext HTTP is enabled only for `development` and `preview` variants (`APP_VARIANT`). Production is HTTPS only.

## Checks

`npm run verify` runs the type check, lint, tests with the coverage gate and `expo-doctor`. Also run `npx expo export --platform android` (CI exports both platforms).

- `npm run test:coverage`: Jest with a gate on `lib`, `api`, `auth`, `config`, `realtime` and the small stores.
- `contract/openapi.json` is a snapshot of the backend schema; `src/__tests__/openapi-contract.test.ts` checks that every request the app builds exists in it. Refresh it from the repo root with `backend/.venv/Scripts/python.exe mobile/scripts/export-openapi.py` (macOS and Linux: `backend/.venv/bin/python`).
- `e2e/`: Maestro flows (see `e2e/README.md`; not yet run).

## Documentation

| File | Contents |
|---|---|
| `docs/ARCHITECTURE.md` | Layers, navigation, data flow, realtime and push diagrams |
| `docs/RELEASE_RUNBOOK.md` | EAS profiles, signing, store submission, CI, backend production checklist |
| `docs/STORE_COMPLIANCE.md` | UGC, account deletion, data safety mapping, permissions, store copy |
| `docs/SECURITY_REVIEW.md`, `docs/PERFORMANCE.md`, `docs/ACCESSIBILITY.md` | Phase 10 audits |
| `docs/REGRESSION.md`, `docs/RELEASE_CANDIDATE.md` | Feature status table and open risks |
| `docs/PORTING_MAP.md`, `docs/WATCH.md`, `docs/SHOP.md`, `docs/PUSH_SETUP.md`, `docs/API_CONTRACT.md` | Feature scope and setup |

## Before any store build

Replace the placeholder identifier `com.example.gather` in `app.config.ts`, set the legal links in `.env.example`'s last block, and follow `docs/RELEASE_RUNBOOK.md`.
