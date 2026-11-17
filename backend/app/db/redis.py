import json
import logging
from collections.abc import Awaitable, Callable
from functools import wraps
from typing import Any, ParamSpec, TypeVar, cast

import redis.asyncio as redis

from app.config import get_settings

settings = get_settings()

_redis_client: redis.Redis | None = None

P = ParamSpec("P")
R = TypeVar("R")

logger = logging.getLogger(__name__)


async def init_redis() -> None:
    global _redis_client
    if _redis_client is None:
        try:
            client = redis.from_url(settings.redis_url, decode_responses=True)
            await client.ping()
            _redis_client = client
        except Exception as exc:
            logger.warning("redis.init_failed error=%s — running without cache", exc)


async def close_redis() -> None:
    global _redis_client
    if _redis_client is not None:
        try:
            await _redis_client.aclose()
        except Exception:
            pass
        _redis_client = None


def _get_redis_or_none() -> redis.Redis | None:
    """Return the Redis client if available, or None for graceful degradation."""
    return _redis_client


def cached(
    ttl_seconds: int, key_builder: Callable[P, str]
) -> Callable[[Callable[P, Awaitable[R]]], Callable[P, Awaitable[R]]]:
    def decorator(func: Callable[P, Awaitable[R]]) -> Callable[P, Awaitable[R]]:
        @wraps(func)
        async def wrapper(*args: P.args, **kwargs: P.kwargs) -> R:
            client = _get_redis_or_none()
            if client is None:
                return await func(*args, **kwargs)

            cache_key = key_builder(*args, **kwargs)
            try:
                cached_payload = await client.get(cache_key)
                if cached_payload is not None:
                    return cast(R, json.loads(cached_payload))
            except Exception as exc:
                logger.warning("redis.cache_get_failed key=%s error=%s", cache_key, exc)

            result = await func(*args, **kwargs)

            try:
                await client.set(cache_key, json.dumps(result), ex=ttl_seconds)
            except Exception as exc:
                logger.warning("redis.cache_set_failed key=%s error=%s", cache_key, exc)

            return result

        return wrapper

    return decorator


async def cache_set_json(key: str, value: Any, ttl_seconds: int) -> None:
    client = _get_redis_or_none()
    if client is None:
        return
    try:
        await client.set(key, json.dumps(value), ex=ttl_seconds)
    except Exception as exc:
        logger.warning("redis.cache_set_failed key=%s error=%s", key, exc)


async def cache_get_json(key: str) -> Any | None:
    client = _get_redis_or_none()
    if client is None:
        return None
    try:
        payload = await client.get(key)
        if payload is None:
            return None
        return cast(Any, json.loads(payload))
    except Exception as exc:
        logger.warning("redis.cache_get_failed key=%s error=%s", key, exc)
        return None


async def cache_delete(*keys: str) -> int:
    if not keys:
        return 0
    client = _get_redis_or_none()
    if client is None:
        return 0
    try:
        return int(await client.delete(*keys))
    except Exception as exc:
        logger.warning("redis.cache_delete_failed keys=%s error=%s", keys, exc)
        return 0
