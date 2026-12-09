import asyncio
from datetime import datetime, timedelta, timezone
import json
from pathlib import Path
import re
import secrets
from typing import Any
from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, WebSocket, WebSocketDisconnect, status
from sqlalchemy import func, or_, select, update
from sqlalchemy.orm import Session

from app.core.cache import cache, make_key, invalidate_group_messages, invalidate_groups_cache
from app.core.storage import UPLOAD_ROOT, save_upload
from app.core.dependencies import get_current_user
from app.core.rate_limit import message_limit, upload_limit
from app.core.ws_auth import close_policy_violation, read_first_message_token
from app.core.media import (
    ATTACHMENT_EXTENSIONS,
    MAX_ATTACHMENT_SIZE,
    MAX_IMAGE_SIZE,
    is_issued_upload_url,
    read_upload_limited_sync,
    safe_delete_upload_file,
    validate_image_file,
)
from app.core.security import user_from_token
from app.core.ws_manager import manager
from app.db.session import SessionLocal, get_db
from app.models.group import Group
from app.models.message import Message
from app.models.membership import Membership
from app.models.notification import Notification
from app.models.user import User
from app.schemas.message import (
    ForwardMessageRequest,
    MessageCreate,
    MessageReactionRequest,
    MessageResponse,
    MessageUpdate,
    ReplySummary,
    SeenUser,
)
from app.services.permissions import active_membership, chat_settings_membership
from app.services.visibility import is_blocked_between

router = APIRouter()

UPLOAD_DIR = UPLOAD_ROOT
MESSAGES_DIR = UPLOAD_DIR / "messages"
MESSAGES_DIR.mkdir(parents=True, exist_ok=True)
ATTACHMENTS_DIR = UPLOAD_DIR / "attachments"
ATTACHMENTS_DIR.mkdir(parents=True, exist_ok=True)


def _to_utc(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def _display_name(user: User) -> str:
    return user.nickname or " ".join(part for part in (user.first_name, user.last_name) if part).strip() or user.username


def _compute_message_statuses(
    db: Session,
    group_id: int,
    messages: list[Message],
    current_user_id: int,
) -> dict[int, tuple[str, list[SeenUser]]]:
    if not messages:
        return {}

    msg_ids = [m.id for m in messages]

    read_notifications = db.execute(
        select(
            Notification.message_id,
            Notification.user_id,
            Notification.read_at,
            User.first_name,
            User.last_name,
            User.username,
            User.avatar_url,
            Membership.nickname,
        )
        .join(User, User.id == Notification.user_id)
        .outerjoin(
            Membership,
            (Membership.user_id == Notification.user_id) & (Membership.group_id == group_id),
        )
        .where(
            Notification.message_id.in_(msg_ids),
            Notification.read_at.isnot(None),
        )
    ).all()

    seen_map: dict[int, list[SeenUser]] = {}
    for row in read_notifications:
        name = row.nickname or " ".join(p for p in (row.first_name, row.last_name) if p).strip() or row.username
        seen_map.setdefault(row.message_id, []).append(
            SeenUser(
                user_id=row.user_id,
                name=name,
                username=row.username,
                avatar_url=row.avatar_url,
                read_at=_to_utc(row.read_at),
            )
        )

    other_members = db.scalars(
        select(User)
        .join(Membership, Membership.user_id == User.id)
        .where(
            Membership.group_id == group_id,
            Membership.status == "active",
            Membership.user_id != current_user_id,
        )
    ).all()

    online_ws_ids = set()
    try:
        online_ws_ids = set(manager.get_online_user_ids_in_group(group_id))
    except Exception:
        pass

    now = datetime.now(timezone.utc)
    has_online_other_member = any(
        m.id in online_ws_ids or (
            m.last_seen_at and ((now - _to_utc(m.last_seen_at)).total_seconds() < 45)
        )
        for m in other_members
    )

    result = {}
    for m in messages:
        seen_users = seen_map.get(m.id, [])
        if seen_users or getattr(m, "delivery_status", "sent") == "seen":
            result[m.id] = ("seen", seen_users)
            continue

        if not other_members:
            result[m.id] = ("sent", [])
            continue

        if has_online_other_member or getattr(m, "delivery_status", "sent") == "delivered":
            result[m.id] = ("delivered", [])
            continue

        m_created = _to_utc(m.created_at)
        was_delivered = any(
            m_user.last_seen_at and (_to_utc(m_user.last_seen_at) >= m_created)
            for m_user in other_members
        )

        if was_delivered:
            result[m.id] = ("delivered", [])
        else:
            result[m.id] = ("sent", [])

    return result


def _format_message_response(
    message: Message,
    current_user_id: int,
    db: Session,
    group_id: int,
    status_override: str | None = None,
    seen_users_override: list[SeenUser] | None = None,
    nicknames: dict[int, str] | None = None,
) -> MessageResponse:
    is_anon = message.is_anonymous
    is_own = (message.sender_id == current_user_id)
    if is_anon:
        sender_id = message.sender_id if is_own else 0
        sender_name = "Anonymous"
        sender_username = "anonymous"
        sender_avatar_url = None
    else:
        sender_id = message.sender_id
        if nicknames and message.sender_id in nicknames:
            sender_name = nicknames[message.sender_id]
        else:
            sender_name = _display_name(message.sender) if message.sender else "Unknown"
        sender_username = message.sender.username if message.sender else "user"
        sender_avatar_url = message.sender.avatar_url if message.sender else None

    reply_summary = None
    if message.reply_to_id:
        reply_msg = message.reply_to or db.get(Message, message.reply_to_id)
        if reply_msg:
            r_sender = reply_msg.sender
            r_name = "Anonymous" if reply_msg.is_anonymous else (_display_name(r_sender) if r_sender else "User")
            r_username = "anonymous" if reply_msg.is_anonymous else (r_sender.username if r_sender else "user")
            reply_summary = ReplySummary(
                id=reply_msg.id,
                sender_name=r_name,
                sender_username=r_username,
                body=reply_msg.body,
                message_type=reply_msg.message_type,
                image_url=reply_msg.image_url,
            )

    reactions = {}
    if message.reactions_json:
        try:
            reactions = json.loads(message.reactions_json)
        except Exception:
            reactions = {}

    return MessageResponse(
        id=message.id,
        group_id=message.group_id,
        sender_id=sender_id,
        sender_name=sender_name,
        sender_username=sender_username,
        sender_avatar_url=sender_avatar_url,
        client_msg_id=message.client_msg_id,
        reply_to_id=message.reply_to_id,
        reply_to=reply_summary,
        message_type=message.message_type,
        body=message.body,
        image_url=message.image_url,
        file_url=message.file_url,
        file_name=message.file_name,
        file_size=message.file_size,
        file_type=message.file_type,
        voice_duration=message.voice_duration,
        location_lat=message.location_lat,
        location_lng=message.location_lng,
        location_name=message.location_name,
        is_anonymous=is_anon,
        is_edited=getattr(message, "is_edited", False),
        edited_at=getattr(message, "edited_at", None),
        is_pinned=getattr(message, "is_pinned", False),
        is_forwarded=getattr(message, "is_forwarded", False),
        is_e2ee=False,  # no message is end-to-end encrypted yet; older rows were mislabelled True
        e2ee_ciphertext=message.e2ee_ciphertext,
        e2ee_iv=message.e2ee_iv,
        e2ee_key_id=message.e2ee_key_id,
        disappearing_at=message.disappearing_at,
        delivery_status=getattr(message, "delivery_status", "sent"),
        reactions=reactions,
        created_at=message.created_at,
        status=status_override or getattr(message, "delivery_status", "sent"),
        seen_by=seen_users_override or [],
    )


@router.get("/{group_id}/messages", response_model=list[MessageResponse])
def list_messages(
    group_id: int,
    limit: int = Query(default=60, ge=1, le=100),
    before_id: int | None = Query(default=None, gt=0),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> list[MessageResponse]:
    active_membership(db, group_id, user.id)

    cache_key = make_key("messages", group_id, cache.generation(f"messages:{group_id}"), limit, before_id or "latest", user.id)
    cached_data = cache.get_json(cache_key)
    if cached_data is not None:
        try:
            return [MessageResponse.model_validate(item) for item in cached_data]
        except Exception:
            pass

    now = datetime.now(timezone.utc)
    query = select(Message).where(
        Message.group_id == group_id,
        or_(Message.disappearing_at.is_(None), Message.disappearing_at > now),
    )
    if before_id is not None:
        query = query.where(Message.id < before_id)
    query = query.order_by(Message.id.desc()).limit(limit)
    messages = list(db.scalars(query).all())
    messages.reverse()

    status_map = _compute_message_statuses(db, group_id, messages, user.id)

    memberships = db.scalars(
        select(Membership).where(
            Membership.group_id == group_id,
            Membership.nickname.isnot(None),
        )
    ).all()
    nicknames = {m.user_id: m.nickname for m in memberships if m.nickname}

    response_items = [
        _format_message_response(
            m,
            user.id,
            db,
            group_id,
            status_override=status_map.get(m.id, ("sent", []))[0],
            seen_users_override=status_map.get(m.id, ("sent", []))[1],
            nicknames=nicknames,
        )
        for m in messages
    ]

    cache.set_json(cache_key, [item.model_dump(mode="json") for item in response_items], ex=15)
    return response_items


@router.post("/{group_id}/upload-attachment", dependencies=[Depends(upload_limit)])
def upload_attachment(
    group_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict[str, Any]:
    active_membership(db, group_id, user.id)
    orig_name = (file.filename or "attachment")[:256]
    ext = Path(orig_name).suffix.lower()
    file_type = ATTACHMENT_EXTENSIONS.get(ext)
    if file_type is None:
        raise HTTPException(status_code=400, detail="This file type is not supported.")
    contents = read_upload_limited_sync(file, MAX_ATTACHMENT_SIZE)
    if not contents:
        raise HTTPException(status_code=400, detail="The file is empty.")
    filename = f"{secrets.token_hex(16)}{ext}"
    dest = ATTACHMENTS_DIR / filename
    save_upload(dest, contents)

    return {
        "file_url": f"/uploads/attachments/{filename}",
        "file_name": orig_name,
        "file_size": len(contents),
        "file_type": file_type,
    }


@router.post("/{group_id}/upload-image", dependencies=[Depends(upload_limit)])
def upload_group_image(
    group_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict[str, str]:
    active_membership(db, group_id, user.id)
    contents = read_upload_limited_sync(file, MAX_IMAGE_SIZE)
    ext = validate_image_file(contents, file.content_type or "")
    filename = f"{secrets.token_hex(16)}{ext}"
    dest = MESSAGES_DIR / filename
    save_upload(dest, contents)

    return {"image_url": f"/uploads/messages/{filename}"}


@router.post("/{group_id}/messages", response_model=MessageResponse, status_code=status.HTTP_201_CREATED, dependencies=[Depends(message_limit)])
def create_message(
    group_id: int,
    payload: MessageCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> MessageResponse:
    membership = active_membership(db, group_id, user.id)

    # Engineering Rule #5: Duplicate message prevention (Idempotency Key client_msg_id)
    if payload.client_msg_id:
        existing = db.scalar(
            select(Message).where(
                Message.group_id == group_id,
                Message.client_msg_id == payload.client_msg_id,
            )
        )
        if existing:
            status_map = _compute_message_statuses(db, group_id, [existing], user.id)
            msg_status, seen_users = status_map.get(existing.id, ("sent", []))
            return _format_message_response(
                existing, user.id, db, group_id, status_override=msg_status, seen_users_override=seen_users
            )

    # Media URLs must be files this server issued; arbitrary paths let users point at (and later delete)
    # other people's uploads.
    if payload.image_url and not is_issued_upload_url(payload.image_url, "messages"):
        raise HTTPException(status_code=400, detail="Invalid image. Upload it again and retry.")
    if payload.file_url and not is_issued_upload_url(payload.file_url, "attachments"):
        raise HTTPException(status_code=400, detail="Invalid attachment. Upload it again and retry.")

    if payload.reply_to_id is not None:
        reply_target = db.scalar(
            select(Message.id).where(Message.id == payload.reply_to_id, Message.group_id == group_id)
        )
        if reply_target is None:
            raise HTTPException(status_code=400, detail="The message you are replying to is not in this chat.")

    now_dt = datetime.now(timezone.utc)
    user.last_seen_at = now_dt

    group_obj = db.get(Group, group_id)
    if group_obj is not None and group_obj.group_type == "direct":
        peer_id = db.scalar(
            select(Membership.user_id).where(
                Membership.group_id == group_id, Membership.user_id != user.id, Membership.status == "active"
            )
        )
        if peer_id is not None and is_blocked_between(db, user.id, peer_id):
            raise HTTPException(status_code=403, detail="You can't message this person.")

    # Check disappearing messages timer
    disappearing_at = None
    if group_obj and getattr(group_obj, "disappearing_timer", 0) > 0:
        disappearing_at = now_dt + timedelta(seconds=group_obj.disappearing_timer)

    message = Message(
        group_id=group_id,
        sender_id=user.id,
        client_msg_id=payload.client_msg_id,
        reply_to_id=payload.reply_to_id,
        message_type=payload.message_type or "text",
        body=payload.body,
        image_url=payload.image_url,
        file_url=payload.file_url,
        file_name=payload.file_name,
        file_size=payload.file_size,
        file_type=payload.file_type,
        voice_duration=payload.voice_duration,
        location_lat=payload.location_lat,
        location_lng=payload.location_lng,
        location_name=payload.location_name,
        is_anonymous=payload.is_anonymous,
        is_forwarded=payload.is_forwarded,
        is_e2ee=False,
        e2ee_ciphertext=payload.e2ee_ciphertext,
        e2ee_iv=payload.e2ee_iv,
        e2ee_key_id=payload.e2ee_key_id,
        disappearing_at=disappearing_at,
        delivery_status="sent",
    )
    db.add(message)
    db.flush()

    recipient_ids = db.scalars(
        select(Membership.user_id).where(
            Membership.group_id == group_id,
            Membership.status == "active",
            Membership.user_id != user.id,
        )
    ).all()

    # Mentions extraction
    mentioned_user_ids = set()
    if payload.body:
        raw_mentions = {m.lower() for m in re.findall(r"@([a-zA-Z0-9_.-]+)", payload.body)}
        if raw_mentions:
            mentioned_user_ids = set(
                db.scalars(
                    select(User.id)
                    .join(Membership, Membership.user_id == User.id)
                    .where(
                        Membership.group_id == group_id,
                        Membership.status == "active",
                        func.lower(User.username).in_(raw_mentions),
                        User.id != user.id,
                    )
                ).all()
            )

    db.add_all(
        [
            Notification(
                user_id=recipient_id,
                group_id=group_id,
                actor_id=user.id,
                message_id=message.id,
                notification_type="mention" if recipient_id in mentioned_user_ids else "message",
            )
            for recipient_id in recipient_ids
        ]
    )
    db.commit()
    db.refresh(message)

    status_map = _compute_message_statuses(db, group_id, [message], user.id)
    msg_status, seen_users = status_map.get(message.id, ("sent", []))

    response = _format_message_response(
        message, user.id, db, group_id, status_override=msg_status, seen_users_override=seen_users
    )

    # Built for a neutral viewer (id 0) so an anonymous sender's real id never reaches other members.
    broadcast = _format_message_response(
        message, 0, db, group_id, status_override=msg_status, seen_users_override=seen_users
    )
    manager.broadcast_threadsafe(group_id, {
        "type": "new_message",
        "message": broadcast.model_dump(mode="json"),
    })
    manager.broadcast_threadsafe(group_id, {
        "type": "typing",
        "user_id": user.id if not message.is_anonymous else 0,
        "is_typing": False,
    })

    invalidate_group_messages(group_id)
    return response


@router.post("/{group_id}/messages/{message_id}/react")
def react_to_message(
    group_id: int,
    message_id: int,
    payload: MessageReactionRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    active_membership(db, group_id, user.id)
    message = db.scalar(select(Message).where(Message.id == message_id, Message.group_id == group_id))
    if not message:
        raise HTTPException(status_code=404, detail="Message not found")

    reactions = {}
    if message.reactions_json:
        try:
            reactions = json.loads(message.reactions_json)
        except Exception:
            reactions = {}

    user_key = str(user.id)
    if reactions.get(user_key) == payload.emoji:
        del reactions[user_key]
    else:
        reactions[user_key] = payload.emoji

    message.reactions_json = json.dumps(reactions)
    db.commit()

    manager.broadcast_threadsafe(group_id, {
        "type": "message_reaction",
        "message_id": message_id,
        "group_id": group_id,
        "user_id": user.id,
        "reactions": reactions,
    })
    invalidate_group_messages(group_id)
    return {"status": "ok", "reactions": reactions}


@router.post("/{group_id}/messages/{message_id}/pin")
def pin_message(
    group_id: int,
    message_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    chat_settings_membership(db, group_id, user.id)
    message = db.scalar(select(Message).where(Message.id == message_id, Message.group_id == group_id))
    if not message:
        raise HTTPException(status_code=404, detail="Message not found")

    group = db.get(Group, group_id)
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")

    message.is_pinned = True
    group.pinned_message_id = message.id
    db.commit()

    manager.broadcast_threadsafe(group_id, {
        "type": "message_pinned",
        "group_id": group_id,
        "message_id": message.id,
        "pinned_body": message.body or "Media attachment",
    })
    invalidate_group_messages(group_id)
    return {"status": "pinned", "message_id": message_id}


@router.delete("/{group_id}/messages/{message_id}/pin")
def unpin_message(
    group_id: int,
    message_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    chat_settings_membership(db, group_id, user.id)
    message = db.scalar(select(Message).where(Message.id == message_id, Message.group_id == group_id))
    if message:
        message.is_pinned = False
    group = db.get(Group, group_id)
    if group and group.pinned_message_id == message_id:
        group.pinned_message_id = None
    db.commit()

    manager.broadcast_threadsafe(group_id, {
        "type": "message_unpinned",
        "group_id": group_id,
        "message_id": message_id,
    })
    invalidate_group_messages(group_id)
    return {"status": "unpinned"}


@router.post("/{group_id}/messages/{message_id}/forward")
def forward_message(
    group_id: int,
    message_id: int,
    payload: ForwardMessageRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    active_membership(db, group_id, user.id)
    orig_msg = db.scalar(select(Message).where(Message.id == message_id, Message.group_id == group_id))
    if not orig_msg:
        raise HTTPException(status_code=404, detail="Message not found")

    # Only chats the user is an active member of; others are skipped (and reported) rather than
    # raising halfway through. Everything is saved first, then announced, so clients never see a
    # message that was rolled back.
    target_ids = list(dict.fromkeys(payload.target_group_ids))
    allowed = set(
        db.scalars(
            select(Membership.group_id).where(
                Membership.user_id == user.id,
                Membership.status == "active",
                Membership.group_id.in_(target_ids),
            )
        ).all()
    ) if target_ids else set()

    forwarded: list[Message] = []
    for tgt_id in target_ids:
        if tgt_id not in allowed:
            continue
        fwd = Message(
            group_id=tgt_id,
            sender_id=user.id,
            message_type=orig_msg.message_type,
            body=orig_msg.body,
            image_url=orig_msg.image_url,
            file_url=orig_msg.file_url,
            file_name=orig_msg.file_name,
            file_size=orig_msg.file_size,
            file_type=orig_msg.file_type,
            voice_duration=orig_msg.voice_duration,
            is_forwarded=True,
            is_e2ee=False,
            delivery_status="sent",
        )
        db.add(fwd)
        forwarded.append(fwd)
    db.commit()

    for fwd in forwarded:
        db.refresh(fwd)
        resp = _format_message_response(fwd, 0, db, fwd.group_id)
        manager.broadcast_threadsafe(fwd.group_id, {"type": "new_message", "message": resp.model_dump(mode="json")})
        invalidate_group_messages(fwd.group_id)

    forwarded_ids = [f.id for f in forwarded]
    skipped = [gid for gid in target_ids if gid not in allowed]
    return {"status": "forwarded", "forwarded_count": len(forwarded_ids), "skipped_group_ids": skipped}


@router.post("/{group_id}/messages/{message_id}/ack")
def acknowledge_delivery(
    group_id: int,
    message_id: int,
    delivery_status: str = Query(default="delivered", pattern="^(delivered|seen)$"),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    active_membership(db, group_id, user.id)
    message = db.scalar(select(Message).where(Message.id == message_id, Message.group_id == group_id))
    if message:
        if delivery_status == "seen" or (delivery_status == "delivered" and message.delivery_status != "seen"):
            message.delivery_status = delivery_status
            db.commit()

        manager.broadcast_threadsafe(group_id, {
            "type": "message_ack",
            "message_id": message_id,
            "group_id": group_id,
            "delivery_status": delivery_status,
            "user_id": user.id,
        })
    return {"status": "ok"}


@router.patch("/{group_id}/disappearing")
def update_disappearing_timer(
    group_id: int,
    timer_seconds: int = Query(ge=0, le=7 * 24 * 3600),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    chat_settings_membership(db, group_id, user.id)
    group = db.get(Group, group_id)
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")

    group.disappearing_timer = timer_seconds
    db.commit()
    return {"status": "ok", "disappearing_timer": timer_seconds}


@router.post("/{group_id}/archive")
def toggle_archive_chat(
    group_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    active_membership(db, group_id, user.id)
    group = db.get(Group, group_id)
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")

    archived_users = []
    if group.is_archived_by:
        try:
            archived_users = json.loads(group.is_archived_by)
        except Exception:
            archived_users = []

    if user.id in archived_users:
        archived_users.remove(user.id)
        is_archived = False
    else:
        archived_users.append(user.id)
        is_archived = True

    group.is_archived_by = json.dumps(archived_users)
    db.commit()
    invalidate_groups_cache(user.id)
    return {"status": "ok", "is_archived": is_archived}


@router.post("/{group_id}/mute")
def toggle_mute_chat(
    group_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    active_membership(db, group_id, user.id)
    group = db.get(Group, group_id)
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")

    muted_users = []
    if group.is_muted_by:
        try:
            muted_users = json.loads(group.is_muted_by)
        except Exception:
            muted_users = []

    if user.id in muted_users:
        muted_users.remove(user.id)
        is_muted = False
    else:
        muted_users.append(user.id)
        is_muted = True

    group.is_muted_by = json.dumps(muted_users)
    db.commit()
    invalidate_groups_cache(user.id)
    return {"status": "ok", "is_muted": is_muted}


@router.delete("/{group_id}/messages/{message_id}")
def delete_message(
    group_id: int,
    message_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict[str, object]:
    membership = active_membership(db, group_id, user.id)
    message = db.scalar(
        select(Message).where(Message.id == message_id, Message.group_id == group_id)
    )
    if message is None:
        raise HTTPException(status_code=404, detail="Message not found")

    is_sender = (message.sender_id == user.id)
    is_admin = (membership.role == "admin" or (message.group and message.group.owner_id == user.id))
    if not is_sender and not is_admin:
        raise HTTPException(
            status_code=403,
            detail="You can only delete messages that you sent",
        )

    image_url, file_url = message.image_url, message.file_url
    db.delete(message)
    db.commit()

    # Forwarded copies (and any other message) may share the same file: delete it only when unused.
    if image_url and not db.scalar(select(Message.id).where(Message.image_url == image_url).limit(1)):
        safe_delete_upload_file(MESSAGES_DIR, image_url, "/uploads/messages/")
    if file_url and not db.scalar(select(Message.id).where(Message.file_url == file_url).limit(1)):
        safe_delete_upload_file(ATTACHMENTS_DIR, file_url, "/uploads/attachments/")

    manager.broadcast_threadsafe(
        group_id,
        {
            "type": "delete_message",
            "message_id": message_id,
            "group_id": group_id,
        },
    )

    invalidate_group_messages(group_id)
    return {"status": "deleted", "message_id": message_id}


EDIT_WINDOW_MINUTES = 15


@router.patch("/{group_id}/messages/{message_id}", response_model=MessageResponse)
def edit_message(
    group_id: int,
    message_id: int,
    payload: MessageUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> MessageResponse:
    membership = active_membership(db, group_id, user.id)
    message = db.scalar(
        select(Message).where(Message.id == message_id, Message.group_id == group_id)
    )
    if message is None:
        raise HTTPException(status_code=404, detail="Message not found")

    if message.sender_id != user.id:
        raise HTTPException(
            status_code=403,
            detail="You can only edit messages that you sent",
        )

    if message.message_type != "text":
        raise HTTPException(
            status_code=400,
            detail="Only text messages can be edited",
        )

    created_utc = _to_utc(message.created_at)
    now_utc = datetime.now(timezone.utc)
    if (now_utc - created_utc).total_seconds() > EDIT_WINDOW_MINUTES * 60:
        raise HTTPException(
            status_code=400,
            detail=f"Messages can only be edited within {EDIT_WINDOW_MINUTES} minutes of sending.",
        )

    message.body = payload.body
    message.is_edited = True
    message.edited_at = now_utc
    db.commit()
    db.refresh(message)

    status_map = _compute_message_statuses(db, group_id, [message], user.id)
    msg_status, seen_users = status_map.get(message.id, ("sent", []))

    response = _format_message_response(
        message, user.id, db, group_id, status_override=msg_status, seen_users_override=seen_users
    )

    manager.broadcast_threadsafe(
        group_id,
        {
            "type": "edit_message",
            "message_id": message.id,
            "group_id": group_id,
            "body": message.body,
            "is_edited": True,
            "edited_at": message.edited_at.isoformat() if message.edited_at else "",
        },
    )

    invalidate_group_messages(group_id)
    return response


def _get_user_from_token(token: str, db: Session) -> User | None:
    return user_from_token(db, token)


def _ws_authorize(token: str, group_id: int) -> dict[str, Any] | None:
    with SessionLocal() as db:
        user = _get_user_from_token(token, db)
        if user is None:
            return None
        membership = db.scalar(
            select(Membership).where(
                Membership.group_id == group_id,
                Membership.user_id == user.id,
                Membership.status == "active",
            )
        )
        if membership is None:
            return None
        user.last_seen_at = datetime.now(timezone.utc)
        db.commit()
        return {
            "user_id": user.id,
            "username": user.username,
            "name": membership.nickname or _display_name(user),
            "avatar_url": user.avatar_url,
        }


def _ws_mark_read(user_id: int, group_id: int, read_now: datetime) -> None:
    with SessionLocal() as db:
        db.execute(
            update(Notification)
            .where(
                Notification.user_id == user_id,
                Notification.group_id == group_id,
                Notification.notification_type.in_(["message", "mention"]),
                Notification.read_at.is_(None),
            )
            .values(read_at=read_now)
        )
        db.commit()


def _ws_ack(msg_id: int, group_id: int, ack_status: str) -> None:
    with SessionLocal() as db:
        msg = db.scalar(select(Message).where(Message.id == msg_id, Message.group_id == group_id))
        if msg and (ack_status == "seen" or msg.delivery_status != "seen"):
            msg.delivery_status = ack_status
            db.commit()


def _ws_touch_last_seen(user_id: int, when: datetime) -> None:
    with SessionLocal() as db:
        u = db.get(User, user_id)
        if u:
            u.last_seen_at = when
            db.commit()


@router.websocket("/{group_id}/ws")
async def group_websocket(
    websocket: WebSocket,
    group_id: int,
    token: str | None = Query(default=None),
):
    # Web clients pass ?token=; native clients omit it and send {"type": "auth", "token": ...} first.
    if token is None:
        token = await read_first_message_token(websocket)
        if token is None:
            return
    # Database work runs in a worker thread so it never blocks the event loop serving every socket.
    user_info = await asyncio.to_thread(_ws_authorize, token, group_id)
    if user_info is None:
        await close_policy_violation(websocket)
        return

    await manager.connect(websocket, group_id, user_info)

    # Send current online users in this group to the connecting client
    await websocket.send_json({
        "type": "presence_state",
        "online_user_ids": manager.get_online_user_ids_in_group(group_id),
    })

    # Broadcast presence
    await manager.broadcast_to_group(
        group_id,
        {
            "type": "presence",
            "user_id": user_info["user_id"],
            "is_online": True,
        },
        exclude=websocket,
    )

    # Broadcast message delivery
    await manager.broadcast_to_group(
        group_id,
        {
            "type": "messages_delivered",
            "user_id": user_info["user_id"],
        },
        exclude=websocket,
    )

    try:
        while True:
            data = await websocket.receive_json()
            event_type = data.get("type")

            if event_type == "typing":
                is_typing = bool(data.get("is_typing", False))
                is_anon = bool(data.get("is_anonymous", False))
                await manager.broadcast_to_group(
                    group_id,
                    {
                        "type": "typing",
                        "user_id": 0 if is_anon else user_info["user_id"],
                        "name": "Anonymous" if is_anon else user_info["name"],
                        "avatar_url": None if is_anon else user_info["avatar_url"],
                        "is_typing": is_typing,
                        "is_anonymous": is_anon,
                    },
                    exclude=websocket,
                )

            elif event_type == "mark_read":
                read_now = datetime.now(timezone.utc)
                await asyncio.to_thread(_ws_mark_read, user_info["user_id"], group_id, read_now)
                await manager.broadcast_to_group(
                    group_id,
                    {
                        "type": "messages_read",
                        "user_id": user_info["user_id"],
                        "name": user_info["name"],
                        "username": user_info["username"],
                        "avatar_url": user_info["avatar_url"],
                        "read_at": read_now.isoformat(),
                    },
                    exclude=websocket,
                )

            elif event_type == "ack":
                # Message delivery/seen ACK pipeline
                msg_id = data.get("message_id")
                ack_status = data.get("status", "delivered")
                # Ignore malformed frames instead of passing arbitrary values to the database.
                if isinstance(msg_id, int) and not isinstance(msg_id, bool) and ack_status in ("delivered", "seen"):
                    await asyncio.to_thread(_ws_ack, msg_id, group_id, ack_status)
                    await manager.broadcast_to_group(
                        group_id,
                        {
                            "type": "message_ack",
                            "message_id": msg_id,
                            "group_id": group_id,
                            "delivery_status": ack_status,
                            "user_id": user_info["user_id"],
                        },
                    )

            elif event_type == "call_signal":
                # WebRTC P2P audio/video signal relay
                await manager.broadcast_to_group(
                    group_id,
                    {
                        "type": "call_signal",
                        "call_id": data.get("call_id"),
                        "sender_id": user_info["user_id"],
                        "signal_type": data.get("signal_type"),
                        "payload": data.get("payload", {}),
                    },
                    exclude=websocket,
                )

    except WebSocketDisconnect:
        _, is_completely_offline = manager.disconnect(websocket, group_id)
        disconnect_now = datetime.now(timezone.utc)
        if is_completely_offline:
            try:
                await asyncio.to_thread(_ws_touch_last_seen, user_info["user_id"], disconnect_now)
            except Exception:
                pass

        await manager.broadcast_to_group(
            group_id,
            {
                "type": "typing",
                "user_id": user_info["user_id"],
                "is_typing": False,
            },
        )
        await manager.broadcast_to_group(
            group_id,
            {
                "type": "presence",
                "user_id": user_info["user_id"],
                "is_online": not is_completely_offline,
                "last_seen_at": disconnect_now.isoformat(),
            },
        )
    except Exception:
        manager.disconnect(websocket, group_id)
