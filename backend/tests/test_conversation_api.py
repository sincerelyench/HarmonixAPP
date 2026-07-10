from __future__ import annotations

from dataclasses import dataclass
from datetime import UTC, datetime

from fastapi.testclient import TestClient

from app.api.deps import get_current_user
from app.db.database import get_db_session
from app.main import app


async def _noop() -> None:
    return None


class _DummyDB:
    pass


@dataclass
class _FakeConversationSession:
    session_id: str
    user_id: int
    mode: str
    status: str
    title: str | None
    match_id: int | None
    metadata_json: dict | None
    created_at: datetime
    updated_at: datetime
    finalized_at: datetime | None
    last_turn_seq: int
    last_turn_at: datetime | None


@dataclass
class _FakeConversationTurn:
    turn_id: str
    sequence_no: int
    role: str
    content: str
    input_channel: str
    interrupted: bool
    started_at: datetime
    ended_at: datetime
    created_at: datetime


def _install_overrides() -> None:
    async def _current_user_override() -> int:
        return 101

    async def _db_override():
        yield _DummyDB()

    app.dependency_overrides[get_current_user] = _current_user_override
    app.dependency_overrides[get_db_session] = _db_override


def _clear_overrides() -> None:
    app.dependency_overrides.clear()


def test_conversation_create_and_get(monkeypatch) -> None:
    monkeypatch.setattr("app.main.init_db", _noop)
    monkeypatch.setattr("app.main.init_redis", _noop)
    monkeypatch.setattr("app.main.close_db", _noop)
    monkeypatch.setattr("app.main.close_redis", _noop)

    session = _FakeConversationSession(
        session_id="ai_session_1",
        user_id=101,
        mode="companion",
        status="active",
        title="和 AI 聊聊",
        match_id=None,
        metadata_json={"entry": "discover"},
        created_at=datetime.now(UTC),
        updated_at=datetime.now(UTC),
        finalized_at=None,
        last_turn_seq=2,
        last_turn_at=datetime.now(UTC),
    )
    turns = [
        _FakeConversationTurn(
            turn_id="turn_1",
            sequence_no=1,
            role="user",
            content="你好",
            input_channel="text",
            interrupted=False,
            started_at=datetime.now(UTC),
            ended_at=datetime.now(UTC),
            created_at=datetime.now(UTC),
        )
    ]

    async def _create_session(**_kwargs):
        return session

    async def _get_session(**_kwargs):
        return session

    async def _list_turns(**_kwargs):
        return turns

    monkeypatch.setattr("app.api.conversation.conversation_service.create_session", _create_session)
    monkeypatch.setattr("app.api.conversation.conversation_service.get_session", _get_session)
    monkeypatch.setattr("app.api.conversation.conversation_service.list_turns", _list_turns)

    _install_overrides()
    try:
        with TestClient(app) as client:
            create_resp = client.post(
                "/ha/api/v1/conversation/sessions",
                json={"mode": "companion", "title": "和 AI 聊聊", "metadata": {"entry": "discover"}},
            )
            detail_resp = client.get("/ha/api/v1/conversation/sessions/ai_session_1")
        assert create_resp.status_code == 200
        assert create_resp.json()["session_id"] == "ai_session_1"
        assert detail_resp.status_code == 200
        assert detail_resp.json()["turns"][0]["content"] == "你好"
    finally:
        _clear_overrides()


def test_conversation_append_turn_and_finalize(monkeypatch) -> None:
    monkeypatch.setattr("app.main.init_db", _noop)
    monkeypatch.setattr("app.main.init_redis", _noop)
    monkeypatch.setattr("app.main.close_db", _noop)
    monkeypatch.setattr("app.main.close_redis", _noop)

    session = _FakeConversationSession(
        session_id="ai_session_2",
        user_id=101,
        mode="onboarding",
        status="active",
        title=None,
        match_id=None,
        metadata_json=None,
        created_at=datetime.now(UTC),
        updated_at=datetime.now(UTC),
        finalized_at=None,
        last_turn_seq=0,
        last_turn_at=None,
    )
    turn = _FakeConversationTurn(
        turn_id="turn_2",
        sequence_no=1,
        role="user",
        content="我想聊聊我自己",
        input_channel="text",
        interrupted=False,
        started_at=datetime.now(UTC),
        ended_at=datetime.now(UTC),
        created_at=datetime.now(UTC),
    )
    finalized = _FakeConversationSession(
        session_id="ai_session_2",
        user_id=101,
        mode="onboarding",
        status="finalized",
        title=None,
        match_id=None,
        metadata_json=None,
        created_at=session.created_at,
        updated_at=datetime.now(UTC),
        finalized_at=datetime.now(UTC),
        last_turn_seq=1,
        last_turn_at=datetime.now(UTC),
    )

    async def _get_session(**_kwargs):
        return session

    async def _append_turn(**_kwargs):
        return turn

    async def _finalize_session(**_kwargs):
        return finalized

    monkeypatch.setattr("app.api.conversation.conversation_service.get_session", _get_session)
    monkeypatch.setattr("app.api.conversation.conversation_service.append_turn", _append_turn)
    monkeypatch.setattr("app.api.conversation.conversation_service.finalize_session", _finalize_session)

    _install_overrides()
    try:
        with TestClient(app) as client:
            turn_resp = client.post(
                "/ha/api/v1/conversation/sessions/ai_session_2/turns",
                json={"role": "user", "content": "我想聊聊我自己", "input_channel": "text"},
            )
            finalize_resp = client.post(
                "/ha/api/v1/conversation/sessions/ai_session_2/finalize",
                json={"reason": "user_ended"},
            )
        assert turn_resp.status_code == 200
        assert turn_resp.json()["turn"]["turn_id"] == "turn_2"
        assert finalize_resp.status_code == 200
        assert finalize_resp.json()["status"] == "finalized"
    finally:
        _clear_overrides()


def test_conversation_clear_all_reports_profile_and_memory_will_be_cleared(monkeypatch) -> None:
    monkeypatch.setattr("app.main.init_db", _noop)
    monkeypatch.setattr("app.main.init_redis", _noop)
    monkeypatch.setattr("app.main.close_db", _noop)
    monkeypatch.setattr("app.main.close_redis", _noop)

    async def _get_clear_statistics(**_kwargs):
        return {
            "total_sessions": 3,
            "onboarding_risk_count": 1,
            "memory_risk_count": 2,
        }

    async def _archive_all_sessions(**_kwargs):
        return 3

    monkeypatch.setattr("app.api.conversation.conversation_service.get_clear_statistics", _get_clear_statistics)
    monkeypatch.setattr("app.api.conversation.conversation_service.archive_all_sessions", _archive_all_sessions)

    _install_overrides()
    try:
        with TestClient(app) as client:
            response = client.post("/ha/api/v1/conversation/sessions/clear")
        assert response.status_code == 200
        payload = response.json()
        assert payload["archived_count"] == 3
        assert "同时清空已生成的人格画像与记忆" in payload["warning_message"]
        assert "不会自动删除" not in payload["warning_message"]
    finally:
        _clear_overrides()
