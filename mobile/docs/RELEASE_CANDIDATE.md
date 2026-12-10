# Release candidate report (Phase 10, 2026-12-10)

**Verdict: not a release candidate yet.** The code is complete for the planned scope and the automated checks are green, but nothing has run on a device, there is no signed build, and several store requirements are open. This report lists what stands between here and a first internal test build.

## What is ready

- All ten phases implemented; v1.0 scope (phases 1 to 7) plus Watch and Shop.
- CI definition (`.github/workflows/mobile-ci.yml`) mirroring the local checks; tag-triggered EAS build; `EXPO_TOKEN` is the only secret.
- Production guardrails: https enforced for production builds, cleartext off, backup off, R8 and resource shrinking on for release.
- Hermes bundle reduced from 9.4 MB to 6.6 MB (`PERFORMANCE.md`).
- API contract snapshot and a test that every request the app builds exists in it.
- Documentation: `ARCHITECTURE.md`, `RELEASE_RUNBOOK.md`, `STORE_COMPLIANCE.md`, `SECURITY_REVIEW.md`, `PERFORMANCE.md`, `ACCESSIBILITY.md`, `REGRESSION.md`, `e2e/README.md`.

## Open risks (ordered by impact)

1. **No device run, ever.** Any screen may have layout, gesture, keyboard or permission bugs that tests cannot see. First action: build the dev client from `mobile/` (long paths enabled; reboot if not done yet) and walk the QA scripts in `docs/WATCH.md`, `docs/SHOP.md` and `docs/PUSH_SETUP.md`.
2. **R8 shrinking is untested.** A release build could crash at startup. Run the Maestro flows against a release build.
3. **Reports are collected but nobody reviews them yet.** Messages, comments, accounts and posts can be reported, but there is no moderation tool or named owner, and nothing can be removed from the app. Apple expects a response commitment (usually 24 hours). Needs a person and a process.
4. **No Terms, Privacy Policy or support contact exist**, and sign-up already says the user agrees to them. Set the three `EXPO_PUBLIC_*` legal variables once the documents exist.
5. **Push has never worked end to end.** Needs the EAS project id, FCM credentials and a physical device.
6. **Web app still sends the WebSocket token in the URL** (mobile does not).
7. **Placeholders:** package id `com.example.gather`; icon, adaptive icon and splash not reviewed against the iconography standard.
8. Backend must run one worker; uploads need persistent or S3 storage in production; pushes can be lost on a restart (in-memory delivery, no receipt polling).
9. A Play web page or process for account deletion is required in the Data safety form.
10. `npm audit` shows 24 moderate findings in build tooling (not shipped).

## Human-only steps still required

Apple Developer Program account and Google Play Console account; real bundle id; Expo account, `eas init`, `EXPO_TOKEN` secret; FCM credentials; production API domain with TLS; web domain for app links plus the two association files (approval to edit `frontend/public/`); Terms, Privacy Policy and support inbox; store listing copy and screenshots; keystore backup (`RELEASE_RUNBOOK.md`).
