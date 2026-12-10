"""Expo push notifications, sent off the request path.

Triggered from the same place that already announces notifications to open sockets
(``app/core/push_hooks.py``): every ``Notification`` row committed becomes at most one push per
registered device. Privacy rules enforced here:

* never push to the sender, to a muted chat, to someone who blocked (or is blocked by) the sender, or to
  a member who currently has the chat open;
* never reveal an anonymous sender: the title and body say "Someone"/"Anonymous", never a name;
* recipients can turn message previews off (``user_settings.notification_previews``): the push then says
  only "New message";
* messages past their disappearing deadline are not announced.

Delivery uses the public Expo Push API in batches of at most 100. A ``DeviceNotRegistered`` ticket
disables that token. Receipts are not polled yet (see CODEX.md).
"""
from __future__ import annotations

import json
import logging
import os
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from typing import Any, Callable

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.ws_manager import manager
from app.db.session import SessionLocal
from app.models.group import Group
from app.models.membership import Membership
from app.models.message import Message
from app.models.notification import Notification
from app.models.push import PushToken
from app.models.settings import UserSettings
from app.models.shop import Order, OrderItem, Product, Shop
from app.models.user import User
from app.services.visibility import is_blocked_between

log = logging.getLogger("gather.push")

EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send"
BATCH_SIZE = 100
PREVIEW_MAX = 100
_TIMEOUT_SECONDS = 10

_executor = ThreadPoolExecutor(max_workers=2, thread_name_prefix="push")


def _post(url: str, payload: list[dict[str, Any]]) -> dict[str, Any]:
    """The only network call. Tests replace it."""
    request = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json", "Accept": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(request, timeout=_TIMEOUT_SECONDS) as response:  # noqa: S310 (fixed https URL)
        return json.loads(response.read().decode("utf-8"))


def _default_runner(fn: Callable[..., None], *args: Any) -> None:
    if os.environ.get("ENVIRONMENT") == "test":
        return  # tests opt in by replacing the runner
    _executor.submit(fn, *args)


# Replaceable so tests can run pushes inline.
run: Callable[..., None] = _default_runner


def _preview(message: Message) -> str:
    if message.message_type == "text" or (message.body and message.message_type not in ("image", "voice", "video", "file")):
        text = (message.body or "").strip().replace("\n", " ")
        return text[:PREVIEW_MAX] + ("..." if len(text) > PREVIEW_MAX else "")
    return {"image": "Photo", "voice": "Voice message", "video": "Video", "file": "File"}.get(message.message_type, "New message")


def _is_muted(group: Group, user_id: int) -> bool:
    if not group.is_muted_by:
        return False
    try:
        return user_id in json.loads(group.is_muted_by)
    except (ValueError, TypeError):
        return False


def _build(db: Session, n: Notification) -> dict[str, Any] | None:
    """Content for one notification, or None when it must not produce a push."""
    actor = db.get(User, n.actor_id)
    if actor is None or n.user_id == n.actor_id:
        return None
    prefs = db.scalar(select(UserSettings).where(UserSettings.user_id == n.user_id))
    previews = prefs.notification_previews if prefs is not None else True
    actor_name = f"{actor.first_name} {actor.last_name}".strip() or actor.username

    if n.notification_type in ("message", "mention"):
        if n.group_id is None or n.message_id is None:
            return None
        group = db.get(Group, n.group_id)
        message = db.get(Message, n.message_id)
        if group is None or message is None:
            return None
        if message.disappearing_at is not None and message.disappearing_at <= datetime.now(timezone.utc):
            return None
        if _is_muted(group, n.user_id):
            return None
        if n.user_id in manager.get_online_user_ids_in_group(n.group_id):
            return None
        if is_blocked_between(db, n.actor_id, n.user_id):
            return None
        sender = "Someone" if message.is_anonymous else actor_name
        body_text = _preview(message) if previews else "New message"
        if group.group_type == "direct":
            title = "Someone" if message.is_anonymous else actor_name
            body = body_text
        else:
            title = group.name
            body = body_text if not previews else f"{sender}: {body_text}"
        if n.notification_type == "mention" and previews:
            body = f"{sender} mentioned you: {body_text}"
        return {
            "title": title,
            "body": body,
            "data": {"type": "message", "groupId": n.group_id},
            "channelId": "messages",
        }

    if n.notification_type == "join_request":
        group = db.get(Group, n.group_id) if n.group_id else None
        if group is None:
            return None
        return {
            "title": group.name,
            "body": f"{actor_name} wants to join" if previews else "New join request",
            "data": {"type": "join_request", "groupId": n.group_id},
            "channelId": "social",
        }

    if n.notification_type in ("friend_request", "friend_accepted"):
        accepted = n.notification_type == "friend_accepted"
        return {
            "title": "Friend request accepted" if accepted else "New friend request",
            "body": (f"{actor_name} accepted your request" if accepted else f"{actor_name} sent you a request")
            if previews
            else "Open Gather to see it",
            "data": {"type": n.notification_type, "userId": n.actor_id, "username": actor.username},
            "channelId": "social",
        }
    return None


def _disable(db: Session, tokens: list[str]) -> None:
    now = datetime.now(timezone.utc)
    for row in db.scalars(select(PushToken).where(PushToken.token.in_(tokens))).all():
        row.disabled_at = now
    db.commit()


def send_batches(db: Session, pushes: list[dict[str, Any]]) -> None:
    """Send in groups of at most 100 and disable tokens Expo says are gone."""
    for start in range(0, len(pushes), BATCH_SIZE):
        batch = pushes[start : start + BATCH_SIZE]
        try:
            response = _post(EXPO_PUSH_URL, batch)
        except Exception:  # network or Expo outage: a missed push is acceptable, a failed request is not
            log.warning("push batch failed", exc_info=True)
            continue
        tickets = response.get("data") if isinstance(response, dict) else None
        if not isinstance(tickets, list):
            continue
        dead = [
            batch[i]["to"]
            for i, ticket in enumerate(tickets[: len(batch)])
            if isinstance(ticket, dict)
            and ticket.get("status") == "error"
            and (ticket.get("details") or {}).get("error") == "DeviceNotRegistered"
        ]
        if dead:
            _disable(db, dead)


def dispatch_notifications(notification_ids: list[int]) -> None:
    """Entry point: turn committed notification rows into pushes. Never raises."""
    if not notification_ids:
        return
    db = SessionLocal()
    try:
        pushes: list[dict[str, Any]] = []
        for notification_id in notification_ids:
            n = db.get(Notification, notification_id)
            if n is None:
                continue
            content = _build(db, n)
            if content is None:
                continue
            tokens = db.scalars(
                select(PushToken.token).where(PushToken.user_id == n.user_id, PushToken.disabled_at.is_(None))
            ).all()
            for token in tokens:
                pushes.append({"to": token, "sound": "default", "priority": "high", **content})
        if pushes:
            send_batches(db, pushes)
    except Exception:
        log.exception("push dispatch failed")
    finally:
        db.close()


def _order_content(kind: str, order: Order, previews: bool) -> dict[str, Any]:
    if kind == "new_order":
        return {
            "title": "New order",
            "body": f"Order {order.order_code} was placed" if previews else "Open Gather to see it",
            "data": {"type": "order", "role": "merchant", "orderCode": order.order_code},
            "channelId": "shop",
        }
    return {
        "title": "Order update",
        "body": f"Order {order.order_code} is now {order.status}" if previews else "Open Gather to see it",
        "data": {"type": "order", "role": "buyer", "orderCode": order.order_code},
        "channelId": "shop",
    }


def dispatch_order_event(kind: str, order_id: int) -> None:
    """Shop pushes: ``new_order`` goes to each merchant who sold an item in the order, ``status_changed``
    to the buyer. Nobody is notified about their own action (a merchant buying from their own shop gets
    nothing). Never raises."""
    if kind not in ("new_order", "status_changed"):
        return
    db = SessionLocal()
    try:
        order = db.get(Order, order_id)
        if order is None:
            return
        if kind == "new_order":
            recipients = set(
                db.scalars(
                    select(Shop.owner_id)
                    .join(Product, Product.shop_id == Shop.id)
                    .join(OrderItem, OrderItem.product_id == Product.id)
                    .where(OrderItem.order_id == order.id)
                ).all()
            )
            recipients.discard(order.user_id)
        else:
            recipients = {order.user_id}
        pushes: list[dict[str, Any]] = []
        for user_id in sorted(recipients):
            prefs = db.scalar(select(UserSettings).where(UserSettings.user_id == user_id))
            previews = prefs.notification_previews if prefs is not None else True
            content = _order_content(kind, order, previews)
            tokens = db.scalars(
                select(PushToken.token).where(PushToken.user_id == user_id, PushToken.disabled_at.is_(None))
            ).all()
            for token in tokens:
                pushes.append({"to": token, "sound": "default", "priority": "high", **content})
        if pushes:
            send_batches(db, pushes)
    except Exception:
        log.exception("order push dispatch failed")
    finally:
        db.close()
