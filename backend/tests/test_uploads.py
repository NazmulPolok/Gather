"""Upload validation, safe serving headers, issued-URL checks and file lifetime."""
import pytest


def _upload(client, headers, group_id, name, data, content_type="application/octet-stream"):
    return client.post(f"/api/groups/{group_id}/upload-attachment", files={"file": (name, data, content_type)}, headers=headers)


@pytest.mark.parametrize("name,data,ctype", [
    ("x.html", b"<script>alert(1)</script>", "text/html"),
    ("x.svg", b"<svg onload=alert(1)>", "image/svg+xml"),
    ("x.js", b"alert(1)", "application/javascript"),
    ("noext", b"data", "application/octet-stream"),
])
def test_dangerous_attachment_types_rejected(client, bob, group, name, data, ctype):
    assert _upload(client, bob[0], group["id"], name, data, ctype).status_code == 400


def test_oversized_attachment_rejected(client, bob, group):
    assert _upload(client, bob[0], group["id"], "big.pdf", b"0" * (25 * 1024 * 1024 + 1)).status_code == 413


def test_document_downloads_with_hardening_headers(client, bob, group):
    up = _upload(client, bob[0], group["id"], "Report.PDF", b"%PDF-1.4 test").json()
    assert up["file_url"].endswith(".pdf") and up["file_name"] == "Report.PDF" and up["file_type"] == "document"
    served = client.get(up["file_url"])
    assert served.status_code == 200
    assert served.headers["content-disposition"] == "attachment"
    assert served.headers["x-content-type-options"] == "nosniff"
    assert "sandbox" in served.headers["content-security-policy"]


def test_voice_note_plays_inline(client, bob, group):
    up = _upload(client, bob[0], group["id"], "v.webm", b"\x1a\x45\xdf\xa3voice").json()
    assert "content-disposition" not in client.get(up["file_url"]).headers


@pytest.mark.parametrize("payload", [
    {"message_type": "image", "image_url": "https://evil.example/x.png"},
    {"message_type": "image", "image_url": "/uploads/avatars/" + "a" * 32 + ".png"},
    {"message_type": "file", "file_url": "/uploads/attachments/../../app/main.py"},
])
def test_foreign_media_urls_rejected(client, bob, group, payload):
    assert client.post(f"/api/groups/{group['id']}/messages", json=payload, headers=bob[0]).status_code == 400


def test_shared_file_survives_until_last_reference(client, make_user, bob, group):
    mallory_h, _ = make_user("mallory")
    client.post(f"/api/groups/join/{group['invite_code']}", headers=mallory_h)
    up = _upload(client, bob[0], group["id"], "r.pdf", b"%PDF-1.4").json()
    mine = client.post(f"/api/groups/{group['id']}/messages", json={"message_type": "file", "file_url": up["file_url"]}, headers=bob[0]).json()
    theirs = client.post(f"/api/groups/{group['id']}/messages", json={"message_type": "file", "file_url": up["file_url"]}, headers=mallory_h).json()
    client.delete(f"/api/groups/{group['id']}/messages/{theirs['id']}", headers=mallory_h)
    assert client.get(up["file_url"]).status_code == 200
    client.delete(f"/api/groups/{group['id']}/messages/{mine['id']}", headers=bob[0])
    assert client.get(up["file_url"]).status_code == 404


def test_avatar_urls_cannot_point_at_uploads(client, alice, group):
    r = client.patch("/api/auth/profile", json={"avatar_url": "/uploads/avatars/" + "b" * 32 + ".png"}, headers=alice[0])
    assert r.status_code == 422
    assert client.patch("/api/auth/profile", json={"avatar_url": "preset:fox"}, headers=alice[0]).json()["avatar_url"] == "preset:fox"
    g = client.patch(f"/api/groups/{group['id']}", json={"avatar_url": "/uploads/groups/" + "c" * 32 + ".png"}, headers=alice[0]).json()
    assert g["avatar_url"] is None


def test_disappearing_timer_is_bounded(client, alice, group):
    assert client.patch(f"/api/groups/{group['id']}", json={"disappearing_timer": 10 ** 9}, headers=alice[0]).status_code == 422
