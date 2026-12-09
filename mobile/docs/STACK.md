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

## Phase 2 additions

| Package | Purpose |
|---|---|
| expo-image | Disk-cached images (Avatar, Lightbox) |
| expo-haptics | Light haptics on primary actions |
| expo-font, @expo-google-fonts/manrope | Manrope headings; splash held until loaded |
| lucide-react-native | Outline vector icons (1.75 stroke) |
| jest, jest-expo, @types/jest, @testing-library/react-native, test-renderer | Unit and component tests (dev) |

Deliberately not added yet (no component needs them): `@gorhom/bottom-sheet` (own `Sheet` on `Modal` plus Reanimated, fewer native-version risks), `expo-blur`, `expo-linear-gradient`, `@shopify/flash-list` (Phase 4).

Test setup notes: TypeScript 6 does not auto-include `@types/*`, so `tsconfig.json` sets `"types": ["jest"]`. Jest uses the Reanimated resolver, an in-memory MMKV stand-in, and the CommonJS build of lucide.

## Phase 3 additions

| Package | Purpose |
|---|---|
| @tanstack/react-query-persist-client, @tanstack/query-sync-storage-persister | Persist opted-in queries (`meta.persist`) to MMKV, with an app-version cache buster |

Architecture notes: routes stay thin; the HTTP client (`src/api/http.ts`) is created per `baseUrl`/`getToken` so tests inject `fetch`; session state is Zustand, server state is TanStack Query; all sign-out paths (button, 401, revoked token, failed validation) converge on one store transition that clears the query cache and MMKV (theme preference excluded).
