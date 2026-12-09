"""POST /api/auth/refresh: sliding sessions with revocation and an absolute cap."""
from datetime import datetime, timedelta, timezone

from jose import jwt

from app.core.config import settings
from app.core.security import ALGORITHM
from tests.conftest import token_of


def _bearer(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def _claims(token: str) -> dict:
    return jwt.decode(token, settings.jwt_secret_key, algorithms=[ALGORITHM])


def _make_token(user_id: int, *, ver: int = 0, expires_in: timedelta = timedelta(minutes=5), **extra) -> str:
    claims = {"sub": str(user_id), "ver": ver, "exp": datetime.now(timezone.utc) + expires_in, **extra}
    return jwt.encode(claims, settings.jwt_secret_key, algorithm=ALGORITHM)


def test_refresh_returns_a_working_token_for_the_same_user(client, alice):
    r = client.post("/api/auth/refresh", headers=alice[0])
    assert r.status_code == 200
    body = r.json()
    assert body["user"]["id"] == alice[1]["id"]
    assert client.get("/api/auth/me", headers=_bearer(body["access_token"])).status_code == 200


def test_refresh_requires_a_token(client):
    assert client.post("/api/auth/refresh").status_code == 401
    assert client.post("/api/auth/refresh", headers=_bearer("not-a-token")).status_code == 401


def test_expired_token_cannot_refresh(client, alice):
    expired = _make_token(alice[1]["id"], expires_in=timedelta(minutes=-1))
    assert client.post("/api/auth/refresh", headers=_bearer(expired)).status_code == 401


def test_revoked_token_cannot_refresh(client, alice):
    old = alice[0]
    r = client.post("/api/user/sessions/logout-others", headers=old)
    assert r.status_code == 200
    assert client.post("/api/auth/refresh", headers=old).status_code == 401
    # The replacement token issued by logout-others still refreshes.
    assert client.post("/api/auth/refresh", headers=_bearer(r.json()["access_token"])).status_code == 200


def test_refresh_keeps_the_original_sign_in_time(client, alice):
    first = _claims(token_of(alice[0]))
    refreshed = client.post("/api/auth/refresh", headers=alice[0]).json()["access_token"]
    again = client.post("/api/auth/refresh", headers=_bearer(refreshed)).json()["access_token"]
    assert _claims(refreshed)["auth"] == first["auth"]
    assert _claims(again)["auth"] == first["auth"]


def test_session_ends_after_the_absolute_cap(client, alice):
    started = datetime.now(timezone.utc) - timedelta(days=settings.session_max_days, minutes=1)
    old_session = _make_token(alice[1]["id"], auth=int(started.timestamp()))
    r = client.post("/api/auth/refresh", headers=_bearer(old_session))
    assert r.status_code == 401
    assert "sign in" in r.json()["detail"].lower()


def test_session_just_inside_the_cap_still_refreshes(client, alice):
    started = datetime.now(timezone.utc) - timedelta(days=settings.session_max_days - 1)
    token = _make_token(alice[1]["id"], auth=int(started.timestamp()))
    assert client.post("/api/auth/refresh", headers=_bearer(token)).status_code == 200


def test_tokens_from_before_the_auth_claim_can_refresh(client, alice):
    legacy = _make_token(alice[1]["id"])  # no iat, no auth
    r = client.post("/api/auth/refresh", headers=_bearer(legacy))
    assert r.status_code == 200
    assert "auth" in _claims(r.json()["access_token"])


def test_refresh_is_rate_limited_per_user(client, alice, bob):
    for _ in range(20):
        assert client.post("/api/auth/refresh", headers=alice[0]).status_code == 200
    limited = client.post("/api/auth/refresh", headers=alice[0])
    assert limited.status_code == 429
    assert "Retry-After" in limited.headers
    assert client.post("/api/auth/refresh", headers=bob[0]).status_code == 200
