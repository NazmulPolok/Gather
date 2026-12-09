# Environment (Phase 1, 2026-12-09)

| Tool | Version / state |
|---|---|
| Node.js | v26.13.0 (Expo SDK 58 accepted it in `expo-doctor`; consider Active LTS for CI parity) |
| npm | 11.20.0 |
| Git | 2.56.0.windows.4 |
| Docker | 29.9.2 installed; the daemon was NOT running, so the backend was not started |
| JDK 17 | **Missing** |
| Android SDK, `adb`, emulator, `ANDROID_HOME` | **Missing** |
| EAS CLI | **Missing** (`npm install -g eas-cli`, then `eas login`) |
| Expo SDK | 58 (`expo ~58.1.x`, React Native 0.88, React 19.3) |

Human steps to finish the Android toolchain (PowerShell):

```powershell
winget install EclipseAdoptium.Temurin.17.JDK
winget install Google.AndroidStudio
npm install -g eas-cli
```

Then open Android Studio, install an SDK Platform, Platform-Tools, Emulator, create a Pixel AVD, set `ANDROID_HOME` and `PATH` (see `MOBILE_MASTER_PROMPT.md` section 6.2), and run `npm run check-env`.

Deviation: routes live in `src/app/` (the current Expo template layout) instead of a root `app/` folder.
