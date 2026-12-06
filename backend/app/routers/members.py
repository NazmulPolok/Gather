from fastapi import APIRouter, Depends, HTTPException
from datetime import datetime, timezone
from pydantic import BaseModel, Field
from sqlalchemy import case, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.cache import invalidate_groups_cache
from app.core.dependencies import get_current_user
from app.core.rate_limit import join_limit
from app.core.ws_manager import manager
from app.db.session import get_db
from app.models.group import Group
from app.models.membership import Membership
from app.models.notification import Notification
from app.models.user import User
from app.services.permissions import active_membership, admin_membership

router = APIRouter()


class NicknameUpdate(BaseModel):
    nickname: str | None = Field(default=None, max_length=64)


class RoleUpdate(BaseModel):
    role: str


@router.post("/join/{invite_code}", dependencies=[Depends(join_limit)])
def join_group(invite_code: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict[str, str]:
    if len(invite_code) != 8 or not invite_code.isalnum():
        raise HTTPException(status_code=404, detail="Group not found")
    group = db.scalar(select(Group).where(Group.invite_code == invite_code.upper()))
    if group is None or group.group_type == "direct":
        raise HTTPException(status_code=404, detail="Group not found")
    group_id = group.id

    membership = db.scalar(
        select(Membership).where(Membership.group_id == group_id, Membership.user_id == user.id)
    )
    state = "active" if group.join_policy == "open" else "pending"
    if membership is not None:
        if membership.status == "active" or membership.status == "pending":
            return {"status": membership.status}
        membership.status = state
    else:
        db.add(Membership(group_id=group_id, user_id=user.id, role="member", status=state))
    if state == "pending":
        admin_ids = db.scalars(
            select(Membership.user_id).where(
                Membership.group_id == group_id,
                Membership.role == "admin",
                Membership.status == "active",
            )
        ).all()
        for admin_id in admin_ids:
            if admin_id != user.id:
                db.add(
                    Notification(
                        user_id=admin_id,
                        group_id=group_id,
                        actor_id=user.id,
                        notification_type="join_request",
                    )
                )
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        existing = db.scalar(
            select(Membership).where(Membership.group_id == group_id, Membership.user_id == user.id)
        )
        if existing is not None:
            return {"status": existing.status}
        raise HTTPException(status_code=409, detail="Could not join group") from exc
    invalidate_groups_cache(user.id)
    return {"status": state}


@router.get("/{group_id}/members")
def list_members(
    group_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> list[dict[str, object]]:
    requester = active_membership(db, group_id, user.id)
    now = datetime.now(timezone.utc)
    user.last_seen_at = now
    db.commit()

    query = select(Membership, User).join(User).where(Membership.group_id == group_id)
    if requester.role not in ("admin", "moderator"):
        query = query.where(Membership.status == "active")
    query = query.order_by(Membership.status, User.username)
    rows = db.execute(query).all()
    return [
        {
            "user_id": membership.user_id,
            "first_name": member.first_name,
            "last_name": member.last_name,
            "username": member.username,
            "avatar_url": member.avatar_url,
            "role": membership.role,
            "status": membership.status,
            "nickname": membership.nickname or member.nickname,
            "last_seen_at": member.last_seen_at.isoformat() if member.last_seen_at else None,
            "is_online": manager.is_user_online(member.id),
        }
        for membership, member in rows
    ]


@router.patch("/{group_id}/members/{target_user_id}/nickname")
def update_member_nickname(
    group_id: int,
    target_user_id: int,
    payload: NicknameUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict[str, object]:
    active_membership(db, group_id, user.id)
    target = db.scalar(
        select(Membership).where(
            Membership.group_id == group_id,
            Membership.user_id == target_user_id,
            Membership.status == "active",
        )
    )
    if target is None:
        raise HTTPException(status_code=404, detail="Active group member not found")

    clean_nick = payload.nickname.strip() if payload.nickname and payload.nickname.strip() else None
    target.nickname = clean_nick
    db.commit()
    return {"status": "ok", "user_id": target_user_id, "nickname": clean_nick}


@router.patch("/{group_id}/members/{target_user_id}/role")
def update_member_role(
    group_id: int,
    target_user_id: int,
    payload: RoleUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict[str, object]:
    admin_membership(db, group_id, user.id)
    if payload.role not in ("admin", "moderator", "contributor", "member"):
        raise HTTPException(status_code=400, detail="Invalid role. Must be admin, moderator, contributor, or member.")

    group = db.get(Group, group_id)
    if group is None:
        raise HTTPException(status_code=404, detail="Group not found")

    if target_user_id == group.owner_id and payload.role != "admin":
        raise HTTPException(status_code=400, detail="The group owner's role cannot be changed from admin.")

    target = db.scalar(
        select(Membership).where(
            Membership.group_id == group_id,
            Membership.user_id == target_user_id,
            Membership.status == "active",
        )
    )
    if target is None:
        raise HTTPException(status_code=404, detail="Active member not found")

    target.role = payload.role
    db.commit()
    return {"status": "ok", "user_id": target_user_id, "role": target.role}


@router.post("/{group_id}/members/{user_id}/approve")
def approve_member(
    group_id: int,
    user_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict[str, str]:
    requester = active_membership(db, group_id, user.id)
    if requester.role not in ("admin", "moderator"):
        raise HTTPException(status_code=403, detail="Admin or moderator privileges required")
    pending = db.scalar(
        select(Membership).where(
            Membership.group_id == group_id,
            Membership.user_id == user_id,
            Membership.status == "pending",
        )
    )
    if pending is None:
        raise HTTPException(status_code=404, detail="Pending member not found")
    pending.status = "active"
    _resolve_join_requests(db, group_id, user_id, "accepted")
    db.commit()
    invalidate_groups_cache(user_id)
    return {"status": "active"}


@router.delete("/{group_id}/leave")
def leave_group(
    group_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict[str, str]:
    membership = db.scalar(
        select(Membership).where(
            Membership.group_id == group_id,
            Membership.user_id == user.id,
            Membership.status == "active",
        )
    )
    if membership is None:
        raise HTTPException(status_code=404, detail="Active group membership not found")

    group = db.get(Group, group_id)
    if group is None:
        raise HTTPException(status_code=404, detail="Group not found")

    if membership.role == "admin" or group.owner_id == user.id:
        successor = db.scalar(
            select(Membership)
            .where(
                Membership.group_id == group_id,
                Membership.user_id != user.id,
                Membership.status == "active",
            )
            .order_by(case((Membership.role == "admin", 0), else_=1), Membership.id)
        )
        if successor is None:
            # The departing user is the last active member, so the empty group has no future admin.
            db.delete(group)
            db.commit()
            invalidate_groups_cache(user.id)
            return {"status": "group_deleted"}
        successor.role = "admin"
        group.owner_id = successor.user_id

    db.delete(membership)
    db.commit()
    invalidate_groups_cache(user.id)
    return {"status": "left"}


@router.delete("/{group_id}/members/{target_user_id}")
def remove_member(
    group_id: int,
    target_user_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict[str, str]:
    admin_membership(db, group_id, user.id)
    if target_user_id == user.id:
        raise HTTPException(status_code=400, detail="Use the leave group action to remove yourself")

    group = db.get(Group, group_id)
    if group is None:
        raise HTTPException(status_code=404, detail="Group not found")
    if group.group_type == "direct":
        raise HTTPException(status_code=400, detail="Members cannot be removed from a direct chat")
    if target_user_id == group.owner_id:
        raise HTTPException(status_code=403, detail="The group owner cannot be removed")

    target = db.scalar(
        select(Membership).where(
            Membership.group_id == group_id,
            Membership.user_id == target_user_id,
        )
    )
    if target is None:
        raise HTTPException(status_code=404, detail="Group member not found")

    if target.role == "admin" and target.status == "active" and group.owner_id != user.id:
        raise HTTPException(status_code=403, detail="Only the group owner can remove another admin")

    if target.status == "pending":
        _resolve_join_requests(db, group_id, target_user_id, "declined")

    db.delete(target)
    db.commit()
    invalidate_groups_cache(target_user_id)
    # Their open chat socket would otherwise keep receiving this group's messages.
    manager.close_user_in_group_threadsafe(group_id, target_user_id)
    return {"status": "removed"}


def _resolve_join_requests(db: Session, group_id: int, actor_id: int, resolution: str) -> None:
    notifications = db.scalars(
        select(Notification).where(
            Notification.group_id == group_id,
            Notification.actor_id == actor_id,
            Notification.notification_type == "join_request",
            Notification.resolution.is_(None),
        )
    ).all()
    for notification in notifications:
        notification.resolution = resolution
        notification.read_at = datetime.now(timezone.utc)
