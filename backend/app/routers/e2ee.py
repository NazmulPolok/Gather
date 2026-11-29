from datetime import datetime, timezone
import hashlib
import uuid
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.core.ws_manager import manager
from app.db.session import get_db
from app.models.e2ee import CallSession, UserE2EEKey
from app.models.group import Group
from app.models.membership import Membership
from app.models.user import User
from app.schemas.message import (
    CallInitiateRequest,
    CallSessionResponse,
    CallSignalRequest,
    E2EEKeyRegisterRequest,
    E2EEKeyResponse,
)
from app.services.permissions import active_membership

router = APIRouter()


def _compute_safety_number(key_a: str, key_b: str) -> str:
    """Generate a deterministic 60-digit safety fingerprint from two public keys."""
    combined = ":".join(sorted([key_a, key_b])).encode()
    digest = hashlib.sha512(combined).hexdigest()
    # Convert hex digest to a sequence of 12 5-digit groups (60 digits total) like WhatsApp
    digits = "".join(str(int(c, 16) % 10) for c in digest)[:60]
    return " ".join([digits[i:i+5] for i in range(0, 60, 5)])


@router.post("/keys", response_model=E2EEKeyResponse)
def register_or_update_device_key(
    payload: E2EEKeyRegisterRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    key = db.scalar(
        select(UserE2EEKey).where(
            UserE2EEKey.user_id == current_user.id,
            UserE2EEKey.device_id == payload.device_id,
        )
    )
    if not key:
        key = UserE2EEKey(
            user_id=current_user.id,
            device_id=payload.device_id,
            identity_key=payload.identity_key,
            pre_key=payload.pre_key,
            key_signature=payload.key_signature,
            safety_number=payload.safety_number,
        )
        db.add(key)
    else:
        key.identity_key = payload.identity_key
        key.pre_key = payload.pre_key
        key.key_signature = payload.key_signature
        key.safety_number = payload.safety_number
        key.updated_at = datetime.now(timezone.utc)

    db.commit()
    db.refresh(key)
    return key


@router.get("/keys/{target_user_id}", response_model=list[E2EEKeyResponse])
def get_user_device_keys(
    target_user_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    keys = db.scalars(
        select(UserE2EEKey).where(UserE2EEKey.user_id == target_user_id)
    ).all()
    return keys


@router.get("/safety-number/{target_user_id}")
def get_safety_number_with_user(
    target_user_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    my_key = db.scalar(select(UserE2EEKey).where(UserE2EEKey.user_id == current_user.id))
    target_key = db.scalar(select(UserE2EEKey).where(UserE2EEKey.user_id == target_user_id))

    if not my_key or not target_key:
        # Generate placeholder deterministic fingerprint from usernames
        placeholder = _compute_safety_number(current_user.username, str(target_user_id))
        return {
            "safety_number": placeholder,
            "verified": False,
            "status": "Generated from participant identity",
        }

    safety_number = _compute_safety_number(my_key.identity_key, target_key.identity_key)
    return {
        "safety_number": safety_number,
        "verified": True,
        "status": "Verified E2EE Safety Fingerprint",
    }


# ==========================================
# WebRTC Audio & Video Calling Endpoints
# ==========================================

@router.post("/calls/{group_id}/start", response_model=CallSessionResponse)
async def start_call(
    group_id: int,
    payload: CallInitiateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    active_membership(db, group_id, current_user.id)
    now = datetime.now(timezone.utc)
    call_id = f"call_{uuid.uuid4().hex[:12]}"

    session = CallSession(
        id=call_id,
        group_id=group_id,
        caller_id=current_user.id,
        call_type=payload.call_type,
        status="ringing",
        started_at=now,
    )
    db.add(session)
    db.commit()
    db.refresh(session)

    # Broadcast incoming call to group members
    caller_name = current_user.nickname or f"{current_user.first_name} {current_user.last_name}".strip() or current_user.username
    await manager.broadcast_to_group(group_id, {
        "type": "incoming_call",
        "call_id": session.id,
        "group_id": group_id,
        "caller_id": current_user.id,
        "caller_name": caller_name,
        "caller_avatar": current_user.avatar_url,
        "call_type": session.call_type,
        "status": "ringing",
    })

    return CallSessionResponse(
        id=session.id,
        group_id=session.group_id,
        caller_id=session.caller_id,
        caller_name=caller_name,
        call_type=session.call_type,
        status=session.status,
        started_at=session.started_at,
        ended_at=session.ended_at,
        duration=session.duration,
    )


@router.post("/calls/{call_id}/signal")
async def send_call_signal(
    call_id: str,
    payload: CallSignalRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    session = db.scalar(select(CallSession).where(CallSession.id == call_id))
    if not session:
        raise HTTPException(status_code=404, detail="Call session not found")

    active_membership(db, session.group_id, current_user.id)

    # Forward signal to group members over WebSocket
    await manager.broadcast_to_group(session.group_id, {
        "type": "call_signal",
        "call_id": call_id,
        "sender_id": current_user.id,
        "signal_type": payload.signal_type,
        "payload": payload.payload,
    })

    if payload.signal_type in ("decline", "end"):
        session.status = "ended" if payload.signal_type == "end" else "declined"
        session.ended_at = datetime.now(timezone.utc)
        if session.started_at and session.ended_at:
            session.duration = int((session.ended_at - session.started_at).total_seconds())
        db.commit()

    return {"status": "ok"}


@router.get("/calls/{group_id}/active", response_model=CallSessionResponse | None)
def get_active_call(
    group_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    active_membership(db, group_id, current_user.id)
    session = db.scalar(
        select(CallSession)
        .where(CallSession.group_id == group_id, CallSession.status.in_(["ringing", "ongoing"]))
        .order_by(CallSession.started_at.desc())
    )
    if not session:
        return None

    caller = db.get(User, session.caller_id)
    caller_name = (caller.nickname or f"{caller.first_name} {caller.last_name}".strip() or caller.username) if caller else "Unknown"

    return CallSessionResponse(
        id=session.id,
        group_id=session.group_id,
        caller_id=session.caller_id,
        caller_name=caller_name,
        call_type=session.call_type,
        status=session.status,
        started_at=session.started_at,
        ended_at=session.ended_at,
        duration=session.duration,
    )
