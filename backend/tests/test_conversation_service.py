from __future__ import annotations

from datetime import UTC, datetime
from types import SimpleNamespace

import pytest

from app.config import get_settings
from app.services.conversation_service import ConversationTurnConflictError, conversation_service
from app.utils.profile_embedding import profile_embedding_cache_key


class _FakeDB:
    def __init__(self) -> None:
        self.added: list[object] = []
        self.flush_calls = 0
        self.commit_calls = 0
        self.execute_calls: list[object] = []
        self.scalar_queue: list[object] = []
        self.scalars_queue: list[list[object]] = []

    def add(self, obj: object) -> None:
        self.added.append(obj)

    async def flush(self) -> None:
        self.flush_calls += 1

    async def commit(self) -> None:
        self.commit_calls += 1

    async def rollback(self) -> None:
        return None

    async def execute(self, stmt, *_args, **_kwargs):
        self.execute_calls.append(stmt)
        return []

    async def scalar(self, *_args, **_kwargs):
        if not self.scalar_queue:
            return None
        return self.scalar_queue.pop(0)

    async def scalars(self, *_args, **_kwargs):
        if not self.scalars_queue:
            return []
        return self.scalars_queue.pop(0)


@pytest.mark.asyncio
async def test_create_session_creates_active_ai_session() -> None:
    db = _FakeDB()

    session = await conversation_service.create_session(
        db=db,
        user_id=101,
        mode="onboarding",
        title="认识真实的你",
        match_id=None,
        metadata_json={"source": "intro"},
    )

    assert session.user_id == 101
    assert session.mode == "onboarding"
    assert session.status == "active"
    assert session.title == "认识真实的你"
    assert session.last_turn_seq == 0
    assert session.session_id
    assert db.flush_calls == 1
    assert db.commit_calls == 1


@pytest.mark.asyncio
async def test_append_turn_increments_sequence_and_updates_session() -> None:
    db = _FakeDB()
    session = SimpleNamespace(
        session_id="ai_session_1",
        user_id=101,
        mode="companion",
        match_id=None,
        status="active",
        last_turn_seq=0,
        last_turn_at=None,
        updated_at=None,
    )

    turn = await conversation_service.append_turn(
        db=db,
        session=session,
        role="user",
        content="你好",
        input_channel="text",
        interrupted=False,
        started_at=None,
        ended_at=None,
        provider_meta_json={"source": "text_input"},
    )

    assert turn.session_id == "ai_session_1"
    assert turn.sequence_no == 1
    assert turn.role == "user"
    assert turn.content == "你好"
    assert turn.input_channel == "text"
    assert session.last_turn_seq == 1
    assert session.last_turn_at is not None
    assert db.flush_calls == 1
    assert db.commit_calls == 1


@pytest.mark.asyncio
async def test_append_turn_accepts_same_stable_id_and_payload() -> None:
    db = _FakeDB()
    existing = SimpleNamespace(
        session_id="ai_session_1",
        turn_id="stable_turn_1",
        role="user",
        content="你好",
        input_channel="voice",
        interrupted=False,
    )
    db.scalar_queue.append(existing)
    session = SimpleNamespace(session_id="ai_session_1")

    result = await conversation_service.append_turn(
        db=db,
        session=session,
        role="user",
        content="你好",
        input_channel="voice",
        interrupted=False,
        turn_id="stable_turn_1",
    )

    assert result is existing
    assert db.added == []
    assert db.flush_calls == 0
    assert db.commit_calls == 0


@pytest.mark.asyncio
async def test_append_turn_rejects_stable_id_payload_conflict() -> None:
    db = _FakeDB()
    db.scalar_queue.append(
        SimpleNamespace(
            session_id="ai_session_1",
            turn_id="stable_turn_1",
            role="user",
            content="原始内容",
            input_channel="voice",
            interrupted=False,
        )
    )
    session = SimpleNamespace(session_id="ai_session_1")

    with pytest.raises(ConversationTurnConflictError, match="AI_TURN_CONFLICT"):
        await conversation_service.append_turn(
            db=db,
            session=session,
            role="user",
            content="冲突内容",
            input_channel="voice",
            interrupted=False,
            turn_id="stable_turn_1",
        )

    assert db.added == []
    assert db.flush_calls == 0
    assert db.commit_calls == 0


@pytest.mark.asyncio
async def test_list_turns_returns_rows_from_db() -> None:
    db = _FakeDB()
    turns = [
        SimpleNamespace(sequence_no=1, role="user", content="hi"),
        SimpleNamespace(sequence_no=2, role="assistant", content="hello"),
    ]
    db.scalars_queue.append(turns)

    result = await conversation_service.list_turns(db=db, session_id="ai_session_1", limit=20)

    assert result == turns


@pytest.mark.asyncio
async def test_get_session_returns_matching_session() -> None:
    db = _FakeDB()
    expected = SimpleNamespace(session_id="ai_session_1", user_id=101)
    db.scalar_queue.append(expected)

    result = await conversation_service.get_session(db=db, session_id="ai_session_1")

    assert result is expected


@pytest.mark.asyncio
async def test_finalize_session_marks_session_finalized() -> None:
    db = _FakeDB()
    session = SimpleNamespace(
        status="active",
        finalized_at=None,
        updated_at=None,
    )

    result = await conversation_service.finalize_session(db=db, session=session)

    assert result.status == "finalized"
    assert result.finalized_at is not None
    assert isinstance(result.finalized_at, datetime)
    assert result.finalized_at.tzinfo == UTC
    assert db.commit_calls == 1


@pytest.mark.asyncio
async def test_archive_all_sessions_clears_profile_embedding_memories_and_resets_onboarding(
    monkeypatch,
) -> None:
    db = _FakeDB()
    sessions = [
        SimpleNamespace(session_id="ai_session_1", status="active", updated_at=None),
        SimpleNamespace(session_id="ai_session_2", status="finalized", updated_at=None),
    ]
    db.scalars_queue.append(sessions)
    deleted_cache_keys: list[tuple[str, ...]] = []

    async def _cache_delete(*keys: str) -> None:
        deleted_cache_keys.append(keys)

    monkeypatch.setattr("app.services.conversation_service.cache_delete", _cache_delete)

    count = await conversation_service.archive_all_sessions(db=db, user_id=101)

    assert count == 2
    assert [session.status for session in sessions] == ["archived", "archived"]
    assert all(session.updated_at is not None for session in sessions)
    assert db.commit_calls == 1
    assert deleted_cache_keys == [
        (
            "traits:101",
            profile_embedding_cache_key(101, get_settings().doubao_embedding_model),
            "matches:101",
        )
    ]

    executed_sql = [str(stmt) for stmt in db.execute_calls]
    assert any("DELETE FROM user_traits" in sql for sql in executed_sql)
    assert any("DELETE FROM user_embeddings" in sql for sql in executed_sql)
    assert any("DELETE FROM user_trait_refresh_candidates" in sql for sql in executed_sql)
    assert any("UPDATE user_memories SET" in sql and "is_deleted" in sql for sql in executed_sql)
    assert any("UPDATE users SET" in sql and "onboarding_stage" in sql for sql in executed_sql)
