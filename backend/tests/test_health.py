import pytest
from fastapi import HTTPException

from app.main import healthz
from app.schemas.error import ErrorResponse
from app.utils.request_context import set_request_id
from app.utils.errors import raise_http_error


def test_error_generates_request_id_when_missing() -> None:
    with pytest.raises(HTTPException) as exc_info:
        raise_http_error(status_code=400, code="X", message="oops")

    detail = exc_info.value.detail
    assert isinstance(detail, dict)
    payload = ErrorResponse.model_validate(detail)
    assert payload.request_id
    assert len(payload.request_id) >= 8


@pytest.mark.smoke
@pytest.mark.asyncio
async def test_healthz() -> None:
    assert await healthz() == {"status": "ok"}


def test_error_uses_request_context_id() -> None:
    set_request_id("req_abc123")
    with pytest.raises(HTTPException) as exc_info:
        raise_http_error(
            status_code=400,
            code="TEST_CODE",
            message="bad input",
            details={"field": "x"},
        )

    detail = exc_info.value.detail
    assert isinstance(detail, dict)
    payload = ErrorResponse.model_validate(detail)
    assert payload.request_id == "req_abc123"
    assert payload.code == "TEST_CODE"
