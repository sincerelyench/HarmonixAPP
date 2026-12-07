from __future__ import annotations

from types import SimpleNamespace

import pytest

from app.services.companion_service import (
    CompanionSession,
    build_archive_steering_block,
    build_personal_agent_system_prompt,
    companion_service,
    needs_archive_collection,
)


def test_build_personal_agent_system_prompt_is_general_social() -> None:
    prompt = build_personal_agent_system_prompt(
        agent_brief="想找周末一起打网球的搭子",
        agent_title="网球搭子",
    )
    assert "网球搭子" in prompt
    assert "想找周末一起打网球的搭子" in prompt
    assert "通用社交" in prompt
    assert "不能对候选人或匹配结果打分" in prompt
    assert "婚恋六切面" in prompt  # explicitly forbidden to force archive facets
    assert "Always-on" in prompt or "委托离开后常驻" in prompt
    assert "不能产生授权" in prompt or "不产生授权" in prompt
    assert "Admission" in prompt or "上下文是派生物" in prompt


def test_needs_archive_collection_gates_on_onboarding_stage() -> None:
    assert needs_archive_collection(None) is False
    assert needs_archive_collection("init") is True
    assert needs_archive_collection("") is True
    assert needs_archive_collection("active") is False
    assert needs_archive_collection("traits_extracted") is False
    assert needs_archive_collection("  CONFIRMED  ") is False


def test_build_archive_steering_block_targets_next_uncovered_facet() -> None:
    block = build_archive_steering_block(["work_identity"])
    assert "建档引导" in block
    assert "personal 社交 agent" in block
    assert "工作与日常" in block
    assert "理想关系" in block
    assert "本轮优先补齐：理想关系" in block
    assert "不要扮演婚恋咨询师" in block
    assert build_archive_steering_block(
        [
            "work_identity",
            "relationship_vision",
            "conflict_approach",
            "lifestyle_values",
            "family_timeline",
            "self_awareness",
        ]
    ) == ""


@pytest.mark.asyncio
async def test_stream_listening_reflection_uses_pre_portrait_prompt(monkeypatch) -> None:
    captured: list[list[dict[str, str]]] = []

    async def _stream_with_messages(messages):
        captured.append(messages)
        yield "听到了"

    async def _load_archive_steering(**_kwargs):
        return "【建档引导】本轮优先补齐：理想关系"

    monkeypatch.setattr(companion_service, "_stream_with_messages", _stream_with_messages)
    monkeypatch.setattr(companion_service, "_load_archive_steering", _load_archive_steering)

    chunks: list[str] = []
    async for token in companion_service.stream_listening_reflection(
        history=[{"role": "user", "content": "我想找一个稳定的伴侣"}],
        user_id=101,
        db=object(),
    ):
        chunks.append(token)

    assert "".join(chunks) == "听到了"
    assert len(captured) == 1
    system = captured[0][0]["content"]
    assert "用户画像尚未建立完成" in system
    assert "personal 社交 agent" in system
    assert "本轮优先补齐：理想关系" in system


@pytest.mark.asyncio
async def test_stream_listening_reflection_keeps_daily_prompt_when_complete(monkeypatch) -> None:
    captured: list[list[dict[str, str]]] = []

    async def _stream_with_messages(messages):
        captured.append(messages)
        yield "嗯"

    async def _load_archive_steering(**_kwargs):
        return ""

    monkeypatch.setattr(companion_service, "_stream_with_messages", _stream_with_messages)
    monkeypatch.setattr(companion_service, "_load_archive_steering", _load_archive_steering)

    async for _ in companion_service.stream_listening_reflection(
        history=[{"role": "user", "content": "今天有点累"}],
        user_id=101,
        db=object(),
    ):
        pass

    system = captured[0][0]["content"]
    assert "用户画像尚未建立完成" not in system
    assert "我说完了" in system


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


@pytest.mark.asyncio
async def test_stream_chat_turn_personal_agent_passes_brief(monkeypatch) -> None:
    session = CompanionSession(session_id="pa_1", user_id=101)
    captured: dict = {}

    async def _create_session(_user_id: int) -> CompanionSession:
        return session

    async def _save_session(_session: CompanionSession) -> None:
        return None

    async def _register_session(_user_id: int, _session_id: str) -> None:
        return None

    async def _get_conversation_session(**_kwargs):
        return None

    async def _create_conversation_session(**kwargs):
        return SimpleNamespace(
            session_id=kwargs["session_id"],
            user_id=kwargs["user_id"],
            match_id=kwargs["match_id"],
        )

    async def _append_conversation_turn(**_kwargs):
        return SimpleNamespace(turn_id="t1")

    async def _build_llm_messages(**kwargs):
        captured.update(kwargs)
        return [{"role": "system", "content": "personal"}]

    async def _stream_with_messages(_messages):
        yield "好的，你网球大概什么水平？"

    async def _load_session(_sid: str):
        return None

    monkeypatch.setattr("app.services.companion_service._load_session", _load_session)
    monkeypatch.setattr("app.services.companion_service._save_session", _save_session)
    monkeypatch.setattr("app.services.companion_service._register_session", _register_session)
    monkeypatch.setattr(
        "app.services.companion_service.conversation_service.get_session",
        _get_conversation_session,
    )
    monkeypatch.setattr(
        "app.services.companion_service.conversation_service.create_session",
        _create_conversation_session,
    )
    monkeypatch.setattr(
        "app.services.companion_service.conversation_service.append_turn",
        _append_conversation_turn,
    )
    monkeypatch.setattr(companion_service, "create_session", _create_session)
    monkeypatch.setattr(companion_service, "_build_llm_messages", _build_llm_messages)
    monkeypatch.setattr(companion_service, "_stream_with_messages", _stream_with_messages)

    def _fake_create_task(coro):
        coro.close()
        return None

    monkeypatch.setattr("app.services.companion_service.asyncio.create_task", _fake_create_task)

    chunks: list[str] = []
    async for chunk in companion_service.stream_chat_turn(
        user_id=101,
        user_message="想找网球搭子",
        session_id=None,
        db=object(),
        agent_brief="想找网球搭子",
        agent_title="网球搭子",
    ):
        chunks.append(chunk)

    assert captured.get("agent_brief") == "想找网球搭子"
    assert captured.get("agent_title") == "网球搭子"
    joined = "".join(chunks)
    assert '"type": "delta"' in joined
    assert "\\u7f51\\u7403" in joined or "网球" in joined
    assert '"type": "done"' in joined
