"""Schedules a push for each committed ``Notification`` (same pattern as ``app/core/realtime.py``)."""
from sqlalchemy import event
from sqlalchemy.orm import Session

from app.models.notification import Notification

_KEY = "push_notify"


@event.listens_for(Session, "after_flush")
def _collect(session: Session, _ctx) -> None:
    for obj in session.new:
        if isinstance(obj, Notification) and obj.id is not None:
            session.info.setdefault(_KEY, []).append(obj.id)


@event.listens_for(Session, "after_commit")
def _schedule(session: Session) -> None:
    ids = session.info.pop(_KEY, None)
    if not ids:
        return
    from app.services import push  # late import: avoids a cycle with the session factory

    push.run(push.dispatch_notifications, list(ids))


@event.listens_for(Session, "after_rollback")
def _discard(session: Session) -> None:
    session.info.pop(_KEY, None)
