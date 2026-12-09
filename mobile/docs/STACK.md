# Stack (resolved in Phase 1; exact versions in `package.json`)

| Package | Purpose | Phase |
|---|---|---|
| expo, expo-router, react-native, react | Framework and file-based navigation | 1 |
| expo-dev-client | Custom dev build (needed for MMKV and push) | 1 |
| expo-build-properties | Android cleartext only outside production | 1 |
| expo-application, expo-device, expo-constants, expo-linking | App and device info, deep links | 1 |
| expo-secure-store | JWT storage | 1 |
| react-native-mmkv, react-native-nitro-modules | Fast cache and preferences (MMKV v4 needs Nitro) | 1 |
| @react-native-community/netinfo | Online state | 1 |
| react-native-svg, react-native-keyboard-controller | Icons, keyboard-safe composer | 1 |
| react-native-reanimated, react-native-worklets, gesture-handler, screens, safe-area-context | Animation and navigation base (from template) | 1 |
| @tanstack/react-query, zustand | Server and client state | 1 |
| zod, react-hook-form, @hookform/resolvers | Validation and forms | 1 |
| date-fns | Date formatting | 1 |
| prettier, eslint-config-prettier | Formatting | 1 |

Removed from the template as unused: web support, `@expo/ui`, `expo-glass-effect`, `expo-symbols`, `expo-web-browser`.
