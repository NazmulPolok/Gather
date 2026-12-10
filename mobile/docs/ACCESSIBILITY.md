# Accessibility pass (Phase 10, 2026-12-10)

**Static review only.** No TalkBack or VoiceOver walkthrough was done because the app has not run on a device or emulator. The checklist below says what the code guarantees and what still needs a human with a screen reader.

## Verified from code and tests

- **Touch targets and roles.** A script over every `Pressable` and touchable in `src` found three without a role or label text: one was a real gap (the author name in `PostCard`, now `accessibilityRole="button"`), one already has visible text, and one is a test helper. All shared controls (`Button`, `IconButton`, `Chip`, `ListRow`, `OptionCard`, `SegmentedControl`) set roles; `IconButton` requires a `label`.
- **Inputs.** `TextField` sets `accessibilityLabel` from its visible label and shows errors as text, not colour alone.
- **Font scaling.** `Text` scales with the system font size, and chrome-only text is capped by `maxFontSizeMultiplier` (`src/components/ui/Text.tsx`) so tab bars and chips do not break.
- **Contrast.** `contrast.test.ts` asserts WCAG ratios for the theme token pairs in light and dark.
- **Reduced motion.** Skeleton shimmer and sheet and toast motion check `useReducedMotion`. Reanimated's `withTiming` defaults to respecting the system setting.

## Needs a person with a device

1. TalkBack on Android: sign in, create a group, send a message, open a post, add to cart. Check reading order, that every icon button is announced with its label, and that sheets trap focus.
2. Largest font scale and display size: check Chats, the message composer, checkout and the tab bar for clipped text.
3. Dark mode and "remove animations" system setting on each core screen.
4. VoiceOver on iOS (needs an EAS iOS build).

Record the results in `REGRESSION.md`.
