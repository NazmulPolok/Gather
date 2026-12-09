# Design Tokens

Source of truth: `src/theme/tokens.ts`. Ported from the web app (`frontend/src/styles/base-chat.css`, `:root` and `:root[data-theme="dark"]`). No color, spacing, radius or font size may be hard-coded elsewhere (checked by grep; see the Phase 2 entry in `CODEX.md`).

## Deliberate differences from the web values

| Token | Web | Mobile | Reason |
|---|---|---|---|
| `muted` (light) | `#64748b` | `#5f6f86` | `#64748b` on the neutral tint (`#f1f5f9`) is 4.34:1, below WCAG AA (4.5:1). Caught by `contrast.test.ts`. |
| `primaryStrong` (dark) | `--green #3b82f6` | `#2563eb` | White text on `#3b82f6` is 3.7:1. Buttons use `primaryStrong`; `primary` (`#3b82f6`) is for icons and accents only. |
| `dangerText` / `dangerStrong` | `#ef4444` | `#b91c1c` / `#dc2626` | `#ef4444` is 3.8:1 with white and 3.5:1 on `#fef2f2`. `danger` stays for borders and icons. |
| dark `paper`, `canvas`, `line`, `activeText` | web uses several dark surfaces | `#111726`, `#080c14`, `#1e293b`, `#93c5fd` | Values from the master prompt (section 3); web `--paper` is `#161c2a`, which mobile uses for `surface`. |

## Scales

- Spacing (4-pt): 2, 4, 8, 12, 16, 20, 24, 32, 48.
- Radii: 8, 12, 16, 20, pill (999).
- Type: caption 12, footnote 13, body 15, bodyLarge 17, title 20, headline 24, display 32. Headings use Manrope (600, 700, 800); body uses the system font.
- Touch target: 48 dp minimum. Icons: 1.75 stroke, round caps and joins.
- Motion: 120, 200, 320 ms; skeleton loop 1200 ms. Entering animations are skipped under reduced motion.
- Elevation: iOS shadow and Android `elevation` presets (`card`, `raised`); cards drop the shadow in dark mode.

## Contrast (WCAG 2.x), measured by `src/__tests__/contrast.test.ts`

| Pair | Minimum | Light | Dark |
|---|---|---|---|
| `ink` on `paper` | 4.5:1 | 17.85 | 16.32 |
| `ink` on `canvas` | 4.5:1 | 17.06 | 17.86 |
| `muted` on `paper` | 4.5:1 | 5.12 | 6.97 |
| `muted` on `canvas` | 4.5:1 | 4.89 | 7.63 |
| `muted` on `neutralTint` | 4.5:1 | 4.67 | 6.20 |
| `onPrimary` on `primaryStrong` | 4.5:1 | 5.17 | 5.17 |
| `onPrimary` on `dangerStrong` | 4.5:1 | 4.83 | 4.83 |
| `activeText` on `tint` | 4.5:1 | 6.16 | 8.99 |
| `dangerText` on `dangerTint` | 4.5:1 | 5.91 | 9.07 |
| `dangerText` on `paper` | 4.5:1 | 6.47 | 9.42 |
| `successText` on `successTint` | 4.5:1 | 6.81 | 11.35 |
| `warningText` on `warningTint` | 4.5:1 | 6.84 | 11.10 |
| `primary` on `paper` | 3:1 | 5.17 | 4.86 |
| `primary` on `canvas` | 3:1 | 4.94 | 5.32 |
