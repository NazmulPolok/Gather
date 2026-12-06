"""Token revocation, JWT secret policy, sessions, and features that must not overclaim."""
from datetime import datetime, timedelta, timezone

from jose import jwt
import pytest

from app.core.config import Settings, settings
from app.core.security import ALGORITHM
from app.db.session import SessionLocal
from app.models.password_reset_otp import PasswordResetOTP
from app.routers.auth import _otp_digest
from tests.conftest import token_of


def _me(client, headers):
    return client.get("/api/auth/me", headers=headers).status_code


def test_sign_out_other_devices_revokes_old_tokens(client, alice):
    old = alice[0]
    r = client.post("/api/user/sessions/logout-others", headers=old)
    assert r.status_code == 200
    new = {"Authorization": f"Bearer {r.json()['access_token']}"}
    assert _me(client, old) == 401
    assert _me(client, new) == 200
    with pytest.raises(Exception):
        with client.websocket_connect(f"/api/ws?token={token_of(old)}") as ws:
            ws.receive_json()


def test_password_reset_revokes_old_tokens(client, bob):
    email = bob[1]["email"]
    with SessionLocal() as db:
        db.add(PasswordResetOTP(email=email, otp_hash=_otp_digest(email, "123456"),
                                expires_at=datetime.now(timezone.utc) + timedelta(minutes=10), is_used=False))
        db.commit()
    r = client.post("/api/auth/forgot-password/verify-otp", json={"email": email, "otp": "123456", "new_password": "newpassword456"})
    assert r.status_code == 200
    assert _me(client, bob[0]) == 401
    assert _me(client, {"Authorization": f"Bearer {r.json()['access_token']}"}) == 200


def test_tokens_from_before_versioning_still_work(client, alice):
    legacy = jwt.encode({"sub": str(alice[1]["id"]), "exp": datetime.now(timezone.utc) + timedelta(minutes=5)},
                        settings.jwt_secret_key, algorithm=ALGORITHM)
    assert _me(client, {"Authorization": f"Bearer {legacy}"}) == 200


@pytest.mark.parametrize("environment,secret,ok", [
    ("development", "development-only-change-me", True),
    ("test", "short", True),
    ("production", "development-only-change-me", False),
    ("production", "replace-with-long-random-secret", False),
    ("production", "x" * 31, False),
    ("production", "k2V9r" * 10, True),
])
def test_jwt_secret_policy(environment, secret, ok):
    if ok:
        Settings(environment=environment, jwt_secret_key=secret)
    else:
        with pytest.raises(ValueError):
            Settings(environment=environment, jwt_secret_key=secret)


def test_sessions_show_only_this_device(client, alice):
    ua = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0"
    sessions = client.get("/api/user/sessions", headers={**alice[0], "User-Agent": ua}).json()
    assert len(sessions) == 1
    assert sessions[0]["is_current"] and sessions[0]["device"] == "Windows PC" and sessions[0]["location"] is None
    assert client.delete("/api/user/sessions/abc", headers=alice[0]).status_code == 501


def test_messages_are_never_labelled_e2ee(client, alice, group):
    m = client.post(f"/api/groups/{group['id']}/messages", json={"body": "hi", "is_e2ee": True}, headers=alice[0]).json()
    assert m["is_e2ee"] is False
    assert client.post("/api/e2ee/keys", json={}, headers=alice[0]).status_code in (404, 405)
    assert client.get("/api/e2ee/safety-number/1", headers=alice[0]).status_code == 404


def test_super_thanks_does_not_record_fake_payments(client, alice, bob):
    client.post("/api/communities", json={"name": "Alice page", "slug": "alicepage"}, headers=alice[0])
    pid = client.post("/api/feed/posts", json={"community_slug": "alicepage", "title": "vid"}, headers=alice[0]).json()["id"]
    assert client.post(f"/api/watch/posts/{pid}/super-thanks", json={"amount": 5}, headers=bob[0]).status_code == 501
    assert client.get(f"/api/watch/posts/{pid}/super-thanks", headers=bob[0]).json() == []


def test_friends_list_endpoint_works(client, alice):
    # Regression: this endpoint used to raise on every call (cache API misuse).
    assert client.get("/api/friends", headers=alice[0]).status_code == 200
