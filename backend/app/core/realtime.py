"""Pushes a lightweight "something new for you" event over the per-user socket.

Instead of editing every endpoint that creates a ``Notification``, we watch the
SQLAlchemy session: notifications created in a flush are remembered and only
announced after the transaction commits, so clients never hear about rolled-back rows.
The event carries no private content - the client simply refetches /api/notifications.
"""
from sqlalchemy import event
from sqlalchemy.orm import Session

from app.core.ws_manager import user_channels
from app.models.notification import Notification

_KEY = "realtime_notify"


@event.listens_for(Session, "after_flush")
def _collect_new_notifications(session: Session, _ctx) -> None:
    for obj in session.new:
        if isinstance(obj, Notification) and obj.user_id is not None:
            session.info.setdefault(_KEY, []).append((obj.user_id, obj.notification_type, obj.group_id))


@event.listens_for(Session, "after_commit")
def _announce_notifications(session: Session) -> None:
    pending = session.info.pop(_KEY, None)
    if not pending or not user_channels.has_connections():
        return
    seen: set[int] = set()
    for user_id, notification_type, group_id in pending:
        if user_id in seen:
            continue
        seen.add(user_id)
        user_channels.push_threadsafe(
            user_id,
            {"type": "notification", "notification_type": notification_type, "group_id": group_id},
        )


@event.listens_for(Session, "after_rollback")
def _discard_on_rollback(session: Session) -> None:
    session.info.pop(_KEY, None)
