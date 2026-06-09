from __future__ import annotations

from datetime import UTC, datetime
from types import SimpleNamespace

import pytest

from app.services.onboard_chat_service import (
    OnboardSession,
    _build_opening_prompt,
    onboard_chat_service,
)


def test_build_opening_prompt_requires_identity_purpose_and_easy_entry() -> None:
    prompt = _build_opening_prompt("小雨", 29, "female")

    assert "昵称：小雨" in prompt
    assert "建立更准确的匹配档案" in prompt
    assert "固定句式" in prompt


@pytest.mark.asyncio
async def test_generate_opening_fallback_uses_product_style_opening(monkeypatch) -> None:
    async def _generate_via_responses(**_kwargs) -> str:
        raise RuntimeError("responses unavailable")

    async def _generate_via_chat_completions(**_kwargs) -> str:
        raise RuntimeError("chat unavailable")

    monkeypatch.setattr(
        "app.services.onboard_chat_service.llm_service._generate_via_responses",
        _generate_via_responses,
    )
    monkeypatch.setattr(
        "app.services.onboard_chat_service.llm_service._generate_via_chat_completions",
        _generate_via_chat_completions,
    )

    user = SimpleNamespace(nickname="小雨", age=29, gender="female")

    opening = await onboard_chat_service._generate_opening(user)

    assert opening.startswith("你好，小雨，我是合拍语音助手")
    assert "更准确地了解你" in opening
    assert "最近的状态开始聊" in opening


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
async def test_record_topics_from_turn_updates_coverage_without_history(monkeypatch) -> None:
    session = OnboardSession(session_id="onboard_listening_1", user_id=101)
    saved: list[OnboardSession] = []

    async def _load_session(_user_id: int):
        return session

    async def _save_session(s: OnboardSession) -> None:
        saved.append(s)

    async def _detect_topics(_user_message: str, _ai_reply: str, _session: OnboardSession):
        return ["work_identity"]

    async def _update_canonical_metadata(**_kwargs):
        return None

    monkeypatch.setattr("app.services.onboard_chat_service._load_session", _load_session)
    monkeypatch.setattr("app.services.onboard_chat_service._save_session", _save_session)
    monkeypatch.setattr("app.services.onboard_chat_service._detect_topics", _detect_topics)
    monkeypatch.setattr(onboard_chat_service, "_update_canonical_metadata", _update_canonical_metadata)

    await onboard_chat_service.record_topics_from_turn(
        user_id=101,
        user_message="我平时做产品经理，节奏挺快的。",
        assistant_message="",
        db=object(),
    )

    assert "work_identity" in session.covered_topics
    assert session.can_extract is False
    # Listening must not append the turn into the onboarding history.
    assert session.history == []
    assert session.message_count == 0
    assert saved and saved[0] is session


@pytest.mark.asyncio
async def test_record_topics_from_turn_skips_when_no_new_topics(monkeypatch) -> None:
    session = OnboardSession(session_id="onboard_listening_2", user_id=101)
    saved: list[OnboardSession] = []

    async def _load_session(_user_id: int):
        return session

    async def _save_session(s: OnboardSession) -> None:
        saved.append(s)

    async def _detect_topics(_user_message: str, _ai_reply: str, _session: OnboardSession):
        return []

    monkeypatch.setattr("app.services.onboard_chat_service._load_session", _load_session)
    monkeypatch.setattr("app.services.onboard_chat_service._save_session", _save_session)
    monkeypatch.setattr("app.services.onboard_chat_service._detect_topics", _detect_topics)

    await onboard_chat_service.record_topics_from_turn(
        user_id=101,
        user_message="嗯嗯。",
        assistant_message="",
        db=object(),
    )

    assert session.covered_topics == []
    assert saved == []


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
async def test_delete_session_archives_canonical_onboarding_session(monkeypatch) -> None:
    canonical_session = SimpleNamespace(session_id="onboard_canonical_1", status="active")
    archived: list[str] = []

    async def _cache_delete(_key: str) -> None:
        return None

    async def _list_conversation_sessions(**_kwargs):
        return [canonical_session]

    async def _archive_conversation_session(**kwargs):
        archived.append(kwargs["session"].session_id)
        kwargs["session"].status = "archived"
        return kwargs["session"]

    monkeypatch.setattr("app.db.redis.cache_delete", _cache_delete)
    monkeypatch.setattr("app.services.onboard_chat_service.conversation_service.list_sessions", _list_conversation_sessions)
    monkeypatch.setattr("app.services.onboard_chat_service.conversation_service.archive_session", _archive_conversation_session)

    await onboard_chat_service.delete_session(101)

    assert archived == ["onboard_canonical_1"]
