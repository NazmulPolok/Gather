import asyncio
from typing import Any
from fastapi import WebSocket
from starlette.websockets import WebSocketState


class ConnectionManager:
    def __init__(self):
        # group_id -> dict[WebSocket, dict[str, Any]]
        self._rooms: dict[int, dict[WebSocket, dict[str, Any]]] = {}
        # user_id -> set[WebSocket]
        self._user_sockets: dict[int, set[WebSocket]] = {}
        # Event loop that owns the sockets, so sync (threadpool) endpoints can broadcast safely.
        self._loop: asyncio.AbstractEventLoop | None = None

    async def connect(self, websocket: WebSocket, group_id: int, user_info: dict[str, Any]):
        if websocket.application_state == WebSocketState.CONNECTING:
            await websocket.accept()  # already accepted when authenticating by first message
        self._loop = asyncio.get_running_loop()
        if group_id not in self._rooms:
            self._rooms[group_id] = {}
        self._rooms[group_id][websocket] = user_info

        user_id = user_info.get("user_id")
        if user_id:
            self._user_sockets.setdefault(user_id, set()).add(websocket)

    def disconnect(self, websocket: WebSocket, group_id: int) -> tuple[dict[str, Any] | None, bool]:
        """Disconnects websocket. Returns (user_info, is_completely_offline)."""
        user_info = None
        if group_id in self._rooms:
            user_info = self._rooms[group_id].pop(websocket, None)
            if not self._rooms[group_id]:
                del self._rooms[group_id]

        is_completely_offline = False
        if user_info and "user_id" in user_info:
            uid = user_info["user_id"]
            if uid in self._user_sockets:
                self._user_sockets[uid].discard(websocket)
                if not self._user_sockets[uid]:
                    del self._user_sockets[uid]
                    is_completely_offline = True

        return user_info, is_completely_offline

    def is_user_online(self, user_id: int) -> bool:
        return bool(self._user_sockets.get(user_id))

    def get_online_user_ids_in_group(self, group_id: int) -> list[int]:
        if group_id not in self._rooms:
            return []
        return list({info["user_id"] for info in self._rooms[group_id].values() if "user_id" in info})

    async def broadcast_to_group(
        self,
        group_id: int,
        data: dict[str, Any],
        exclude: WebSocket | None = None,
    ):
        if group_id not in self._rooms:
            return
        dead: list[WebSocket] = []
        for ws in list(self._rooms[group_id].keys()):
            if exclude and ws == exclude:
                continue
            try:
                await ws.send_json(data)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect(ws, group_id)


    def _run_threadsafe(self, coro, timeout: float) -> None:
        loop = self._loop
        if loop is None or loop.is_closed():
            coro.close()
            return
        future = asyncio.run_coroutine_threadsafe(coro, loop)
        try:
            # Waiting keeps events in order and delivered before the HTTP response, as before.
            future.result(timeout=timeout)
        except Exception:
            pass

    def broadcast_threadsafe(self, group_id: int, data: dict[str, Any], timeout: float = 5.0) -> None:
        """Broadcast from a sync endpoint running in the threadpool (never from the event loop)."""
        if group_id not in self._rooms:
            return
        self._run_threadsafe(self.broadcast_to_group(group_id, data), timeout)

    async def close_user_in_group(self, group_id: int, user_id: int, code: int = 4003) -> None:
        for ws, info in list(self._rooms.get(group_id, {}).items()):
            if info.get("user_id") == user_id:
                try:
                    await ws.close(code=code)
                except Exception:
                    pass
                self.disconnect(ws, group_id)

    def close_user_in_group_threadsafe(self, group_id: int, user_id: int) -> None:
        """Drop a removed member's live sockets so they stop receiving the group's messages."""
        if group_id not in self._rooms:
            return
        self._run_threadsafe(self.close_user_in_group(group_id, user_id), 5.0)


manager = ConnectionManager()


class UserChannels:
    """One long-lived socket per browser tab, keyed by user (not by group).

    Used for account-wide events such as new notifications. Sync (threadpool)
    endpoints can call ``push_threadsafe`` because it hands the send to the
    event loop that owns the sockets.
    """

    def __init__(self) -> None:
        self._sockets: dict[int, set[WebSocket]] = {}
        self._loop: asyncio.AbstractEventLoop | None = None

    async def connect(self, websocket: WebSocket, user_id: int) -> None:
        if websocket.application_state == WebSocketState.CONNECTING:
            await websocket.accept()  # already accepted when authenticating by first message
        self._loop = asyncio.get_running_loop()
        self._sockets.setdefault(user_id, set()).add(websocket)

    def disconnect(self, websocket: WebSocket, user_id: int) -> None:
        sockets = self._sockets.get(user_id)
        if sockets is None:
            return
        sockets.discard(websocket)
        if not sockets:
            del self._sockets[user_id]

    def has_connections(self) -> bool:
        return bool(self._sockets)

    async def push(self, user_id: int, data: dict[str, Any]) -> None:
        for ws in list(self._sockets.get(user_id, ())):
            try:
                await ws.send_json(data)
            except Exception:
                self.disconnect(ws, user_id)

    def push_threadsafe(self, user_id: int, data: dict[str, Any]) -> None:
        loop = self._loop
        if loop is None or loop.is_closed() or user_id not in self._sockets:
            return
        asyncio.run_coroutine_threadsafe(self.push(user_id, data), loop)


user_channels = UserChannels()
