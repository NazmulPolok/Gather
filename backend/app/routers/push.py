from datetime import datetime, timezone

from fastapi import APIRouter, Depends
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.db.session import get_db
from app.models.push import PushToken
from app.models.user import User
from app.schemas.push import PushTokenRegister, PushTokenUnregister

router = APIRouter(prefix="/api/push", tags=["push"])


@router.post("/tokens")
def register_push_token(
    payload: PushTokenRegister,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict[str, str]:
    """Register (or refresh) this device's token. A token moves to whoever signs in on the device last."""
    now = datetime.now(timezone.utc)
    row = db.scalar(select(PushToken).where(PushToken.token == payload.token))
    if row is None:
        db.add(
            PushToken(
                user_id=user.id,
                token=payload.token,
                platform=payload.platform,
                device_name=payload.device_name,
                app_version=payload.app_version,
            )
        )
    else:
        row.user_id = user.id
        row.platform = payload.platform
        row.device_name = payload.device_name
        row.app_version = payload.app_version
        row.last_seen_at = now
        row.disabled_at = None
    db.commit()
    return {"status": "registered"}


@router.delete("/tokens")
def unregister_push_token(
    payload: PushTokenUnregister,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict[str, str]:
    """Only removes the caller's own token, so one account cannot unregister another's device."""
    db.execute(delete(PushToken).where(PushToken.token == payload.token, PushToken.user_id == user.id))
    db.commit()
    return {"status": "unregistered"}
