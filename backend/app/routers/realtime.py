from datetime import datetime, timezone

from fastapi import APIRouter, Query, WebSocket, WebSocketDisconnect, status
from jose import JWTError, jwt

from app.core.config import settings
from app.core.security import ALGORITHM
from app.core.ws_manager import user_channels
from app.db.session import SessionLocal
from app.models.user import User

router = APIRouter()


@router.websocket("/ws")
async def user_socket(websocket: WebSocket, token: str = Query(...)) -> None:
    try:
        payload = jwt.decode(token, settings.jwt_secret_key, algorithms=[ALGORITHM])
        user_id = int(payload["sub"])
    except (JWTError, KeyError, ValueError):
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    with SessionLocal() as db:
        user = db.get(User, user_id)
        if user is None:
            await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
            return
        user.last_seen_at = datetime.now(timezone.utc)
        db.commit()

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
