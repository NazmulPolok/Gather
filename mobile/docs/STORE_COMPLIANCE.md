# Store compliance (Phase 10, 2026-12-10)

Prepared from the code and backend as they are today. Nothing has been submitted. Where something is missing it is marked **GAP**; do not submit until each GAP is closed or knowingly accepted.

## 1. User-generated content (Google Play UGC policy, Apple guideline 1.2)

| Requirement | State | Where |
|---|---|---|
| Terms that forbid objectionable content | **GAP**: no Terms exist yet. Sign-up says "you agree to the Terms of Service and Privacy Policy", which is only honest once the documents exist. | `(auth)/sign-up.tsx` |
| Report objectionable content | **Yes, with one process gap.** Posts (six reasons), chat messages, comments and accounts can be reported in the app (`POST /api/reports` for messages, comments and accounts; the older post endpoint for posts). Reports are stored with reason, optional details and the reported account; duplicates are ignored and the endpoint is rate limited. **GAP:** there is no moderation dashboard or notification, so someone must read the `content_reports` and `post_interactions` tables (action `report`) and act on them. The reply text no longer promises a review team. | `features/report/*`, `routers/reports.py`, `routers/feed.py` |
| Block abusive users | Yes. Block and unblock from profiles, the post menu and Settings > Blocked users; the backend refuses to open a direct chat or send a direct message between blocked users (`routers/groups.py`, `routers/messages.py`) and applies the block in its visibility rules. | `settings/blocked.tsx`, `u/[username].tsx` |
| Hide or filter content | Hide and snooze on posts. There is **no automated content filter**, no moderation queue and no way to remove reported content from the app; an operator would do it in the database. State this plainly in the policy; do not claim moderation that does not exist. | `routers/feed.py` |
| Contact method | **GAP until configured.** Set `EXPO_PUBLIC_SUPPORT_EMAIL`; Settings > About then shows "Contact support". | `config/legal.ts` |
| Reports are acted on within a stated time | **GAP:** needs a named owner and process (human step). | |

Decision needed from the owner: who reviews reports, and within what time (see the last row of the table above). Apple review expects a stated response time for objectionable content, and 24 hours is the usual commitment.

## 2. Account deletion

In-app, no web detour: Settings > Delete account asks for the password and calls `DELETE /api/auth/me`. Implemented in Phase 6 and covered by backend tests (`backend/tests/`, account deletion cases). **Not re-verified on a device or through the live server in this phase** (Docker was not running). Google Play also requires a web URL for deletion in the Data safety form; **GAP:** provide a page or documented email process.

## 3. Privacy policy and Terms URLs

Set `EXPO_PUBLIC_PRIVACY_URL` and `EXPO_PUBLIC_TERMS_URL` (https only) at build time. Without them Settings shows a disabled "Links are added before release" row. Both URLs are also required in the store listings.

## 4. Data safety (Google Play) and App Privacy (Apple) mapping

Data the app collects or transmits, taken from the code: no analytics, advertising or crash-reporting SDK is installed, and nothing is used for tracking.

| Data | Why | Linked to user | Shared with third parties |
|---|---|---|---|
| Name, username, email | Account | Yes | No |
| Password | Sign-in (sent over HTTPS, stored hashed with Argon2 by the backend) | Yes | No |
| Messages, posts, comments | App function | Yes | No |
| Photos, videos, audio, files the user picks or records | Sending and posting | Yes | No |
| Profile picture | Account | Yes | No |
| Orders: name, phone, address | Shop checkout (cash on delivery) | Yes | Visible to the merchant selling the item |
| Push token, platform, app version, device name | Notifications | Yes | **Delivered through Expo's push service** (exp.host) and then Google FCM or Apple APNs, so tokens and notification text pass through those services. Disclose this. |
| Device info | The push token record above only | Yes | As above |

Data is encrypted in transit when the production API uses HTTPS (enforced for production builds). It is **not** end-to-end encrypted. Users can delete their account and data in the app.

## 5. Permissions (honesty check)

Declared by the Expo plugins (read from the generated manifest of a development build; re-check on the release build):

| Permission | Used for | Purpose string |
|---|---|---|
| Camera (through the image picker) | Taking a photo to send | "Gather needs the camera so you can take photos to send." |
| `RECORD_AUDIO` | Voice notes only while recording | "Gather uses the microphone only while you record a voice note." |
| `READ_MEDIA_*`, `READ_EXTERNAL_STORAGE`, `WRITE_EXTERNAL_STORAGE` | Choosing media; saving to the gallery on request (`expo-media-library`) | Photos and gallery strings in `app.config.ts` |
| `POST_NOTIFICATIONS` (Android 13+) | Push | Requested when the user turns notifications on |
| `INTERNET`, `VIBRATE`, `FOREGROUND_SERVICE_MEDIA_PLAYBACK`, `MODIFY_AUDIO_SETTINGS` | Networking, haptics, video and audio playback | None needed |

`SYSTEM_ALERT_WINDOW` appears only in development builds (dev client). Review the release manifest and consider blocking `READ_EXTERNAL_STORAGE` and `WRITE_EXTERNAL_STORAGE` (via `android.blockedPermissions`) on modern Android if the build still works without them; not changed here because it was not tested.

## 6. Age rating guidance

The app contains unmoderated user-generated content, user-to-user messaging and a marketplace with cash-on-delivery orders. Expect Teen (Apple 12+ or 17+ depending on the UGC answers) and Google "Everyone with UGC disclosure" or Teen. Answer the questionnaires honestly: user content yes, in-app purchases no (no payment gateway), gambling no.

## 7. Store copy: claims to avoid

Do not claim: end-to-end encryption, voice or video calls, two-factor authentication, online payments or payouts, promo codes, Watch Premium or memberships, Super Thanks, offline downloads, stories, or live streaming. None exist. Safe to claim: group and direct chat with media and voice notes, friends and profiles, news feed and communities, video channels, a shop with cash-on-delivery orders, push notifications, light and dark themes.

## 8. More than a web wrapper (Apple guideline 4.2)

Native navigation and gestures, push notifications with deep links, native video player with picture-in-picture, voice recording, camera and gallery access, secure token storage in the keystore, an offline outbox that queues messages and sends them when the connection returns, and MMKV-backed persistence.

## 9. Human-only steps

Developer accounts (Google Play one-time fee, Apple Developer Program yearly), real bundle identifier, listing copy and screenshots, privacy policy and Terms text reviewed by someone qualified, a support inbox, and the Data safety and App Privacy forms.
