"""Reports about chat messages, comments and accounts."""
import pytest
from sqlalchemy import text

BODY = {"target_type": "message", "reason": "spam"}


def _send(client, group, headers, body="hello there"):
    r = client.post(f"/api/groups/{group['id']}/messages", json={"body": body}, headers=headers)
    assert r.status_code == 201, r.text
    return r.json()


def _report(client, headers, **over):
    return client.post("/api/reports", json={**BODY, **over}, headers=headers)


def _rows(database):
    with database.connect() as conn:
        return conn.execute(text("SELECT reporter_id, target_type, target_id, target_user_id, group_id, reason, details FROM content_reports ORDER BY id")).all()


def test_member_can_report_a_message(client, database, alice, bob, group):
    message = _send(client, group, alice[0])
    r = _report(client, bob[0], target_id=message["id"], details="  sells fake stuff  ")
    assert r.status_code == 200, r.text
    assert r.json()["status"] == "reported"
    (row,) = _rows(database)
    assert row.reporter_id == bob[1]["id"]
    assert row.target_user_id == alice[1]["id"]
    assert row.group_id == group["id"]
    assert row.details == "sells fake stuff"


def test_report_is_idempotent_per_reporter_and_target(client, database, alice, bob, group):
    message = _send(client, group, alice[0])
    assert _report(client, bob[0], target_id=message["id"]).status_code == 200
    assert _report(client, bob[0], target_id=message["id"], reason="scam").status_code == 200
    assert len(_rows(database)) == 1


def test_cannot_report_own_message_or_other_groups_message(client, alice, bob, carol, group):
    message = _send(client, group, alice[0])
    assert _report(client, alice[0], target_id=message["id"]).status_code == 400
    # Carol is not in the group: same refusal as reading it.
    assert _report(client, carol[0], target_id=message["id"]).status_code == 403
    assert _report(client, bob[0], target_id=999999).status_code == 404


def test_anonymous_sender_is_reportable_without_being_revealed(client, database, alice, bob, group):
    r = client.post(f"/api/groups/{group['id']}/messages", json={"body": "boo", "is_anonymous": True}, headers=alice[0])
    assert r.status_code == 201, r.text
    resp = _report(client, bob[0], target_id=r.json()["id"])
    assert resp.status_code == 200
    assert resp.json().keys() == {"status", "message"}
    assert _rows(database)[0].target_user_id == alice[1]["id"]


@pytest.fixture
def comment(client, alice):
    assert client.post("/api/communities", json={"name": "Alice page", "slug": "alicepage"}, headers=alice[0]).status_code == 201
    post = client.post("/api/feed/posts", json={"community_slug": "alicepage", "title": "hello", "audience": "public"}, headers=alice[0]).json()
    c = client.post(f"/api/feed/posts/{post['id']}/comments", json={"content": "nasty"}, headers=alice[0])
    assert c.status_code in (200, 201), c.text
    return {"post": post, "comment": c.json()}


def test_comment_reports_follow_post_visibility(client, database, alice, bob, comment):
    cid = comment["comment"]["id"]
    assert _report(client, bob[0], target_type="comment", target_id=cid, reason="harassment").status_code == 200
    assert _rows(database)[0].target_user_id == alice[1]["id"]
    assert _report(client, alice[0], target_type="comment", target_id=cid).status_code == 400
    # Once the post is hidden from Bob (friends only, not friends) the comment is a 404 for him.
    client.patch(f"/api/feed/posts/{comment['post']['id']}", json={"audience": "friends"}, headers=alice[0])
    assert _report(client, bob[0], target_type="comment", target_id=cid, reason="scam").status_code == 404


def test_user_reports(client, database, alice, bob):
    assert _report(client, bob[0], target_type="user", target_id=alice[1]["id"], reason="harassment").status_code == 200
    assert _rows(database)[0].target_user_id == alice[1]["id"]
    assert _report(client, bob[0], target_type="user", target_id=bob[1]["id"]).status_code == 400
    assert _report(client, bob[0], target_type="user", target_id=987654).status_code == 404


def test_validation_and_auth(client, alice, bob, group):
    message = _send(client, group, alice[0])
    assert _report(client, bob[0], target_id=message["id"], reason="because").status_code == 422
    assert _report(client, bob[0], target_id=message["id"], target_type="post").status_code == 422
    assert _report(client, bob[0], target_id=0).status_code == 422
    assert _report(client, bob[0], target_id=message["id"], details="x" * 501).status_code == 422
    assert client.post("/api/reports", json={**BODY, "target_id": message["id"]}).status_code in (401, 403)


def test_reports_are_rate_limited(client, alice, bob, group):
    message = _send(client, group, alice[0])
    codes = [_report(client, bob[0], target_id=message["id"]).status_code for _ in range(25)]
    assert codes.count(429) >= 1


def test_post_report_reply_makes_no_review_promise(client, alice, bob, comment):
    r = client.post(f"/api/feed/posts/{comment['post']['id']}/report?reason=Spam", headers=bob[0])
    assert r.status_code == 200
    assert "moderation team" not in r.json()["message"]
