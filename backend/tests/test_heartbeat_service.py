from __future__ import annotations

from types import SimpleNamespace

import pytest

from app.services.heartbeat_service import heartbeat_service


class _FakeDB:
    def __init__(self, match: object | None) -> None:
        self.match = match

    async def scalar(self, *_args, **_kwargs):
        return self.match


@pytest.mark.asyncio
async def test_heartbeat_messages_require_match_membership() -> None:
    db = _FakeDB(SimpleNamespace(id=301, user_low=101, user_high=102, status="heartbeat"))

    with pytest.raises(PermissionError, match="not part"):
        await heartbeat_service.list_messages(db=db, match_id=301, user_id=999)


@pytest.mark.asyncio
async def test_heartbeat_messages_require_heartbeat_status() -> None:
    db = _FakeDB(SimpleNamespace(id=301, user_low=101, user_high=102, status="mutual"))

    with pytest.raises(ValueError, match="heartbeat status"):
        await heartbeat_service.list_messages(db=db, match_id=301, user_id=101)


@pytest.mark.asyncio
async def test_heartbeat_send_rejects_blank_content() -> None:
    db = _FakeDB(SimpleNamespace(id=301, user_low=101, user_high=102, status="heartbeat"))

    with pytest.raises(ValueError, match="不能为空"):
        await heartbeat_service.send_message(
            db=db, match_id=301, sender_user_id=101, content="   \n\t  "
        )

