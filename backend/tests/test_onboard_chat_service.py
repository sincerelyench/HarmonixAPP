from __future__ import annotations

from datetime import UTC, datetime
from types import SimpleNamespace

import pytest

from app.services.onboard_chat_service import OnboardSession, onboard_chat_service


@pytest.mark.asyncio
async def test_stream_chat_turn_mirrors_final_turns_to_conversation(monkeypatch) -> None:
    session = OnboardSession(session_id="onboard_1", user_id=101)
    recorded_appends: list[dict] = []
    created_sessions: list[dict] = []

    async def _load_session(_user_id: int):
        return session

    async def _save_session(_session: OnboardSession) -> None:
        return None

    async def _run_steering_check(_session: OnboardSession):
        return None

    async def _detect_topics(_user_message: str, _ai_reply: str, _session: OnboardSession):
        return []

    async def _get_conversation_session(**_kwargs):
        return None

    async def _create_conversation_session(**kwargs):
        created_sessions.append(kwargs)
        return SimpleNamespace(session_id=kwargs["session_id"], user_id=kwargs["user_id"], match_id=None)

    async def _append_conversation_turn(**kwargs):
        recorded_appends.append(kwargs)
        return SimpleNamespace(turn_id=f"turn_{len(recorded_appends)}")

    async def _stream_with_messages(_messages):
        for chunk in ["谢谢你愿意说", "，我们慢慢来。"]:
            yield chunk

    monkeypatch.setattr("app.services.onboard_chat_service._load_session", _load_session)
    monkeypatch.setattr("app.services.onboard_chat_service._save_session", _save_session)
    monkeypatch.setattr("app.services.onboard_chat_service._run_steering_check", _run_steering_check)
    monkeypatch.setattr("app.services.onboard_chat_service._detect_topics", _detect_topics)
    monkeypatch.setattr("app.services.onboard_chat_service.conversation_service.get_session", _get_conversation_session)
    monkeypatch.setattr("app.services.onboard_chat_service.conversation_service.create_session", _create_conversation_session)
    monkeypatch.setattr("app.services.onboard_chat_service.conversation_service.append_turn", _append_conversation_turn)
    monkeypatch.setattr(onboard_chat_service, "_stream_with_messages", _stream_with_messages)

    events = []
    async for chunk in await onboard_chat_service.stream_chat_turn(
        user_id=101,
        user_message="我有点不知道怎么表达自己",
        session_id="onboard_1",
        db=object(),
    ):
        events.append(chunk)

    assert len(recorded_appends) == 2
    assert created_sessions[0]["metadata_json"]["phase"] == session.phase
    assert created_sessions[0]["metadata_json"]["message_count"] == session.message_count
    assert recorded_appends[0]["role"] == "user"
    assert recorded_appends[0]["content"] == "我有点不知道怎么表达自己"
    assert recorded_appends[1]["role"] == "assistant"
    assert recorded_appends[1]["content"] == "谢谢你愿意说，我们慢慢来。"
    assert any('"type": "meta"' in event for event in events)
    assert any('"type": "done"' in event for event in events)


@pytest.mark.asyncio
async def test_get_or_create_session_restores_from_canonical_when_redis_missing(monkeypatch) -> None:
    now = datetime.now(UTC)
    canonical_session = SimpleNamespace(
        session_id="onboard_canonical_1",
        user_id=101,
        mode="onboarding",
        status="active",
        title=None,
        match_id=None,
        metadata_json={
            "source": "onboard_session",
            "phase": "deepening",
            "covered_topics": ["self_awareness", "relationship_vision"],
            "can_extract": True,
            "message_count": 2,
        },
        created_at=now,
        updated_at=now,
    )
    canonical_turns = [
        SimpleNamespace(role="assistant", content="你好呀，我们慢慢聊。"),
        SimpleNamespace(role="user", content="我比较在意关系里的安全感。"),
        SimpleNamespace(role="assistant", content="那你通常怎么判断自己是否被理解？"),
    ]

    async def _load_session(_user_id: int):
        return None

    async def _list_conversation_sessions(**_kwargs):
        return [canonical_session]

    async def _list_conversation_turns(**_kwargs):
        return canonical_turns

    monkeypatch.setattr("app.services.onboard_chat_service._load_session", _load_session)
    monkeypatch.setattr("app.services.onboard_chat_service.conversation_service.list_sessions", _list_conversation_sessions)
    monkeypatch.setattr("app.services.onboard_chat_service.conversation_service.list_turns", _list_conversation_turns)

    session, opening_message = await onboard_chat_service.get_or_create_session(user_id=101, db=object())

    assert session.session_id == "onboard_canonical_1"
    assert session.phase == "deepening"
    assert session.covered_topics == ["self_awareness", "relationship_vision"]
    assert session.can_extract is True
    assert session.message_count == 2
    assert session.history[0]["content"] == "你好呀，我们慢慢聊。"
    assert opening_message == "那你通常怎么判断自己是否被理解？"


@pytest.mark.asyncio
async def test_delete_session_finalizes_canonical_onboarding_session(monkeypatch) -> None:
    canonical_session = SimpleNamespace(session_id="onboard_canonical_1", status="active")
    finalized: list[str] = []

    async def _cache_delete(_key: str) -> None:
        return None

    async def _list_conversation_sessions(**_kwargs):
        return [canonical_session]

    async def _finalize_conversation_session(**kwargs):
        finalized.append(kwargs["session"].session_id)
        kwargs["session"].status = "finalized"
        return kwargs["session"]

    monkeypatch.setattr("app.db.redis.cache_delete", _cache_delete)
    monkeypatch.setattr("app.services.onboard_chat_service.conversation_service.list_sessions", _list_conversation_sessions)
    monkeypatch.setattr("app.services.onboard_chat_service.conversation_service.finalize_session", _finalize_conversation_session)

    await onboard_chat_service.delete_session(101)

    assert finalized == ["onboard_canonical_1"]
