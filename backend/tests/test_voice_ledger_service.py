from __future__ import annotations

from datetime import UTC, datetime
from types import SimpleNamespace

import pytest

from app.services.voice_ledger_service import voice_ledger_service


class _FakeDB:
    def __init__(self) -> None:
        self.added: list[object] = []
        self.flush_calls = 0
        self.commit_calls = 0
        self.rollback_calls = 0
        self.scalar_queue: list[object] = []

    def add(self, obj: object) -> None:
        self.added.append(obj)

    async def flush(self) -> None:
        self.flush_calls += 1

    async def commit(self) -> None:
        self.commit_calls += 1

    async def rollback(self) -> None:
        self.rollback_calls += 1

    async def scalar(self, *_args, **_kwargs):
        if not self.scalar_queue:
            return None
        return self.scalar_queue.pop(0)


def _make_session() -> SimpleNamespace:
    return SimpleNamespace(
        session_id="vs_test_1",
        user_id=101,
        match_id=None,
        last_turn_seq=0,
        last_ingested_at=None,
    )


@pytest.mark.asyncio
async def test_commit_turn_is_idempotent_for_same_payload() -> None:
    db = _FakeDB()
    session = _make_session()
    now = datetime.now(UTC)
    db.scalar_queue.append(
        SimpleNamespace(
            sequence_no=2,
            user_transcript_final="我有点紧张",
            assistant_response_final="我们先慢一点。",
            interrupted=False,
            extraction_status="pending",
        )
    )

    result = await voice_ledger_service.commit_turn(
        db=db,
        session=session,
        turn_id="turn_2",
        sequence_no=2,
        user_transcript_final="我有点紧张",
        assistant_response_final="我们先慢一点。",
        interrupted=False,
        started_at=now,
        ended_at=now,
        provider_latency_ms=120,
        provider_meta_json={"provider": "doubao-realtime"},
    )

    assert result.accepted is True
    assert result.created is False
    assert result.extraction_status == "pending"
    assert db.added == []
    assert db.flush_calls == 0
    assert db.commit_calls == 0


@pytest.mark.asyncio
async def test_commit_turn_rejects_same_turn_id_with_different_payload() -> None:
    db = _FakeDB()
    session = _make_session()
    now = datetime.now(UTC)
    db.scalar_queue.append(
        SimpleNamespace(
            sequence_no=2,
            user_transcript_final="我有点紧张",
            assistant_response_final="我们先慢一点。",
            interrupted=False,
            extraction_status="pending",
        )
    )

    with pytest.raises(ValueError, match="TURN_CONFLICT"):
        await voice_ledger_service.commit_turn(
            db=db,
            session=session,
            turn_id="turn_2",
            sequence_no=2,
            user_transcript_final="我有点紧张",
            assistant_response_final="我们继续。",
            interrupted=False,
            started_at=now,
            ended_at=now,
            provider_latency_ms=120,
            provider_meta_json={"provider": "doubao-realtime"},
        )

    assert db.added == []
    assert db.flush_calls == 0
    assert db.commit_calls == 0
