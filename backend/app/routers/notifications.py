from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session, aliased

from app.core.cache import invalidate_groups_cache
from app.core.dependencies import get_current_user
from app.db.session import get_db
from app.models.group import Group
from app.models.message import Message
from app.models.notification import Notification
from app.models.user import User
from app.schemas.notification import JoinRequestResponse, NotificationFeed, NotificationItem
from app.models.membership import Membership
from app.services.permissions import active_membership, admin_membership

router = APIRouter()


@router.get("", response_model=NotificationFeed)
def list_notifications(
    limit: int = Query(default=50, ge=1, le=100),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> NotificationFeed:
    actor = aliased(User)
    rows = db.execute(
        select(Notification, Group.name, actor.first_name, actor.last_name, actor.username, Message.is_anonymous)
        .outerjoin(Group, Group.id == Notification.group_id)
        .join(actor, actor.id == Notification.actor_id)
        .outerjoin(Message, Message.id == Notification.message_id)
        .where(Notification.user_id == user.id)
        .order_by(Notification.created_at.desc(), Notification.id.desc())
        .limit(limit)
    ).all()
    unread_count = db.scalar(
        select(func.count(Notification.id)).where(
            Notification.user_id == user.id,
            Notification.read_at.is_(None),
        )
    ) or 0
    items: list[NotificationItem] = []
    for notification, group_name, first_name, last_name, username, msg_is_anon in rows:
        if notification.notification_type in ("message", "mention") and msg_is_anon:
            act_id = 0
            act_name = "Anonymous"
            act_uname = "anonymous"
        else:
            act_id = notification.actor_id
            act_name = " ".join(part for part in (first_name, last_name) if part).strip() or username
            act_uname = username
        items.append(
            NotificationItem(
                id=notification.id,
                group_id=notification.group_id,
                group_name=group_name or ("Friend Request" if notification.notification_type in ("friend_request", "friend_accepted") else "Gather Space"),
                actor_id=act_id,
                actor_name=act_name,
                actor_username=act_uname,
                notification_type=notification.notification_type,
                resolution=notification.resolution,
                message_id=notification.message_id,
                read_at=notification.read_at,
                created_at=notification.created_at,
            )
        )
    return NotificationFeed(items=items, unread_count=unread_count)


@router.post("/{notification_id}/respond", response_model=dict[str, str])
def respond_to_join_request(
    notification_id: int,
    payload: JoinRequestResponse,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict[str, str]:
    notification = db.scalar(
        select(Notification).where(
            Notification.id == notification_id,
            Notification.user_id == user.id,
            Notification.notification_type.in_(["join_request", "friend_request"]),
        )
    )
    if notification is None:
        raise HTTPException(status_code=404, detail="Request notification not found")

    if notification.resolution is not None:
        return {"status": notification.resolution}

    resolution = "accepted" if payload.action == "accept" else "declined"

    if notification.notification_type == "friend_request":
        from app.models.friendship import Friendship
        friendship = db.scalar(
            select(Friendship).where(
                Friendship.requester_id == notification.actor_id,
                Friendship.addressee_id == user.id,
            )
        )
        if friendship:
            friendship.status = resolution

        notification.resolution = resolution
        notification.read_at = datetime.now(timezone.utc)

        if resolution == "accepted":
            accepted_notif = Notification(
                user_id=notification.actor_id,
                actor_id=user.id,
                notification_type="friend_accepted",
                resolution="accepted",
            )
            db.add(accepted_notif)

        db.commit()
        return {"status": resolution}

    if notification.group_id is None:
        notification.resolution = resolution
        notification.read_at = datetime.now(timezone.utc)
        db.commit()
        return {"status": resolution}

    admin_membership(db, notification.group_id, user.id)

    membership = db.scalar(
        select(Membership).where(
            Membership.group_id == notification.group_id,
            Membership.user_id == notification.actor_id,
            Membership.status == "pending",
        )
    )
    if membership is None:
        raise HTTPException(status_code=409, detail="This join request is no longer pending")

    membership.status = "active" if payload.action == "accept" else "rejected"
    db.execute(
        update(Notification)
        .where(
            Notification.group_id == notification.group_id,
            Notification.actor_id == notification.actor_id,
            Notification.notification_type == "join_request",
            Notification.resolution.is_(None),
        )
        .values(resolution=resolution, read_at=datetime.now(timezone.utc))
    )
    db.commit()
    invalidate_groups_cache(notification.actor_id)
    return {"status": resolution}


@router.patch("/read-all")
def mark_all_read(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict[str, str]:
    db.execute(
        update(Notification)
        .where(Notification.user_id == user.id, Notification.read_at.is_(None))
        .values(read_at=datetime.now(timezone.utc))
    )
    db.commit()
    return {"status": "read"}


@router.patch("/groups/{group_id}/read")
def mark_group_messages_read(
    group_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict[str, str]:
    active_membership(db, group_id, user.id)
    now = datetime.now(timezone.utc)
    db.execute(
        update(Notification)
        .where(
            Notification.user_id == user.id,
            Notification.group_id == group_id,
            Notification.notification_type.in_(["message", "mention"]),
            Notification.read_at.is_(None),
        )
        .values(read_at=now)
    )
    db.commit()

    try:
        from app.core.ws_manager import manager
        membership = db.scalar(
            select(Membership).where(Membership.group_id == group_id, Membership.user_id == user.id)
        )
        display_name = (membership.nickname if membership and membership.nickname else None) or (
            " ".join(p for p in (user.first_name, user.last_name) if p).strip() or user.username
        )
        manager.broadcast_threadsafe(
            group_id,
            {
                "type": "messages_read",
                "user_id": user.id,
                "name": display_name,
                "username": user.username,
                "avatar_url": user.avatar_url,
                "read_at": now.isoformat(),
            },
        )
    except Exception:
        pass

    return {"status": "read"}


@router.patch("/{notification_id}/read")
def mark_read(
    notification_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict[str, str]:
    notification = db.scalar(
        select(Notification).where(Notification.id == notification_id, Notification.user_id == user.id)
    )
    if notification is None:
        raise HTTPException(status_code=404, detail="Notification not found")
    if notification.read_at is None:
        notification.read_at = datetime.now(timezone.utc)
        db.commit()
    return {"status": "read"}
