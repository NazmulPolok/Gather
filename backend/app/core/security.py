from datetime import datetime, timedelta, timezone

from jose import JWTError, jwt
from pwdlib import PasswordHash

from app.core.config import settings

ALGORITHM = "HS256"
password_hash = PasswordHash.recommended()

def hash_password(password: str) -> str:
    return password_hash.hash(password)

def verify_password(password: str, stored_hash: str) -> bool:
    return password_hash.verify(password, stored_hash)

def create_access_token(user_id: int, token_version: int = 0, auth_time: datetime | None = None) -> str:
    """Issue a token. ``auth_time`` is when the user actually signed in; refreshes pass the original
    value through so a session cannot be extended forever (see ``session_max_days``)."""
    now = datetime.now(timezone.utc)
    expires = now + timedelta(minutes=settings.access_token_minutes)
    claims = {
        "sub": str(user_id),
        "ver": token_version,
        "exp": expires,
        "iat": now,
        "auth": int((auth_time or now).timestamp()),
    }
    return jwt.encode(claims, settings.jwt_secret_key, algorithm=ALGORITHM)


def session_started_at(token: str) -> datetime | None:
    """When the session behind this token began (the ``auth`` claim).

    Tokens issued before the claim existed fall back to ``iat``, then to ``exp`` minus the token
    lifetime, so older tokens can still be refreshed once.
    """
    try:
        payload = jwt.decode(token, settings.jwt_secret_key, algorithms=[ALGORITHM])
        stamp = payload.get("auth") or payload.get("iat")
        if stamp is None:
            stamp = int(payload["exp"]) - settings.access_token_minutes * 60
        return datetime.fromtimestamp(int(stamp), tz=timezone.utc)
    except (JWTError, KeyError, ValueError, TypeError):
        return None


def decode_access_token(token: str) -> tuple[int, int] | None:
    """Return (user_id, token_version) for a valid, unexpired token, else None.

    Tokens issued before versioning carry no "ver" claim and count as version 0.
    """
    try:
        payload = jwt.decode(token, settings.jwt_secret_key, algorithms=[ALGORITHM])
        return int(payload["sub"]), int(payload.get("ver", 0))
    except (JWTError, KeyError, ValueError, TypeError):
        return None


def user_from_token(db, token: str):
    """Resolve a token to its user, rejecting tokens revoked by a token_version bump."""
    from app.models.user import User

    decoded = decode_access_token(token)
    if decoded is None:
        return None
    user_id, version = decoded
    user = db.get(User, user_id)
    if user is None or user.token_version != version:
        return None
    return user
