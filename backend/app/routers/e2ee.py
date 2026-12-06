from datetime import datetime, timezone
import uuid
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.core.ws_manager import manager
from app.db.session import get_db
from app.models.e2ee import CallSession
from app.models.user import User
from app.schemas.message import (
    CallInitiateRequest,
    CallSessionResponse,
    CallSignalRequest,
)
from app.services.permissions import active_membership

router = APIRouter()


# Device-key registration and server-computed "verified" safety numbers were removed:
# a server cannot vouch for end-to-end keys, and no client encrypts messages yet.
# Reintroduce key endpoints together with a real client-side protocol (e.g. X3DH/Double Ratchet).


# ==========================================
# WebRTC Audio & Video Calling Endpoints
# ==========================================

@router.post("/calls/{group_id}/start", response_model=CallSessionResponse)
def start_call(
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
    manager.broadcast_threadsafe(group_id, {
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
def send_call_signal(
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
    manager.broadcast_threadsafe(session.group_id, {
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
