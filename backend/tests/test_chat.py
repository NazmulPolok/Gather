"""Chat access control, anonymity, admin rules, forwarding, blocking and live sockets."""
from sqlalchemy import select

from app.db.session import SessionLocal
from app.models.group import Group
from tests.conftest import token_of


def test_reply_cannot_reference_another_groups_message(client, alice, carol, group):
    other = client.post("/api/groups", json={"name": "Carol only"}, headers=carol[0]).json()
    secret = client.post(f"/api/groups/{other['id']}/messages", json={"body": "carol secret"}, headers=carol[0]).json()
    r = client.post(f"/api/groups/{group['id']}/messages", json={"body": "hi", "reply_to_id": secret["id"]}, headers=alice[0])
    assert r.status_code == 400
    assert "carol secret" not in r.text


def test_reply_within_group_works(client, alice, bob, group):
    first = client.post(f"/api/groups/{group['id']}/messages", json={"body": "question"}, headers=bob[0]).json()
    r = client.post(f"/api/groups/{group['id']}/messages", json={"body": "answer", "reply_to_id": first["id"]}, headers=alice[0])
    assert r.status_code == 201
    assert r.json()["reply_to"]["body"] == "question"


def test_anonymous_sender_hidden_from_other_members(client, alice, bob, group):
    with client.websocket_connect(f"/api/groups/{group['id']}/ws?token={token_of(bob[0])}") as ws:
        ws.receive_json()  # presence_state
        own = client.post(f"/api/groups/{group['id']}/messages", json={"body": "guess who", "is_anonymous": True}, headers=alice[0]).json()
        event = ws.receive_json()
        while event.get("type") != "new_message":
            event = ws.receive_json()
    assert event["message"]["sender_id"] == 0
    assert own["sender_id"] == alice[1]["id"]  # the sender still sees it as their own
    listed = client.get(f"/api/groups/{group['id']}/messages", headers=bob[0]).json()
    assert all(m["sender_id"] == 0 for m in listed if m["is_anonymous"])


def test_non_members_cannot_touch_group(client, carol, group):
    gid = group["id"]
    assert client.get(f"/api/groups/{gid}/messages", headers=carol[0]).status_code == 403
    assert client.post(f"/api/groups/{gid}/archive", headers=carol[0]).status_code == 403
    assert client.post(f"/api/groups/{gid}/mute", headers=carol[0]).status_code == 403
    assert client.patch(f"/api/notifications/groups/{gid}/read", headers=carol[0]).status_code == 403


def test_member_list_has_no_email(client, bob, group):
    members = client.get(f"/api/groups/{group['id']}/members", headers=bob[0]).json()
    assert members and all("email" not in m for m in members)


def test_owner_cannot_be_removed_and_admins_only_by_owner(client, make_user, alice, bob, group):
    gid = group["id"]
    dave_h, dave = make_user("dave")
    client.post(f"/api/groups/join/{group['invite_code']}", headers=dave_h)
    client.patch(f"/api/groups/{gid}/members/{bob[1]['id']}/role", json={"role": "admin"}, headers=alice[0])
    client.patch(f"/api/groups/{gid}/members/{dave['id']}/role", json={"role": "admin"}, headers=alice[0])

    assert client.delete(f"/api/groups/{gid}/members/{alice[1]['id']}", headers=bob[0]).status_code == 403
    assert client.delete(f"/api/groups/{gid}/members/{dave['id']}", headers=bob[0]).status_code == 403
    with SessionLocal() as db:
        assert db.get(Group, gid).owner_id == alice[1]["id"]
    assert client.delete(f"/api/groups/{gid}/members/{dave['id']}", headers=alice[0]).status_code == 200


def test_direct_chats_cannot_be_joined_or_faked(client, alice, bob, carol):
    dm = client.post(f"/api/groups/direct/{bob[1]['id']}", headers=alice[0]).json()
    assert dm["invite_code"] == ""
    with SessionLocal() as db:
        real_code = db.get(Group, dm["id"]).invite_code
    assert client.post(f"/api/groups/join/{real_code}", headers=carol[0]).status_code == 404
    assert client.post("/api/groups", json={"name": "x", "group_type": "direct"}, headers=carol[0]).status_code == 422


def test_pins_and_disappearing_timer_need_admin_in_groups(client, alice, bob, group):
    gid = group["id"]
    msg = client.post(f"/api/groups/{gid}/messages", json={"body": "pin me"}, headers=bob[0]).json()
    assert client.post(f"/api/groups/{gid}/messages/{msg['id']}/pin", headers=bob[0]).status_code == 403
    assert client.patch(f"/api/groups/{gid}/disappearing?timer_seconds=3600", headers=bob[0]).status_code == 403
    assert client.post(f"/api/groups/{gid}/messages/{msg['id']}/pin", headers=alice[0]).status_code == 200
    assert client.patch(f"/api/groups/{gid}/disappearing?timer_seconds=3600", headers=alice[0]).status_code == 200


def test_both_people_manage_settings_in_direct_chat(client, alice, bob):
    dm = client.post(f"/api/groups/direct/{bob[1]['id']}", headers=alice[0]).json()
    msg = client.post(f"/api/groups/{dm['id']}/messages", json={"body": "hi"}, headers=alice[0]).json()
    assert client.post(f"/api/groups/{dm['id']}/messages/{msg['id']}/pin", headers=bob[0]).status_code == 200


def test_forward_only_to_own_chats(client, alice, bob, carol, group):
    mine = client.post("/api/groups", json={"name": "Alice notes"}, headers=alice[0]).json()
    foreign = client.post("/api/groups", json={"name": "Carol"}, headers=carol[0]).json()
    msg = client.post(f"/api/groups/{group['id']}/messages", json={"body": "fwd me"}, headers=alice[0]).json()
    r = client.post(
        f"/api/groups/{group['id']}/messages/{msg['id']}/forward",
        json={"target_group_ids": [mine["id"], foreign["id"]]},
        headers=alice[0],
    ).json()
    assert r["forwarded_count"] == 1 and r["skipped_group_ids"] == [foreign["id"]]
    assert [m["body"] for m in client.get(f"/api/groups/{mine['id']}/messages", headers=alice[0]).json()] == ["fwd me"]
    assert client.get(f"/api/groups/{foreign['id']}/messages", headers=carol[0]).json() == []


def test_blocked_users_cannot_dm(client, alice, bob):
    dm = client.post(f"/api/groups/direct/{bob[1]['id']}", headers=alice[0]).json()
    assert client.post(f"/api/friends/block/{alice[1]['id']}", headers=bob[0]).status_code == 200
    assert client.post(f"/api/groups/{dm['id']}/messages", json={"body": "hello?"}, headers=alice[0]).status_code == 403
    assert client.post(f"/api/groups/direct/{bob[1]['id']}", headers=alice[0]).status_code == 403


def test_removed_member_socket_is_closed(client, alice, bob, group):
    gid = group["id"]
    with client.websocket_connect(f"/api/groups/{gid}/ws?token={token_of(bob[0])}") as ws:
        ws.receive_json()
        assert client.delete(f"/api/groups/{gid}/members/{bob[1]['id']}", headers=alice[0]).status_code == 200
        closed = False
        try:
            for _ in range(5):
                ws.receive_json()
        except Exception:
            closed = True
    assert closed


def test_invite_code_join_is_rate_limited(client, carol):
    codes = [client.post(f"/api/groups/join/ZZZZ{i:04d}", headers=carol[0]).status_code for i in range(21)]
    assert codes[:20] == [404] * 20 and codes[20] == 429


def test_message_send_is_rate_limited(client, alice, group):
    codes = [client.post(f"/api/groups/{group['id']}/messages", json={"body": f"m{i}"}, headers=alice[0]).status_code for i in range(31)]
    assert codes.count(201) == 30 and codes[-1] == 429


def test_group_list_reflects_membership_changes(client, alice, carol):
    g = client.post("/api/groups", json={"name": "Open"}, headers=alice[0]).json()
    assert client.get("/api/groups", headers=carol[0]).json() == []
    client.post(f"/api/groups/join/{g['invite_code']}", headers=carol[0])
    assert [x["id"] for x in client.get("/api/groups", headers=carol[0]).json()] == [g["id"]]
    client.delete(f"/api/groups/{g['id']}/leave", headers=carol[0])
    assert client.get("/api/groups", headers=carol[0]).json() == []


def test_websocket_ack_ignores_malformed_frames(client, alice, bob, group):
    msg = client.post(f"/api/groups/{group['id']}/messages", json={"body": "x"}, headers=alice[0]).json()
    with client.websocket_connect(f"/api/groups/{group['id']}/ws?token={token_of(bob[0])}") as ws:
        ws.receive_json()
        ws.send_json({"type": "ack", "message_id": "1; DROP TABLE messages", "status": "seen"})
        ws.send_json({"type": "ack", "message_id": msg["id"], "status": "bogus"})
        ws.send_json({"type": "ack", "message_id": msg["id"], "status": "seen"})
        event = ws.receive_json()
        while event.get("type") != "message_ack":
            event = ws.receive_json()
    assert event["message_id"] == msg["id"] and event["delivery_status"] == "seen"
    with SessionLocal() as db:
        from app.models.message import Message
        assert db.scalar(select(Message.delivery_status).where(Message.id == msg["id"])) == "seen"
