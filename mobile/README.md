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

`npx tsc --noEmit`, `npx expo lint`, `npx expo-doctor`, `npx expo export --platform android`.

## Before any store build

Replace the placeholder identifier `com.example.gather` in `app.config.ts`.
