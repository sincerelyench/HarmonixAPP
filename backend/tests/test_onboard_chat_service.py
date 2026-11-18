from __future__ import annotations

import asyncio
from datetime import UTC, datetime
from types import SimpleNamespace

import pytest

from app.services.onboard_chat_service import (
    ONBOARDING_SESSION_VERSION,
    OnboardSession,
    _analyze_turn,
    _build_opening_prompt,
    _build_system_prompt,
    _merge_insights,
    onboard_chat_service,
)
from app.services.user_modeling import UserModelingService


def test_build_opening_prompt_requires_identity_purpose_and_easy_entry() -> None:
    prompt = _build_opening_prompt("小雨", 29, "female")

    assert "昵称：小雨" in prompt
    assert "建立更准确的匹配档案" in prompt
    assert "固定句式" in prompt


@pytest.mark.asyncio
async def test_generate_opening_fallback_uses_product_style_opening(monkeypatch) -> None:
    async def _complete_chat(**_kwargs) -> str:
        raise RuntimeError("chat unavailable")

    monkeypatch.setattr(
        "app.services.onboard_chat_service.ai_gateway.complete_chat",
        _complete_chat,
    )

    user = SimpleNamespace(nickname="小雨", age=29, gender="female")

    opening = await onboard_chat_service._generate_opening(user)

    assert opening.startswith("你好，小雨，我是合拍语音助手")
    assert "更准确地了解你" in opening
    assert "你最近过得怎么样" in opening


def test_rapport_prompt_keeps_stories_and_direct_questions() -> None:
    session = OnboardSession(session_id="s", user_id=101, phase="rapport", message_count=1)
    prompt = _build_system_prompt(session, None)

    assert "两种问法都保留" in prompt
    assert "人生经历" in prompt
    assert "直接提问" in prompt
    assert "不要问性格" not in prompt
    assert "不要打匹配分" in prompt
    assert "pending / mutual / heartbeat / closed" in prompt


def test_later_prompt_keeps_stories_and_direct_questions() -> None:
    session = OnboardSession(session_id="s", user_id=101, phase="rapport", message_count=4)
    prompt = _build_system_prompt(session, None)

    assert "人生经历" in prompt
    assert "需要什么" in prompt
    assert "怎么说话" in prompt
    assert "直接提问" in prompt
    assert "不要改回人格问卷" not in prompt
    assert "不要打匹配分" in prompt


def test_onboarding_extraction_prompt_keeps_traits_out_of_scoring() -> None:
    prompt = UserModelingService._build_onboarding_prompt("用户：我最近过得还行，上周搬家那件事让我很累。")

    assert "life experience" in prompt
    assert "Extract traits and short explanations only" in prompt
    assert "Do not output match scores" in prompt
    assert "pending, mutual, heartbeat, closed" in prompt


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

    async def _analyze_turn(_user_message: str, _ai_reply: str, _session: OnboardSession):
        return [], []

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
    monkeypatch.setattr("app.services.onboard_chat_service._analyze_turn", _analyze_turn)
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
async def test_stream_done_does_not_wait_for_turn_analysis(monkeypatch) -> None:
    session = OnboardSession(session_id="onboard_sidecar_1", user_id=101)
    analysis_started = asyncio.Event()
    release_analysis = asyncio.Event()

    async def _load_session(_user_id: int):
        return session

    async def _save_session(_session: OnboardSession) -> None:
        return None

    async def _run_steering_check(_session: OnboardSession):
        return None

    async def _analyze_turn(_user_message: str, _ai_reply: str, _session: OnboardSession):
        analysis_started.set()
        await release_analysis.wait()
        return [], []

    async def _mirror_turn(**_kwargs) -> None:
        return None

    async def _stream_with_messages(_messages):
        yield "收到"

    monkeypatch.setattr("app.services.onboard_chat_service._load_session", _load_session)
    monkeypatch.setattr("app.services.onboard_chat_service._save_session", _save_session)
    monkeypatch.setattr("app.services.onboard_chat_service._run_steering_check", _run_steering_check)
    monkeypatch.setattr("app.services.onboard_chat_service._analyze_turn", _analyze_turn)
    monkeypatch.setattr(onboard_chat_service, "_mirror_turn_to_conversation", _mirror_turn)
    monkeypatch.setattr(onboard_chat_service, "_stream_with_messages", _stream_with_messages)

    events = [
        event
        async for event in await onboard_chat_service.stream_chat_turn(
            user_id=101,
            user_message="我最近工作很忙",
            session_id=session.session_id,
            db=object(),
        )
    ]

    assert any('"type": "done"' in event for event in events)
    await asyncio.wait_for(analysis_started.wait(), timeout=0.2)
    assert not release_analysis.is_set()
    release_analysis.set()
    await asyncio.sleep(0)


@pytest.mark.asyncio
async def test_record_topics_from_turn_updates_coverage_without_history(monkeypatch) -> None:
    session = OnboardSession(session_id="onboard_listening_1", user_id=101)
    saved: list[OnboardSession] = []
    sidecar_done = asyncio.Event()
    original_sidecar = onboard_chat_service._run_turn_analysis_sidecar

    async def _load_session(_user_id: int):
        return session

    async def _save_session(s: OnboardSession) -> None:
        saved.append(s)

    async def _analyze_turn(_user_message: str, _ai_reply: str, _session: OnboardSession):
        return ["work_identity"], [
            {
                "topic": "work_identity",
                "dimension": "工作与日常",
                "text": "你目前的工作节奏比较紧凑",
            }
        ]

    async def _update_canonical_metadata(**_kwargs):
        return None

    async def _run_sidecar(**kwargs):
        await original_sidecar(**kwargs)
        sidecar_done.set()

    monkeypatch.setattr("app.services.onboard_chat_service._load_session", _load_session)
    monkeypatch.setattr("app.services.onboard_chat_service._save_session", _save_session)
    monkeypatch.setattr("app.services.onboard_chat_service._analyze_turn", _analyze_turn)
    monkeypatch.setattr(onboard_chat_service, "_run_turn_analysis_sidecar", _run_sidecar)
    monkeypatch.setattr(onboard_chat_service, "_update_canonical_metadata", _update_canonical_metadata)

    await onboard_chat_service.record_topics_from_turn(
        user_id=101,
        user_message="我平时做产品经理，节奏挺快的。",
        assistant_message="",
        db=object(),
    )
    await asyncio.wait_for(sidecar_done.wait(), timeout=0.2)

    assert "work_identity" in session.covered_topics
    assert session.can_extract is False
    # Listening must not append the turn into the onboarding history.
    assert session.history == []
    assert session.message_count == 0
    assert session.insights[0]["dimension"] == "工作与日常"
    assert saved and saved[0] is session


@pytest.mark.asyncio
async def test_record_topics_from_turn_skips_when_no_new_topics(monkeypatch) -> None:
    session = OnboardSession(session_id="onboard_listening_2", user_id=101)
    saved: list[OnboardSession] = []
    sidecar_done = asyncio.Event()
    original_sidecar = onboard_chat_service._run_turn_analysis_sidecar

    async def _load_session(_user_id: int):
        return session

    async def _save_session(s: OnboardSession) -> None:
        saved.append(s)

    async def _analyze_turn(_user_message: str, _ai_reply: str, _session: OnboardSession):
        return [], []

    async def _run_sidecar(**kwargs):
        await original_sidecar(**kwargs)
        sidecar_done.set()

    monkeypatch.setattr("app.services.onboard_chat_service._load_session", _load_session)
    monkeypatch.setattr("app.services.onboard_chat_service._save_session", _save_session)
    monkeypatch.setattr("app.services.onboard_chat_service._analyze_turn", _analyze_turn)
    monkeypatch.setattr(onboard_chat_service, "_run_turn_analysis_sidecar", _run_sidecar)

    await onboard_chat_service.record_topics_from_turn(
        user_id=101,
        user_message="嗯嗯。",
        assistant_message="",
        db=object(),
    )
    await asyncio.wait_for(sidecar_done.wait(), timeout=0.2)

    assert session.covered_topics == []
    assert saved == [session]


def test_merge_insights_deduplicates_and_keeps_latest_eight() -> None:
    current = [
        {
            "topic": "work_identity",
            "dimension": "工作与日常",
            "text": f"已记录的认知 {index}",
        }
        for index in range(7)
    ]
    incoming = [
        current[-1],
        {
            "topic": "relationship_vision",
            "dimension": "理想关系",
            "text": "你期待一段稳定而坦诚的关系",
        },
        {
            "topic": "self_awareness",
            "dimension": "自我认识",
            "text": "你知道自己需要独处来恢复状态",
        },
    ]

    merged = _merge_insights(current, incoming)

    assert len(merged) == 8
    assert merged[-2]["dimension"] == "理想关系"
    assert merged[-1]["dimension"] == "自我认识"
    assert sum(item["text"] == current[-1]["text"] for item in merged) == 1


@pytest.mark.asyncio
async def test_analyze_turn_returns_display_only_insights(monkeypatch) -> None:
    captured_prompt = ""

    async def _structured_output(**kwargs):
        nonlocal captured_prompt
        captured_prompt = kwargs["prompt"]
        return {
            "newly_covered": ["relationship_vision", "unknown_topic"],
            "insights": [
                {
                    "topic": "relationship_vision",
                    "text": "你期待一段稳定、坦诚而有回应的关系",
                },
                {
                    "topic": "unknown_topic",
                    "text": "这条内容不应该进入结果",
                },
            ],
        }

    monkeypatch.setattr(
        "app.services.onboard_chat_service.ai_gateway.structured_extract",
        _structured_output,
    )
    session = OnboardSession(session_id="onboard_analysis_1", user_id=101)

    topics, insights = await _analyze_turn(
        "我期待一段稳定坦诚的关系，希望彼此有回应。",
        "听起来稳定和回应对你都很重要。",
        session,
    )

    assert topics == ["relationship_vision"]
    assert insights == [
        {
            "topic": "relationship_vision",
            "dimension": "理想关系",
            "text": "你期待一段稳定、坦诚而有回应的关系",
        }
    ]
    assert "不做心理诊断、敏感推断或价值评判" in captured_prompt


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
            "prompt_version": ONBOARDING_SESSION_VERSION,
            "phase": "deepening",
            "covered_topics": ["self_awareness", "relationship_vision"],
            "insights": [
                {
                    "topic": "relationship_vision",
                    "dimension": "理想关系",
                    "text": "你很看重关系里的安全感",
                }
            ],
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
    assert session.insights[0]["dimension"] == "理想关系"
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
