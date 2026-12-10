# End-to-end flows (Maestro)

Four flows cover the critical paths. **They have not been run**: Maestro is not installed on the development machine and no build has run on an emulator yet. Expect to adjust selectors on first run. They are written against visible labels because the app has almost no `testID`s.

| Flow | Covers |
|---|---|
| `flows/01-signup-group-message.yaml` | Sign up with a fresh account, create a group, send a message |
| `flows/02-direct-chat.yaml` | Sign up, search the seeded peer, open a direct chat, send a message |
| `flows/03-feed-post.yaml` | Sign up, create a post in the seeded open space, see it in the feed |
| `flows/04-place-order.yaml` | Sign up, open the seeded product, add to cart, check out (cash on delivery) |

`subflows/` holds the shared sign-up and sign-in steps.

## Run

1. Start the backend locally (`docker compose -f compose.yaml -f compose.local.yaml up -d db backend`) and check `curl http://localhost:8000/health`.
2. Seed the fixed data (users `e2e_peer` and `e2e_merchant`, space `e2e_space`, shop `E2E Store`, product `E2E Mug`): `python mobile/e2e/seed.py`. Only against a local or test backend.
3. Install Maestro (https://maestro.mobile.dev) and start an Android emulator with a **development** build of the app (`npx expo run:android`), pointing at `http://10.0.2.2:8000`. The flows use app id `com.example.gather.dev`; change `appId` in each file for other variants. Run against a **release** build before shipping, because R8 shrinking is on there.
4. From `mobile/`: `maestro test -e RUN_ID=$(date +%s) e2e/flows` (each run needs a unique `RUN_ID` because sign-up creates a user `e2e_<RUN_ID>`).

On Windows PowerShell use `maestro test -e RUN_ID=$([int][double]::Parse((Get-Date -UFormat %s))) e2e\flows`.
