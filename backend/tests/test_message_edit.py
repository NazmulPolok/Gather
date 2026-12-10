"""Editing a sent message: own text messages only, inside the edit window."""
from sqlalchemy import text


def _send(client, group, headers, **body):
    r = client.post(f"/api/groups/{group['id']}/messages", json={"body": "first draft", **body}, headers=headers)
    assert r.status_code == 201, r.text
    return r.json()


def _edit(client, group, message, headers, body="second draft"):
    return client.patch(f"/api/groups/{group['id']}/messages/{message['id']}", json={"body": body}, headers=headers)


def test_sender_can_edit_and_others_see_the_flag(client, alice, bob, group):
    message = _send(client, group, alice[0])
    r = _edit(client, group, message, alice[0], "  fixed  ")
    assert r.status_code == 200, r.text
    assert r.json()["body"] == "fixed" and r.json()["is_edited"] is True
    seen = client.get(f"/api/groups/{group['id']}/messages", headers=bob[0]).json()
    assert seen[-1]["body"] == "fixed" and seen[-1]["is_edited"] is True


def test_only_the_sender_can_edit(client, alice, bob, group):
    message = _send(client, group, alice[0])
    assert _edit(client, group, message, bob[0]).status_code == 403


def test_empty_edit_is_rejected(client, alice, group):
    message = _send(client, group, alice[0])
    assert _edit(client, group, message, alice[0], "   ").status_code == 422


def test_edit_window_closes(client, database, alice, group):
    message = _send(client, group, alice[0])
    with database.begin() as conn:
        conn.execute(text("UPDATE messages SET created_at = now() - interval '16 minutes' WHERE id = :i"), {"i": message["id"]})
    r = _edit(client, group, message, alice[0])
    assert r.status_code == 400 and "15 minutes" in r.json()["detail"]
