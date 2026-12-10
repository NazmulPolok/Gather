"""Small in-process sliding-window rate limiter for abuse-prone endpoints.

Limits are per client IP and per process. If the API is scaled to several
workers or containers, swap the storage for Redis (see ``app.core.cache``).
"""
from collections import defaultdict, deque
from threading import Lock
import time

from fastapi import Depends, HTTPException, Request, status

from app.core.dependencies import get_current_user
from app.models.user import User


class RateLimiter:
    def __init__(self, max_requests: int, window_seconds: int, name: str) -> None:
        self.max_requests = max_requests
        self.window = window_seconds
        self.name = name
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._lock = Lock()

    def __call__(self, request: Request) -> None:
        self.hit(request.client.host if request.client else "unknown")

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()

    def hit(self, key: str) -> None:
        now = time.monotonic()
        with self._lock:
            hits = self._hits[key]
            while hits and now - hits[0] > self.window:
                hits.popleft()
            if len(hits) >= self.max_requests:
                retry_after = max(1, int(self.window - (now - hits[0])))
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail="Too many attempts. Please wait a bit and try again.",
                    headers={"Retry-After": str(retry_after)},
                )
            hits.append(now)


login_limit = RateLimiter(max_requests=10, window_seconds=60, name="login")
signup_limit = RateLimiter(max_requests=5, window_seconds=300, name="signup")
otp_limit = RateLimiter(max_requests=5, window_seconds=300, name="otp")


class UserRateLimiter(RateLimiter):
    """Same sliding window, keyed by the signed-in user instead of the IP (shared NATs, mobile)."""

    def __call__(self, user: User = Depends(get_current_user)) -> None:  # type: ignore[override]
        self.hit(f"user:{user.id}")


join_limit = UserRateLimiter(max_requests=20, window_seconds=60, name="join")  # invite codes are guessable by brute force
refresh_limit = UserRateLimiter(max_requests=20, window_seconds=60, name="refresh")
message_limit = UserRateLimiter(max_requests=30, window_seconds=10, name="message")
upload_limit = UserRateLimiter(max_requests=30, window_seconds=60, name="upload")
friend_request_limit = UserRateLimiter(max_requests=30, window_seconds=60, name="friend_request")
report_limit = UserRateLimiter(max_requests=20, window_seconds=60, name="report")

ALL_LIMITERS = (login_limit, signup_limit, otp_limit, refresh_limit, join_limit, message_limit, upload_limit, friend_request_limit, report_limit)
