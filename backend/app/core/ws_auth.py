"""First-message WebSocket authentication.

Browsers cannot set headers on a WebSocket, so the web app still passes the JWT in the query string
(which ends up in proxy and access logs). Native clients send it as the first frame instead:
``{"type": "auth", "token": "<jwt>"}``. The socket is accepted, the frame must arrive within
``AUTH_TIMEOUT_SECONDS``, and anything else closes it with 1008 (policy violation).
"""
import asyncio

from fastapi import WebSocket, WebSocketDisconnect, status

AUTH_TIMEOUT_SECONDS = 5.0


async def close_policy_violation(websocket: WebSocket) -> None:
    try:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
    except RuntimeError:
        pass  # already closed


async def read_first_message_token(websocket: WebSocket) -> str | None:
    """Accept the socket and read the auth frame. Returns the token, or None after closing the socket."""
    await websocket.accept()
    try:
        data = await asyncio.wait_for(websocket.receive_json(), AUTH_TIMEOUT_SECONDS)
    except (asyncio.TimeoutError, WebSocketDisconnect, ValueError, RuntimeError):
        await close_policy_violation(websocket)
        return None
    token = data.get("token") if isinstance(data, dict) and data.get("type") == "auth" else None
    if not isinstance(token, str) or not token:
        await close_policy_violation(websocket)
        return None
    return token
