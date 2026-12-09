"""GET /api/groups/inbox-summary: unread counts and last-message previews for the mobile inbox."""
from app.models.message import Message
from app.routers.groups import message_preview


def _summary(client, headers):
    r = client.get("/api/groups/inbox-summary", headers=headers)
    assert r.status_code == 200, r.text
    return {item["group_id"]: item for item in r.json()}


def test_requires_authentication(client):
    assert client.get("/api/groups/inbox-summary").status_code == 401


def test_new_group_has_no_messages_and_no_unread(client, alice, group):
    item = _summary(client, alice[0])[group["id"]]
    assert item["unread_count"] == 0
    assert item["last_message"] is None


def test_reports_last_message_and_unread_for_the_recipient_only(client, alice, bob, group):
    gid = group["id"]
    client.post(f"/api/groups/{gid}/messages", json={"body": "first"}, headers=bob[0])
    client.post(f"/api/groups/{gid}/messages", json={"body": "  second   message  "}, headers=bob[0])

    for_alice = _summary(client, alice[0])[gid]
    assert for_alice["unread_count"] == 2
    assert for_alice["last_message"]["preview"] == "second message"
    assert for_alice["last_message"]["sender_name"] == "Bob"
    assert for_alice["last_message"]["is_own"] is False

    for_bob = _summary(client, bob[0])[gid]
    assert for_bob["unread_count"] == 0
    assert for_bob["last_message"]["is_own"] is True


def test_marking_the_conversation_read_clears_the_badge(client, alice, bob, group):
    gid = group["id"]
    client.post(f"/api/groups/{gid}/messages", json={"body": "ping"}, headers=bob[0])
    assert _summary(client, alice[0])[gid]["unread_count"] == 1
    assert client.patch(f"/api/notifications/groups/{gid}/read", headers=alice[0]).status_code == 200
    assert _summary(client, alice[0])[gid]["unread_count"] == 0


def test_anonymous_sender_is_never_named(client, alice, bob, group):
    gid = group["id"]
    client.post(f"/api/groups/{gid}/messages", json={"body": "secret", "is_anonymous": True}, headers=bob[0])
    last = _summary(client, alice[0])[gid]["last_message"]
    assert last["sender_name"] == "Anonymous"
    assert "bob" not in str(last).lower()


def test_only_the_users_own_conversations_are_listed(client, alice, bob, carol, group):
    assert group["id"] not in _summary(client, carol[0])
    assert group["id"] in _summary(client, bob[0])


def test_preview_text_hides_attachment_and_encrypted_internals():
    assert message_preview(Message(body="hello", is_e2ee=False)) == "hello"
    assert message_preview(Message(body="a" * 500)) == "a" * 140
    assert message_preview(Message(image_url="/uploads/x.png")) == "Photo"
    assert message_preview(Message(file_url="/uploads/y.pdf", file_name="report.pdf")) == "report.pdf"
    assert message_preview(Message(file_url="/uploads/y.bin")) == "Attachment"
    assert message_preview(Message(file_url="/uploads/v.webm", voice_duration=4)) == "Voice message"
    assert message_preview(Message(location_lat=1.0, location_lng=2.0)) == "Location"
    assert message_preview(Message(body="ciphertext", is_e2ee=True)) == "Message"
    assert message_preview(Message(body="   ")) == "Message"
