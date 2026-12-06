from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone
from threading import Lock
import time

from fastapi import Request
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.submission import Submission


class RateLimitExceededError(Exception):
    """Raised when a device_id or IP exceeds the allowed submission frequency."""

    def __init__(self, message: str, retry_after_seconds: int) -> None:
        super().__init__(message)
        self.retry_after_seconds = retry_after_seconds


class _InMemoryIpWindow:
    """Thread-safe sliding window for per-IP throttling (Sprint 1 single-instance)."""

    def __init__(self) -> None:
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._lock = Lock()

    def check_and_record(self, ip: str, max_requests: int, window_seconds: int) -> None:
        now = time.monotonic()
        cutoff = now - window_seconds
        with self._lock:
            timestamps = self._hits[ip]
            while timestamps and timestamps[0] <= cutoff:
                timestamps.popleft()
            if len(timestamps) >= max_requests:
                retry_after = max(1, int(window_seconds - (now - timestamps[0])))
                raise RateLimitExceededError(
                    "Too many flood reports from this network. Please wait before submitting again.",
                    retry_after_seconds=retry_after,
                )
            timestamps.append(now)


_ip_limiter = _InMemoryIpWindow()


def extract_client_ip(request: Request) -> str:
    """Extract client IP, respecting X-Forwarded-For when deployed behind Vercel/proxies."""
    forwarded_for = request.headers.get("x-forwarded-for")
    if forwarded_for:
        first_ip = forwarded_for.split(",")[0].strip()
        if first_ip:
            return first_ip
    if request.client and request.client.host:
        return request.client.host
    return "unknown"


def enforce_submission_rate_limit(
    db: Session,
    *,
    device_id: str,
    client_ip: str,
    max_requests: int,
    window_seconds: int,
) -> None:
    """Enforce anti-abuse limits per device_id (DB-backed) and per client IP."""
    window_start = datetime.now(timezone.utc) - timedelta(seconds=window_seconds)
    recent_device_count = db.scalar(
        select(func.count(Submission.id)).where(
            Submission.device_id == device_id,
            Submission.created_at >= window_start,
        )
    ) or 0

    if recent_device_count >= max_requests:
        raise RateLimitExceededError(
            "Submission limit reached for this device. Please wait before reporting again.",
            retry_after_seconds=window_seconds,
        )

    _ip_limiter.check_and_record(
        ip=client_ip,
        max_requests=max_requests,
        window_seconds=window_seconds,
    )
