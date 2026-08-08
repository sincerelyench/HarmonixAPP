"""Lightweight Redis-backed rate limiter for LLM-heavy endpoints.

Returns True when the request is allowed, False when the limit is exceeded.
Fails open (allow) if Redis is unavailable so a Redis outage does not block product.
"""

from __future__ import annotations

import logging
import time

from app.db.redis import _get_redis_or_none

logger = logging.getLogger(__name__)


async def allow_request(
    key: str,
    *,
    limit: int,
    window_seconds: int,
) -> tuple[bool, int]:
    """Increment a fixed-window counter.

    Returns ``(allowed, remaining)``. ``remaining`` is ≥0 when allowed;
    when denied, remaining is 0.
    """
    if limit <= 0 or window_seconds <= 0:
        return True, limit

    client = _get_redis_or_none()
    if client is None:
        return True, limit

    redis_key = f"rate:{key}"
    try:
        count = await client.incr(redis_key)
        if count == 1:
            await client.expire(redis_key, window_seconds)
        remaining = max(0, limit - int(count))
        if int(count) > limit:
            return False, 0
        return True, remaining
    except Exception as exc:
        logger.warning("rate_limit.redis_unavailable key=%s error=%s", key, exc)
        return True, limit


def day_bucket(now: float | None = None) -> str:
    ts = int(now if now is not None else time.time())
    return time.strftime("%Y%m%d", time.gmtime(ts))


def hour_bucket(now: float | None = None) -> str:
    ts = int(now if now is not None else time.time())
    return time.strftime("%Y%m%d%H", time.gmtime(ts))
