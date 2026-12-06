"""Periodic housekeeping that runs inside the API process."""
import asyncio
from datetime import datetime, timezone
import logging

from sqlalchemy import delete, select

from app.core.storage import UPLOAD_ROOT
from app.core.cache import invalidate_group_messages
from app.core.media import safe_delete_upload_file
from app.db.session import SessionLocal
from app.models.message import Message

logger = logging.getLogger("app.maintenance")

UPLOAD_DIR = UPLOAD_ROOT
PURGE_INTERVAL_SECONDS = 60


def purge_expired_messages(now: datetime | None = None) -> int:
    """Hard-delete messages whose disappearing timer has passed, plus files nothing else uses.

    Listing endpoints already hide them; this makes "disappearing" true at rest too. Notifications
    cascade, and replies/pins pointing at them are set to NULL by their foreign keys.
    Safe to run from several workers at once: each delete is idempotent.
    """
    now = now or datetime.now(timezone.utc)
    with SessionLocal() as db:
        rows = db.execute(
            select(Message.id, Message.group_id, Message.image_url, Message.file_url)
            .where(Message.disappearing_at.isnot(None), Message.disappearing_at <= now)
            .limit(1000)
        ).all()
        if not rows:
            return 0
        db.execute(delete(Message).where(Message.id.in_([r.id for r in rows])))
        db.commit()

        for url_field, folder in (("image_url", "messages"), ("file_url", "attachments")):
            for url in {getattr(r, url_field) for r in rows if getattr(r, url_field)}:
                column = getattr(Message, url_field)
                if not db.scalar(select(Message.id).where(column == url).limit(1)):
                    safe_delete_upload_file(UPLOAD_DIR / folder, url, f"/uploads/{folder}/")
    for group_id in {r.group_id for r in rows}:
        invalidate_group_messages(group_id)
    return len(rows)


async def run_periodic_maintenance() -> None:
    while True:
        try:
            purged = await asyncio.to_thread(purge_expired_messages)
            if purged:
                logger.info("Purged %d expired disappearing messages", purged)
        except Exception:
            logger.exception("Disappearing-message purge failed")
        await asyncio.sleep(PURGE_INTERVAL_SECONDS)
