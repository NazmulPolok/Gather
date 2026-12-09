import asyncio
from datetime import datetime, timezone

from fastapi import APIRouter, Query, WebSocket, WebSocketDisconnect
from app.core.security import user_from_token
from app.core.ws_auth import close_policy_violation, read_first_message_token
from app.core.ws_manager import user_channels
from app.db.session import SessionLocal

router = APIRouter()


def _authorize(token: str) -> int | None:
    """Runs in a worker thread: resolve the token and record presence."""
    with SessionLocal() as db:
        user = user_from_token(db, token)
        if user is None:
            return None
        user.last_seen_at = datetime.now(timezone.utc)
        db.commit()
        return user.id


@router.websocket("/ws")
async def user_socket(websocket: WebSocket, token: str | None = Query(default=None)) -> None:
    # Web clients pass ?token=; native clients omit it and send {"type": "auth", "token": ...} first.
    if token is None:
        token = await read_first_message_token(websocket)
        if token is None:
            return
    user_id = await asyncio.to_thread(_authorize, token)
    if user_id is None:
        await close_policy_violation(websocket)
        return

    await user_channels.connect(websocket, user_id)
    await websocket.send_json({"type": "hello"})
    try:
        while True:
            data = await websocket.receive_json()
            if data.get("type") == "ping":
                await websocket.send_json({"type": "pong"})
    except (WebSocketDisconnect, ValueError):
        pass
    except Exception:
        pass
    finally:
        user_channels.disconnect(websocket, user_id)
