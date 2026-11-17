from collections.abc import Awaitable, Callable
from typing import Any, NoReturn, TypeVar
from uuid import uuid4

from fastapi import HTTPException

from app.schemas.error import ErrorResponse
from app.utils.request_context import get_request_id

T = TypeVar("T")


def _request_id() -> str:
    return get_request_id() or uuid4().hex


def raise_http_error(
    *, status_code: int, code: str, message: str, details: Any | None = None
) -> NoReturn:
    payload = ErrorResponse(
        code=code,
        message=message,
        request_id=_request_id(),
        details=details,
    )
    raise HTTPException(status_code=status_code, detail=payload.model_dump())


def map_value_error(
    fn: Callable[..., Awaitable[T]],
    *,
    status_code: int,
    code: str,
) -> Callable[..., Awaitable[T]]:
    async def _wrapped(*args: Any, **kwargs: Any) -> T:
        try:
            return await fn(*args, **kwargs)
        except ValueError as exc:
            raise_http_error(status_code=status_code, code=code, message=str(exc))

    return _wrapped
