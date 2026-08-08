from __future__ import annotations

from types import SimpleNamespace

import pytest

from app.services.decision_engine import decision_engine_service


class _FakeDB:
    def __init__(self, match: object | None) -> None:
        self.match = match

    async def scalar(self, *_args, **_kwargs):
        return self.match


@pytest.mark.smoke
@pytest.mark.asyncio
async def test_analyze_match_rejects_non_member() -> None:
    db = _FakeDB(SimpleNamespace(id=301, user_low=101, user_high=102, status="mutual"))

    with pytest.raises(PermissionError, match="not part"):
        await decision_engine_service.analyze_match(
            db=db, match_id=301, requesting_user_id=999
        )


@pytest.mark.asyncio
async def test_analyze_match_missing_match_raises_value_error() -> None:
    db = _FakeDB(None)

    with pytest.raises(ValueError, match="not found"):
        await decision_engine_service.analyze_match(
            db=db, match_id=301, requesting_user_id=101
        )
