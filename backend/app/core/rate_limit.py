"""Small in-process sliding-window rate limiter for abuse-prone endpoints.

Limits are per client IP and per process. If the API is scaled to several
workers or containers, swap the storage for Redis (see ``app.core.cache``).
"""
from collections import defaultdict, deque
from threading import Lock
import time

from fastapi import HTTPException, Request, status


class RateLimiter:
    def __init__(self, max_requests: int, window_seconds: int, name: str) -> None:
        self.max_requests = max_requests
        self.window = window_seconds
        self.name = name
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._lock = Lock()

    def __call__(self, request: Request) -> None:
        key = request.client.host if request.client else "unknown"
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
