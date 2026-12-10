# Performance notes (Phase 10, 2026-12-10)

What was measured, what was only inspected, and what was not possible.

## Measured (commands run in `mobile/`)

Production-mode Hermes bundle, `npx expo export --platform android` (size is the `.hbc` file Expo prints; same machine, same React Native 0.88.2, default flags):

| State | Hermes bundle |
|---|---|
| Before Phase 10 (`HEAD`) | 9.4 MB |
| After: `lucide-react-native` icons and `date-fns` functions imported by path | **6.6 MB (-30%)** |

The iOS bundle is also 6.6 MB. Module counts (from the source map of a `--source-maps` export): 4,874 before the lucide change, 2,751 after it, 2,487 after the `date-fns` change.

Cause: Metro does not tree-shake, so the lucide barrel pulled in all 2,196 icon modules even though the app uses 55, and the `date-fns` barrel pulled in about 300 modules for 5 functions. Fewer modules also means less parsing and registration at startup. The icons are the same components with the same glyph data (not compared visually on a device); the jest suite and lint pass. (With `--source-maps` the `.hbc` is smaller, 5.4 MB after, because debug info moves into the map; compare like with like.)

## Release configuration

`expo-build-properties` now sets `enableMinifyInReleaseBuilds` and `enableShrinkResourcesInReleaseBuilds` (R8 and resource shrinking, release builds only). Hermes is the default engine in Expo SDK 58, and the exported bundle is Hermes bytecode. **Not verified:** that a signed release build with R8 enabled starts and runs. R8 can break libraries that rely on reflection, so run the Maestro flows against a release build before shipping (`RELEASE_RUNBOOK.md`).

## Leak review (code reading, not profiling)

Every `addEventListener`, `addListener`, `setInterval` and socket in `src` has a matching cleanup: `WatchPlayer` removes its five listeners and AppState subscription, `VoiceRecorder` clears its interval, `useAppActive`, `useOnline`, `attachSocketLifecycle`, `wireQueryLifecycle` and `startSession` return unsubscribe functions, and `ReconnectingSocket.stop()` clears its heartbeat and timers (unit-tested). Video and audio players are created with the `expo-video` and `expo-audio` hooks, which release the native player on unmount. Only the first sufficiently visible feed post creates a playing video.

## Not done

- No cold-start or time-to-interactive measurement, no list profiling and no re-render profiling: there is no device or emulator run yet. Do these with the release build on a mid-range Android profile and record them here.
- No Expo Atlas treemap (it needs an extra dev dependency); the module-count analysis above came from the bundle source map.
- Route-level lazy loading was not enabled: Expo Router's async routes are experimental in this setup, and the bundle is now 6.6 MB.
