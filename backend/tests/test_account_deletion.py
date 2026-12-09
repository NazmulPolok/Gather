import pytest

from app.services import push

PASSWORD = "password123"


def delete_me(client, headers, password=PASSWORD):
    return client.request("DELETE", "/api/auth/me", json={"password": password}, headers=headers)


def test_wrong_password_deletes_nothing(client, alice):
    r = delete_me(client, alice[0], "wrong-password")
    assert r.status_code == 403
    assert client.get("/api/auth/me", headers=alice[0]).status_code == 200


def test_requires_authentication(client):
    assert client.request("DELETE", "/api/auth/me", json={"password": PASSWORD}).status_code == 401


def test_deleted_user_cannot_sign_in_or_use_old_tokens(client, alice):
    assert delete_me(client, alice[0]).status_code == 200
    assert client.get("/api/auth/me", headers=alice[0]).status_code == 401
    r = client.post("/api/auth/login", json={"email": "alice@gathertest.com", "password": PASSWORD})
    assert r.status_code == 401


def test_email_and_username_become_available_again(client, alice, make_user):
    assert delete_me(client, alice[0]).status_code == 200
    again = client.post("/api/auth/signup", json={
        "first_name": "Alice", "last_name": "New", "username": "alice",
        "email": "alice@gathertest.com", "password": PASSWORD,
    })
    assert again.status_code == 201


def test_other_peoples_conversations_stay_with_a_deleted_user_author(client, alice, bob, group):
    client.post(f"/api/groups/{group['id']}/messages", json={"body": "remember me"}, headers=alice[0])
    assert delete_me(client, alice[0]).status_code == 200
    msgs = client.get(f"/api/groups/{group['id']}/messages", headers=bob[0]).json()
    assert [m["body"] for m in msgs] == ["remember me"]
    assert msgs[0]["sender_name"] == "Deleted user"
    assert "alice" not in str(msgs[0]).lower()


def test_owned_group_is_handed_to_another_member(client, alice, bob, group):
    assert delete_me(client, alice[0]).status_code == 200
    g = client.get(f"/api/groups/{group['id']}", headers=bob[0])
    assert g.status_code == 200
    assert g.json()["owner_id"] == bob[1]["id"]
    members = client.get(f"/api/groups/{group['id']}/members", headers=bob[0]).json()
    assert [m["user_id"] for m in members] == [bob[1]["id"]]
    assert members[0]["role"] == "admin"


def test_group_with_nobody_else_is_deleted(client, alice, bob):
    g = client.post("/api/groups", json={"name": "Solo"}, headers=alice[0]).json()
    assert delete_me(client, alice[0]).status_code == 200
    assert client.get(f"/api/groups/{g['id']}", headers=bob[0]).status_code in (403, 404)


def test_friendships_and_notifications_are_removed(client, alice, bob):
    client.post(f"/api/friends/request/{bob[1]['id']}", headers=alice[0])
    assert delete_me(client, alice[0]).status_code == 200
    assert client.get("/api/friends/requests", headers=bob[0]).json() == []
    assert client.get("/api/notifications", headers=bob[0]).json()["items"] == []


def test_push_tokens_are_deleted(client, alice, bob, group, monkeypatch):
    monkeypatch.setattr(push, "run", lambda fn, *a: fn(*a))
    calls = []
    monkeypatch.setattr(push, "_post", lambda _u, p: calls.append(p) or {"data": [{"status": "ok"}] * len(p)})
    client.post("/api/push/tokens", json={"token": "ExponentPushToken[aaaaaaaaaaaaaaaaaaaaaa]", "platform": "ios"}, headers=alice[0])
    assert delete_me(client, alice[0]).status_code == 200
    client.post(f"/api/groups/{group['id']}/messages", json={"body": "x"}, headers=bob[0])
    assert calls == []


def test_deleted_user_does_not_appear_in_search(client, alice, bob):
    assert delete_me(client, alice[0]).status_code == 200
    found = client.get("/api/friends/search-users?q=alice", headers=bob[0]).json()
    assert all("alice" not in u["username"] for u in found)


def test_deleting_one_account_leaves_others_alone(client, alice, bob):
    assert delete_me(client, alice[0]).status_code == 200
    assert client.get("/api/auth/me", headers=bob[0]).status_code == 200
