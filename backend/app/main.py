import asyncio
from contextlib import asynccontextmanager
import os
from pathlib import Path
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles

from app.core.config import settings
from app.core.media import ATTACHMENT_EXTENSIONS
from app.core.storage import UPLOAD_ROOT, public_url_for
from app.core import realtime as _realtime_hooks  # noqa: F401  (registers notification push hooks)
from app.core import push_hooks as _push_hooks  # noqa: F401  (schedules Expo pushes for new notifications)
from app.routers import auth, e2ee, feed, friends, groups, health, members, messages, notifications, push, realtime, reports, settings as app_settings, shop, watch

from app.services.maintenance import run_periodic_maintenance


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # DISABLE_BACKGROUND_JOBS=1 is used by the test suite.
    task = None if os.environ.get("DISABLE_BACKGROUND_JOBS") else asyncio.create_task(run_periodic_maintenance())
    yield
    if task is not None:
        task.cancel()


app = FastAPI(title="Group Chat API", version="0.1.0", lifespan=lifespan)

cors_regex = r".*" if settings.allow_all_origins else r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$"
origins_list = [] if settings.allow_all_origins else settings.cors_origins

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins_list,
    allow_origin_regex=cors_regex,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.middleware("http")
async def harden_upload_responses(request: Request, call_next):
    """User uploads are served from the API origin, so stop browsers from ever running them.

    nosniff + a sandboxing CSP neutralise a file that pretends to be HTML/script, and documents are
    forced to download instead of rendering inline. Images, audio and video still display normally.
    """
    response = await call_next(request)
    path = request.url.path
    if path.startswith("/uploads/"):
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Content-Security-Policy"] = "default-src 'none'; img-src 'self'; media-src 'self'; sandbox"
        if path.startswith("/uploads/attachments/"):
            ext = Path(path).suffix.lower()
            if ATTACHMENT_EXTENSIONS.get(ext) not in ("image", "voice", "video"):
                response.headers["Content-Disposition"] = "attachment"
    return response


UPLOAD_DIR = UPLOAD_ROOT
(UPLOAD_DIR / "avatars").mkdir(parents=True, exist_ok=True)
(UPLOAD_DIR / "messages").mkdir(parents=True, exist_ok=True)
(UPLOAD_DIR / "groups").mkdir(parents=True, exist_ok=True)
(UPLOAD_DIR / "posts").mkdir(parents=True, exist_ok=True)

if settings.s3_enabled:
    # Files already migrated live in the bucket; anything still on local disk is served from there first.
    @app.get("/uploads/{file_path:path}", include_in_schema=False)
    def serve_upload(file_path: str):
        local = (UPLOAD_DIR / file_path).resolve()
        if local.is_file() and local.is_relative_to(UPLOAD_DIR.resolve()):
            return FileResponse(local)
        if not file_path or ".." in file_path.split("/"):
            raise HTTPException(status_code=404)
        return RedirectResponse(public_url_for(file_path), status_code=307)
else:
    app.mount("/uploads", StaticFiles(directory=str(UPLOAD_DIR)), name="uploads")
app.include_router(health.router)
app.include_router(push.router)
app.include_router(reports.router)
app.include_router(auth.router, prefix="/api/auth", tags=["auth"])
app.include_router(groups.router, prefix="/api/groups", tags=["groups"])
app.include_router(members.router, prefix="/api/groups", tags=["members"])
app.include_router(messages.router, prefix="/api/groups", tags=["messages"])
app.include_router(notifications.router, prefix="/api/notifications", tags=["notifications"])
app.include_router(feed.router, prefix="/api", tags=["feed"])
app.include_router(shop.router, prefix="/api/shop", tags=["shop"])
app.include_router(friends.router, prefix="/api/friends", tags=["friends"])
app.include_router(app_settings.router, prefix="/api/user", tags=["settings"])
app.include_router(e2ee.router, prefix="/api/e2ee", tags=["e2ee"])
app.include_router(watch.router, prefix="/api/watch", tags=["watch"])
app.include_router(realtime.router, prefix="/api", tags=["realtime"])
