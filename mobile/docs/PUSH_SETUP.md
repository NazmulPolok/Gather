# Push notifications setup

Mobile pushes go through the **Expo Push Service**: the app gets an Expo push token, the backend sends to
`https://exp.host/--/api/v2/push/send`, and Expo forwards to Google (FCM) or Apple (APNs). Nothing below
should ever be committed. Credentials live in EAS, not in this repository.

## What the code does

| Piece | Where |
|---|---|
| Permission explainer (in the inbox, never at first launch) | `src/features/push/PushPrompt.tsx` |
| Token + registration | `src/features/push/pushToken.ts` (`POST /api/push/tokens`) |
| Sign-out unregisters the device | `src/features/push/signOut.ts` (`DELETE /api/push/tokens`) |
| Channels (messages, social, shop, default) | `src/features/push/channels.ts` |
| Foreground handling, tap routing (cold + warm start), badge | `src/features/push/PushRuntime.tsx`, `routing.ts` |
| Sending, batching, `DeviceNotRegistered` handling | `backend/app/services/push.py` |

Push does **not** work in Expo Go on Android (current SDKs), on iOS simulators, or on Android emulators
without Google Play services. Use a development build on a real phone.

## One-time setup

1. Install the EAS CLI and sign in: `npm i -g eas-cli && eas login`.
2. Create the project: `cd mobile && eas init`. Copy the project id it prints.
3. Make the id available to the build: set `EAS_PROJECT_ID=<id>` (shell, `.env`, or the EAS dashboard).
   `app.config.ts` copies it to `extra.eas.projectId`, which the app needs to request a token.
   Without it the app shows push as "Not set up yet" and nothing breaks.
4. Replace the placeholder application id (`com.example.gather`) with your real one in `app.config.ts`
   before the first store build; push credentials are tied to it.

### Android (Firebase Cloud Messaging v1)

1. Create a Firebase project and add an Android app with your application id.
2. Firebase console > Project settings > Service accounts > **Generate new private key** (a JSON file).
3. Upload it to EAS: `eas credentials` > Android > Google Service Account Key for Push Notifications (FCM V1).
   Do not put the JSON in the repo or in `mobile/`. Add `google-services.json` to the app only through
   `app.config.ts` using an EAS file secret, never as a committed file.

### iOS (APNs)

1. Join the Apple Developer Program and register the bundle identifier.
2. `eas credentials` > iOS > Push Notifications: let EAS create and store an APNs key.

## Build and test on a device

```
eas build --profile development --platform android
```

Install the build, start the dev server (`npx expo start --dev-client`), sign in, then:

1. Chats tab: tap **Turn on** on the notification card and allow notifications.
2. Check the token reached the backend: `select user_id, platform, disabled_at from push_tokens;`.
3. Background the app (home button). From a second account (web or another phone) send a message to the
   first account in a chat that is not muted.
4. Expect a notification titled with the chat or sender name. Tap it: the conversation opens (cold start:
   force-close the app first, then send another message and tap it).
5. Mute the chat on the first account and send again: no notification.
6. Send an **anonymous** message: the notification must say "Someone" and never show a name.
7. Settings > turn off **Show message previews**: the next notification must say only "New message".
8. Sign out on the phone: `push_tokens` no longer has that token; further messages produce no push.

## Notes and limits

- The backend sends only while at least one token for the user is active. Expo tickets reporting
  `DeviceNotRegistered` disable the token immediately. **Receipt polling is not implemented yet**: a token
  that fails later is only discovered on the next send.
- A member with the chat open (a live chat socket) is not pushed.
- Delivery to the backend process is in-memory (a thread pool). A restart in the middle of sending can drop
  a push; move to a durable queue if guaranteed delivery matters.
