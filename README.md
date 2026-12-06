# Group Chat

React/Vite frontend, FastAPI backend, PostgreSQL database.

## Local development

1. Copy `.env.example` to `.env`. Change `POSTGRES_PASSWORD`, use a long random `JWT_SECRET_KEY`, and configure `SMTP_HOST`, `SMTP_FROM`, and any required SMTP credentials to enable password recovery.
2. Run `docker compose up --build` for PostgreSQL and FastAPI.
3. In another terminal: `cd frontend`, `npm install`, then `npm run dev`.
4. Open <http://localhost:5173>. API docs: <http://localhost:8000/docs>.

Deploy `frontend/` to Vercel, and deploy `backend/` as a Docker service on a container host. Use managed PostgreSQL and object storage for production.

## Running the tests

The backend suite (`backend/tests/`) runs against a separate PostgreSQL database whose name must end in `_test`. By default it is `<your database>_test` on the same server, created automatically; set `TEST_DATABASE_URL` to use another one. Each run rebuilds the schema with `alembic upgrade head`, so it also proves the migrations work on an empty database. Redis, background jobs and the real uploads folder are not touched.

```bash
docker compose exec backend sh -c 'pip install -q -e ".[test]" && python -m pytest'
```

## What's in the app

Gather has six areas, each lazy-loaded and reachable by URL (`/chat`, `/feed`, `/watch`, `/shop`, `/settings`, `/u/<username>`):

- **Chat** - groups and direct messages, images/attachments, voice notes, reactions, pins, forwarding, disappearing messages, end-to-end encryption keys, safety numbers and calls. Group WebSocket at `/api/groups/{id}/ws`.
- **News Feed** - posts with images/video, reactions, comments, communities/pages, save/hide/snooze/report, archive and trash.
- **Watch** - channels, subscriptions, history, watch-later, playlists, analytics and Super Thanks.
- **Shop** - stores, products, orders, coupons, courier tracking, invoices, loyalty, staff and finance tools.
- **Profile / Settings / Friends** - profiles, friend requests, blocking, sessions and activity log.

Auth: signup/login, and password recovery by emailed one-time code (hashed at rest, attempt-limited). Signup, login and OTP endpoints are rate-limited per IP (`backend/app/core/rate_limit.py`, in-process; move to Redis if you run multiple workers).

The container runs Alembic migrations before starting Uvicorn. Uploaded files go to `backend/uploads/` (git-ignored) by default. To use S3, Cloudflare R2, MinIO or any S3-compatible bucket, set `S3_BUCKET`, `S3_PUBLIC_BASE_URL`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` (plus `S3_ENDPOINT_URL` for R2/MinIO) in `.env`; the Docker image already installs `boto3`. Stored URLs stay `/uploads/...` and the API redirects them to the bucket. To move existing files: `cd backend && python scripts/migrate_uploads_to_s3.py` (add `--delete` to remove local copies).

Frontend layout: each view folder keeps its big component plus extracted `icons`, `format`/data files and sub-components; styles live in `frontend/src/styles/*.css` and are imported in a fixed order in `src/main.tsx` (later files override earlier ones, so do not reorder).

Offline support: `frontend/public/sw.js` is a service worker that caches only the app shell (page + hashed JS/CSS). It never touches `/api`, `/uploads` or WebSockets. Each deploy stamps a new version; open tabs see an "update available" bar. If it ever misbehaves, open the site with `?nosw=1` to unregister it and clear its caches. It only registers in production builds.

When hosting the frontend, rewrite all paths to `index.html` (`frontend/vercel.json` does this on Vercel).

Set `FRONTEND_ORIGINS` to a comma-separated list of allowed frontend origins. In production set `ENVIRONMENT=production`; the API then refuses to start unless `JWT_SECRET_KEY` is a random value of at least 32 characters. Access tokens carry a per-user `token_version`: resetting a password or using Settings → "Sign out of all other devices" revokes every earlier token. In Vercel, set `VITE_API_URL` to the public HTTPS URL for the separately deployed FastAPI container.
