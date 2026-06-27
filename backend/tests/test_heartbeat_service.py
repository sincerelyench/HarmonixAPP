from __future__ import annotations

from datetime import UTC, datetime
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


class _FakeReadReceiptDB:
    """Supports the auth scalar, the read-marking update, commit, and the list scalars."""

    def __init__(self, match: object, rows: list) -> None:
        self.match = match
        self.rows = rows
        self.committed = False
        self.executed = False

    async def scalar(self, *_args, **_kwargs):
        return self.match

    async def execute(self, *_args, **_kwargs):
        self.executed = True
        return SimpleNamespace(rowcount=len([r for r in self.rows if r.read_at is not None]))

    async def commit(self) -> None:
        self.committed = True

    async def scalars(self, *_args, **_kwargs):
        return iter(self.rows)


@pytest.mark.asyncio
async def test_list_messages_marks_peer_read_and_returns_read_at() -> None:
    match = SimpleNamespace(id=301, user_low=101, user_high=102, status="heartbeat")
    now = datetime.now(UTC)
    rows = [
        SimpleNamespace(id=1, match_id=301, sender_user_id=102, content="hi", created_at=now, read_at=now),
        SimpleNamespace(id=2, match_id=301, sender_user_id=101, content="yo", created_at=now, read_at=None),
    ]
    db = _FakeReadReceiptDB(match, rows)

    items = await heartbeat_service.list_messages(db=db, match_id=301, user_id=101)

    assert db.executed is True
    assert db.committed is True
    assert items[0].read_at == now
    assert items[1].read_at is None

