"""WebSocket auth by first message (native clients), alongside the legacy ?token= path (web)."""
import pytest
from starlette.websockets import WebSocketDisconnect

from app.core import ws_auth
from tests.conftest import token_of


def _expect_policy_close(ws):
    with pytest.raises(WebSocketDisconnect) as closed:
        ws.receive_json()
    assert closed.value.code == 1008


def test_user_socket_accepts_a_first_message_token(client, alice):
    with client.websocket_connect("/api/ws") as ws:
        ws.send_json({"type": "auth", "token": token_of(alice[0])})
        assert ws.receive_json() == {"type": "hello"}
        ws.send_json({"type": "ping"})
        assert ws.receive_json() == {"type": "pong"}


def test_group_socket_accepts_a_first_message_token_and_streams_messages(client, alice, bob, group):
    with client.websocket_connect(f"/api/groups/{group['id']}/ws") as ws:
        ws.send_json({"type": "auth", "token": token_of(bob[0])})
        assert ws.receive_json()["type"] == "presence_state"
        client.post(f"/api/groups/{group['id']}/messages", json={"body": "hello bob"}, headers=alice[0])
        event = ws.receive_json()
        assert event["type"] == "new_message"
        assert event["message"]["body"] == "hello bob"


def test_legacy_query_string_token_still_works(client, alice):
    with client.websocket_connect(f"/api/ws?token={token_of(alice[0])}") as ws:
        assert ws.receive_json() == {"type": "hello"}


@pytest.mark.parametrize("path", ["/api/ws", "/api/groups/1/ws"])
def test_bad_token_is_closed_with_1008(client, alice, bob, group, path):
    with client.websocket_connect(path.replace("/1/", f"/{group['id']}/")) as ws:
        ws.send_json({"type": "auth", "token": "not-a-jwt"})
        _expect_policy_close(ws)


@pytest.mark.parametrize("frame", [{"type": "ping"}, {"type": "auth"}, {"type": "auth", "token": ""}, {"type": "auth", "token": 5}, [1, 2]])
def test_wrong_first_frame_is_closed(client, alice, frame):
    with client.websocket_connect("/api/ws") as ws:
        ws.send_json(frame)
        _expect_policy_close(ws)


def test_silent_socket_is_closed_after_the_timeout(client, monkeypatch):
    monkeypatch.setattr(ws_auth, "AUTH_TIMEOUT_SECONDS", 0.2)
    with client.websocket_connect("/api/ws") as ws:
        _expect_policy_close(ws)


def test_revoked_token_cannot_authenticate(client, alice):
    old = token_of(alice[0])
    assert client.post("/api/user/sessions/logout-others", headers=alice[0]).status_code == 200
    with client.websocket_connect("/api/ws") as ws:
        ws.send_json({"type": "auth", "token": old})
        _expect_policy_close(ws)


def test_non_member_cannot_join_a_group_socket(client, carol, group):
    with client.websocket_connect(f"/api/groups/{group['id']}/ws") as ws:
        ws.send_json({"type": "auth", "token": token_of(carol[0])})
        _expect_policy_close(ws)
