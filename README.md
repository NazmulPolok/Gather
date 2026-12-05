# Group Chat

React/Vite frontend, FastAPI backend, PostgreSQL database.

## Local development

1. Copy `.env.example` to `.env`. Change `POSTGRES_PASSWORD`, use a long random `JWT_SECRET_KEY`, and configure `SMTP_HOST`, `SMTP_FROM`, and any required SMTP credentials to enable password recovery.
2. Run `docker compose up --build` for PostgreSQL and FastAPI.
3. In another terminal: `cd frontend`, `npm install`, then `npm run dev`.
4. Open <http://localhost:5173>. API docs: <http://localhost:8000/docs>.

Deploy `frontend/` to Vercel, and deploy `backend/` as a Docker service on a container host. Use managed PostgreSQL and object storage for production.

## What's in the app

Gather has six areas, each lazy-loaded and reachable by URL (`/chat`, `/feed`, `/watch`, `/shop`, `/settings`, `/u/<username>`):

- **Chat** - groups and direct messages, images/attachments, voice notes, reactions, pins, forwarding, disappearing messages, end-to-end encryption keys, safety numbers and calls. Group WebSocket at `/api/groups/{id}/ws`.
- **News Feed** - posts with images/video, reactions, comments, communities/pages, save/hide/snooze/report, archive and trash.
- **Watch** - channels, subscriptions, history, watch-later, playlists, analytics and Super Thanks.
- **Shop** - stores, products, orders, coupons, courier tracking, invoices, loyalty, staff and finance tools.
- **Profile / Settings / Friends** - profiles, friend requests, blocking, sessions and activity log.

Auth: signup/login, and password recovery by emailed one-time code (hashed at rest, attempt-limited). Signup, login and OTP endpoints are rate-limited per IP (`backend/app/core/rate_limit.py`, in-process; move to Redis if you run multiple workers).

The container runs Alembic migrations before starting Uvicorn. Uploaded files are written to `backend/uploads/` and are git-ignored; use object storage (S3/R2) in production.

When hosting the frontend, rewrite all paths to `index.html` (`frontend/vercel.json` does this on Vercel).

Set `FRONTEND_ORIGINS` to a comma-separated list of allowed frontend origins. Never use the development JWT secret in production. In Vercel, set `VITE_API_URL` to the public HTTPS URL for the separately deployed FastAPI container.
