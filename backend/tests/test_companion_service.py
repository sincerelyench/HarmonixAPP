from __future__ import annotations

from types import SimpleNamespace

import pytest

from app.services.companion_service import CompanionSession, companion_service


@pytest.mark.asyncio
async def test_stream_chat_turn_mirrors_final_turns_to_conversation(monkeypatch) -> None:
    session = CompanionSession(session_id="comp_1", user_id=101)
    recorded_appends: list[dict] = []

    async def _create_session(_user_id: int) -> CompanionSession:
        return session

    async def _save_session(_session: CompanionSession) -> None:
        return None

    async def _register_session(_user_id: int, _session_id: str) -> None:
        return None

    async def _get_conversation_session(**_kwargs):
        return None

    async def _create_conversation_session(**kwargs):
        return SimpleNamespace(session_id=kwargs["session_id"], user_id=kwargs["user_id"], match_id=kwargs["match_id"])

    async def _append_conversation_turn(**kwargs):
        recorded_appends.append(kwargs)
        return SimpleNamespace(turn_id=f"turn_{len(recorded_appends)}")

    async def _build_llm_messages(**_kwargs):
        return [{"role": "system", "content": "test"}]

    async def _stream_with_messages(_messages):
        for chunk in ["你好", "，我在这里。"]:
            yield chunk

    async def _load_session(_sid: str):
        return None

    monkeypatch.setattr("app.services.companion_service._load_session", _load_session)
    monkeypatch.setattr("app.services.companion_service._save_session", _save_session)
    monkeypatch.setattr("app.services.companion_service._register_session", _register_session)
    monkeypatch.setattr("app.services.companion_service.conversation_service.get_session", _get_conversation_session)
    monkeypatch.setattr("app.services.companion_service.conversation_service.create_session", _create_conversation_session)
    monkeypatch.setattr("app.services.companion_service.conversation_service.append_turn", _append_conversation_turn)
    monkeypatch.setattr(companion_service, "create_session", _create_session)
    monkeypatch.setattr(companion_service, "_build_llm_messages", _build_llm_messages)
    monkeypatch.setattr(companion_service, "_stream_with_messages", _stream_with_messages)
    def _fake_create_task(coro):
        coro.close()
        return None

    monkeypatch.setattr("app.services.companion_service.asyncio.create_task", _fake_create_task)

    events = []
    async for chunk in companion_service.stream_chat_turn(
        user_id=101,
        user_message="我今天有点累",
        session_id=None,
        db=object(),
        match_id=None,
    ):
        events.append(chunk)

    assert len(recorded_appends) == 2
    assert recorded_appends[0]["role"] == "user"
    assert recorded_appends[0]["content"] == "我今天有点累"
    assert recorded_appends[1]["role"] == "assistant"
    assert recorded_appends[1]["content"] == "你好，我在这里。"
    assert any('"type": "meta"' in event for event in events)
    assert any('"type": "done"' in event for event in events)
