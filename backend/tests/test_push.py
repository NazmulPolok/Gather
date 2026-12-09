import json

import pytest

from app.core.ws_manager import manager
from app.services import push

TOKEN_A = "ExponentPushToken[aaaaaaaaaaaaaaaaaaaaaa]"
TOKEN_B = "ExponentPushToken[bbbbbbbbbbbbbbbbbbbbbb]"


@pytest.fixture
def sent(monkeypatch):
    """Run pushes inline and capture every Expo request instead of calling the network."""
    calls: list[list[dict]] = []

    def fake_post(_url, payload):
        calls.append(payload)
        return {"data": [{"status": "ok", "id": f"t{i}"} for i, _ in enumerate(payload)]}

    monkeypatch.setattr(push, "run", lambda fn, *a: fn(*a))
    monkeypatch.setattr(push, "_post", fake_post)
    return calls


def register(client, headers, token=TOKEN_B):
    r = client.post("/api/push/tokens", json={"token": token, "platform": "android"}, headers=headers)
    assert r.status_code == 200, r.text


def pushes(calls):
    return [item for batch in calls for item in batch]


def send(client, group, headers, **body):
    r = client.post(f"/api/groups/{group['id']}/messages", json={"body": "hello there", **body}, headers=headers)
    assert r.status_code == 201, r.text


# --- token endpoints -------------------------------------------------------------------------------

def test_register_and_unregister_token(client, alice):
    register(client, alice[0], TOKEN_A)
    register(client, alice[0], TOKEN_A)  # idempotent
    r = client.request("DELETE", "/api/push/tokens", json={"token": TOKEN_A}, headers=alice[0])
    assert r.status_code == 200


def test_rejects_malformed_tokens_and_platforms(client, alice):
    assert client.post("/api/push/tokens", json={"token": "nope", "platform": "android"}, headers=alice[0]).status_code == 422
    assert client.post("/api/push/tokens", json={"token": TOKEN_A, "platform": "web"}, headers=alice[0]).status_code == 422
    assert client.post("/api/push/tokens", json={"token": TOKEN_A, "platform": "ios"}).status_code == 401


def test_token_moves_to_the_latest_account_and_cannot_be_removed_by_others(client, alice, bob, group, sent):
    register(client, alice[0], TOKEN_B)
    register(client, bob[0], TOKEN_B)  # same device, new account
    client.request("DELETE", "/api/push/tokens", json={"token": TOKEN_B}, headers=alice[0])  # no longer hers
    send(client, group, alice[0])
    assert len(pushes(sent)) == 1  # bob still receives it


# --- what gets sent ----------------------------------------------------------------------------------

def test_new_message_pushes_to_other_members_only(client, alice, bob, group, sent):
    register(client, alice[0], TOKEN_A)
    register(client, bob[0], TOKEN_B)
    send(client, group, alice[0])
    items = pushes(sent)
    assert [i["to"] for i in items] == [TOKEN_B]
    assert items[0]["title"] == "Team"
    assert items[0]["body"] == "Alice Test: hello there"
    assert items[0]["data"] == {"type": "message", "groupId": group["id"]}
    assert items[0]["channelId"] == "messages"


def test_muted_chat_gets_no_push(client, alice, bob, group, sent):
    register(client, bob[0])
    assert client.post(f"/api/groups/{group['id']}/mute", headers=bob[0]).status_code == 200
    send(client, group, alice[0])
    assert pushes(sent) == []


def test_blocked_sender_gets_no_push(client, alice, bob, group, sent):
    register(client, bob[0])
    assert client.post(f"/api/friends/block/{alice[1]['id']}", headers=bob[0]).status_code == 200
    send(client, group, alice[0])
    assert pushes(sent) == []


def test_member_with_the_chat_open_gets_no_push(client, alice, bob, group, sent, monkeypatch):
    register(client, bob[0])
    monkeypatch.setattr(manager, "get_online_user_ids_in_group", lambda _gid: [bob[1]["id"]])
    send(client, group, alice[0])
    assert pushes(sent) == []


def test_anonymous_sender_is_never_revealed(client, alice, bob, group, sent):
    register(client, bob[0])
    send(client, group, alice[0], is_anonymous=True)
    items = pushes(sent)
    assert len(items) == 1
    blob = json.dumps(items[0]).lower()
    for secret in ("alice", "gathertest", f'"userid"', f'"actor'):
        assert secret not in blob
    assert items[0]["body"].startswith("Someone: ")
    assert "userId" not in items[0]["data"]


def test_anonymous_direct_message_title_is_someone(client, alice, bob, sent):
    register(client, bob[0])
    direct = client.post(f"/api/groups/direct/{bob[1]['id']}", headers=alice[0]).json()
    send(client, direct, alice[0], is_anonymous=True)
    items = pushes(sent)
    assert items[0]["title"] == "Someone"
    assert "alice" not in json.dumps(items[0]).lower()


def test_previews_off_hides_the_text(client, alice, bob, group, sent):
    register(client, bob[0])
    r = client.patch("/api/user/settings", json={"notification_previews": False}, headers=bob[0])
    assert r.status_code == 200 and r.json()["notification_previews"] is False
    send(client, group, alice[0])
    body = pushes(sent)[0]["body"]
    assert body == "New message"


def test_media_message_uses_a_neutral_label(client, alice, bob, group, sent):
    register(client, bob[0])
    r = client.post(
        f"/api/groups/{group['id']}/messages",
        json={"message_type": "voice", "file_url": "/uploads/attachments/" + "a" * 32 + ".m4a", "file_name": "v.m4a", "voice_duration": 3},
        headers=alice[0],
    )
    assert r.status_code == 201, r.text
    assert pushes(sent)[0]["body"].endswith("Voice message")


def test_friend_request_pushes_the_addressee(client, alice, bob, sent):
    register(client, bob[0])
    assert client.post(f"/api/friends/request/{bob[1]['id']}", headers=alice[0]).status_code == 200
    items = pushes(sent)
    assert items[0]["title"] == "New friend request"
    assert items[0]["data"]["type"] == "friend_request"


def test_join_request_pushes_admins(client, alice, bob, carol, sent):
    register(client, alice[0], TOKEN_A)
    g = client.post("/api/groups", json={"name": "Closed", "join_policy": "approval"}, headers=alice[0]).json()
    assert client.post(f"/api/groups/join/{g['invite_code']}", headers=bob[0]).json()["status"] == "pending"
    items = pushes(sent)
    assert items and items[0]["data"]["type"] == "join_request"
    assert items[0]["title"] == "Closed"


# --- delivery mechanics ------------------------------------------------------------------------------

def test_batches_are_at_most_100(monkeypatch):
    calls = []
    monkeypatch.setattr(push, "_post", lambda _u, payload: calls.append(len(payload)) or {"data": [{"status": "ok"}] * len(payload)})
    from app.db.session import SessionLocal

    db = SessionLocal()
    try:
        push.send_batches(db, [{"to": f"ExponentPushToken[{i:020d}]"} for i in range(250)])
    finally:
        db.close()
    assert calls == [100, 100, 50]


def test_device_not_registered_disables_the_token(client, alice, bob, group, monkeypatch):
    monkeypatch.setattr(push, "run", lambda fn, *a: fn(*a))
    calls = []

    def fake_post(_u, payload):
        calls.append(payload)
        return {"data": [{"status": "error", "details": {"error": "DeviceNotRegistered"}}]}

    monkeypatch.setattr(push, "_post", fake_post)
    register(client, bob[0])
    send(client, group, alice[0])
    send(client, group, alice[0])
    assert len(pushes(calls)) == 1  # the token was disabled after the first failure
    # registering again re-enables it
    register(client, bob[0])
    send(client, group, alice[0])
    assert len(pushes(calls)) == 2


def test_network_failure_never_breaks_the_request(client, alice, bob, group, monkeypatch):
    monkeypatch.setattr(push, "run", lambda fn, *a: fn(*a))

    def boom(*_a):
        raise OSError("expo down")

    monkeypatch.setattr(push, "_post", boom)
    register(client, bob[0])
    send(client, group, alice[0])


def test_preview_setting_defaults_to_on(client, alice):
    assert client.get("/api/user/settings", headers=alice[0]).json()["notification_previews"] is True
