from __future__ import annotations

from types import SimpleNamespace

import pytest

from app.services.conversation_extraction_service import conversation_extraction_service


@pytest.mark.asyncio
async def test_run_for_session_prefers_canonical_history(monkeypatch) -> None:
    async def _get_session(**_kwargs):
        return SimpleNamespace(session_id="s1")

    async def _list_turns(**_kwargs):
        return [
            SimpleNamespace(role="user", content="我最近有点焦虑"),
            SimpleNamespace(role="assistant", content="听起来你压力不小"),
            SimpleNamespace(role="user", content="我想先慢下来"),
        ]

    async def _get_memory_index(_user_id, _db):
        return "- [preference:节奏偏好](1)"

    captured: dict = {}

    async def _extract_memories_from_chat(**kwargs):
        captured["memory_chat_history"] = kwargs["chat_history"]
        captured["memory_current_msg_count"] = kwargs["current_msg_count"]
        return [object()]

    async def _extract_trait_candidates(**kwargs):
        captured["trait_chat_history"] = kwargs["chat_history"]
        captured["trait_current_msg_count"] = kwargs["current_msg_count"]
        captured["source_mode"] = kwargs["source_mode"]
        return [object(), object()]

    monkeypatch.setattr("app.services.conversation_extraction_service.conversation_service.get_session", _get_session)
    monkeypatch.setattr("app.services.conversation_extraction_service.conversation_service.list_turns", _list_turns)
    monkeypatch.setattr("app.services.conversation_extraction_service.get_memory_index", _get_memory_index)
    monkeypatch.setattr("app.services.conversation_extraction_service.extract_memories_from_chat", _extract_memories_from_chat)
    monkeypatch.setattr("app.services.conversation_extraction_service.trait_refresh_service.extract_from_chat", _extract_trait_candidates)

    result = await conversation_extraction_service.run_for_session(
        db=object(),
        user_id=101,
        session_id="s1",
        source_mode="companion",
        match_id=None,
        fallback_history=[{"role": "user", "content": "fallback"}],
        fallback_msg_count=9,
    )

    assert result["used_canonical"] is True
    assert result["message_count"] == 2
    assert result["memory_count"] == 1
    assert result["trait_candidate_count"] == 2
    assert captured["source_mode"] == "companion"
    assert captured["memory_chat_history"][0]["content"] == "我最近有点焦虑"
    assert captured["trait_chat_history"][2]["content"] == "我想先慢下来"


@pytest.mark.asyncio
async def test_run_for_session_falls_back_when_canonical_missing(monkeypatch) -> None:
    async def _get_session(**_kwargs):
        return None

    async def _get_memory_index(_user_id, _db):
        return ""

    captured: dict = {}

    async def _extract_memories_from_chat(**kwargs):
        captured["current_msg_count"] = kwargs["current_msg_count"]
        return []

    async def _extract_trait_candidates(**kwargs):
        captured["session_id"] = kwargs["session_id"]
        return []

    monkeypatch.setattr("app.services.conversation_extraction_service.conversation_service.get_session", _get_session)
    monkeypatch.setattr("app.services.conversation_extraction_service.get_memory_index", _get_memory_index)
    monkeypatch.setattr("app.services.conversation_extraction_service.extract_memories_from_chat", _extract_memories_from_chat)
    monkeypatch.setattr("app.services.conversation_extraction_service.trait_refresh_service.extract_from_chat", _extract_trait_candidates)

    result = await conversation_extraction_service.run_for_session(
        db=object(),
        user_id=101,
        session_id="s_fallback",
        source_mode="listening_record",
        match_id=None,
        fallback_history=[
            {"role": "user", "content": "我今天有点累"},
            {"role": "assistant", "content": "嗯，我们先慢一点"},
        ],
        fallback_msg_count=7,
    )

    assert result["used_canonical"] is False
    assert result["message_count"] == 7
    assert captured["current_msg_count"] == 7
    assert captured["session_id"] == "s_fallback"
