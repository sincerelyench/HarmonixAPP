from __future__ import annotations

import pytest

from app.services.improvement_coach_service import (
    ImprovementSession,
    improvement_coach_service,
    opening_message_from_history,
)


def test_opening_message_from_history_skips_leading_user_message() -> None:
    history = [
        {"role": "user", "content": "我想提升情商"},
        {"role": "assistant", "content": "好，我们先从一次具体对话说起。"},
    ]
    assert opening_message_from_history(history) == "好，我们先从一次具体对话说起。"


def test_opening_message_from_history_uses_first_assistant() -> None:
    history = [
        {"role": "assistant", "content": "我们来一起做吸引力和关系提升。"},
        {"role": "user", "content": "好"},
    ]
    assert opening_message_from_history(history) == "我们来一起做吸引力和关系提升。"


def test_opening_message_from_history_empty() -> None:
    assert opening_message_from_history(None) is None
    assert opening_message_from_history([]) is None
    assert opening_message_from_history([{"role": "user", "content": "只有用户"}]) is None


@pytest.mark.asyncio
async def test_resolve_session_rejects_foreign_owner(monkeypatch) -> None:
    foreign = ImprovementSession(session_id="imp_foreign", user_id=101)

    async def _load_session(session_id: str):
        assert session_id == "imp_foreign"
        return foreign

    monkeypatch.setattr(
        "app.services.improvement_coach_service._load_session",
        _load_session,
    )

    with pytest.raises(ValueError, match="IMPROVEMENT_SESSION_NOT_FOUND"):
        await improvement_coach_service.resolve_session_for_user(
            user_id=999,
            session_id="imp_foreign",
        )


@pytest.mark.asyncio
async def test_stream_chat_turn_rejects_foreign_owner_without_create(monkeypatch) -> None:
    foreign = ImprovementSession(session_id="imp_foreign", user_id=101)
    created: list[int] = []

    async def _load_session(session_id: str):
        return foreign

    async def _create_session(user_id: int) -> ImprovementSession:
        created.append(user_id)
        return ImprovementSession(session_id="should_not_create", user_id=user_id)

    monkeypatch.setattr(
        "app.services.improvement_coach_service._load_session",
        _load_session,
    )
    monkeypatch.setattr(improvement_coach_service, "create_session", _create_session)

    with pytest.raises(ValueError, match="IMPROVEMENT_SESSION_NOT_FOUND"):
        gen = improvement_coach_service.stream_chat_turn(
            user_id=999,
            user_message="偷会话",
            session_id="imp_foreign",
            db=None,
        )
        await gen.__anext__()

    assert created == []


@pytest.mark.asyncio
async def test_resolve_session_allows_owner(monkeypatch) -> None:
    owned = ImprovementSession(session_id="imp_ok", user_id=101)

    async def _load_session(session_id: str):
        return owned

    monkeypatch.setattr(
        "app.services.improvement_coach_service._load_session",
        _load_session,
    )

    session = await improvement_coach_service.resolve_session_for_user(
        user_id=101,
        session_id="imp_ok",
    )
    assert session.session_id == "imp_ok"


@pytest.mark.asyncio
async def test_get_or_create_rejects_foreign_owner_without_create(monkeypatch) -> None:
    foreign = ImprovementSession(session_id="imp_foreign", user_id=101)
    created: list[int] = []

    async def _load_session(session_id: str):
        return foreign

    async def _create_session(user_id: int) -> ImprovementSession:
        created.append(user_id)
        return ImprovementSession(session_id="should_not_create", user_id=user_id)

    monkeypatch.setattr(
        "app.services.improvement_coach_service._load_session",
        _load_session,
    )
    monkeypatch.setattr(improvement_coach_service, "create_session", _create_session)

    with pytest.raises(ValueError, match="IMPROVEMENT_SESSION_NOT_FOUND"):
        await improvement_coach_service.get_or_create_with_opening(
            user_id=999,
            session_id="imp_foreign",
        )

    assert created == []


@pytest.mark.asyncio
async def test_get_or_create_rejects_missing_session_id(monkeypatch) -> None:
    created: list[int] = []

    async def _load_session(session_id: str):
        return None

    async def _create_session(user_id: int) -> ImprovementSession:
        created.append(user_id)
        return ImprovementSession(session_id="should_not_create", user_id=user_id)

    monkeypatch.setattr(
        "app.services.improvement_coach_service._load_session",
        _load_session,
    )
    monkeypatch.setattr(improvement_coach_service, "create_session", _create_session)

    with pytest.raises(ValueError, match="IMPROVEMENT_SESSION_NOT_FOUND"):
        await improvement_coach_service.get_or_create_with_opening(
            user_id=101,
            session_id="imp_missing",
        )

    assert created == []


@pytest.mark.asyncio
async def test_get_or_create_without_session_id_creates_opening(monkeypatch) -> None:
    saved: list[ImprovementSession] = []

    async def _create_session(user_id: int) -> ImprovementSession:
        return ImprovementSession(session_id="imp_new", user_id=user_id)

    async def _save_session(session: ImprovementSession) -> None:
        saved.append(session)

    monkeypatch.setattr(improvement_coach_service, "create_session", _create_session)
    monkeypatch.setattr(
        "app.services.improvement_coach_service._save_session",
        _save_session,
    )

    session = await improvement_coach_service.get_or_create_with_opening(user_id=101)
    assert session.session_id == "imp_new"
    assert session.history and session.history[0]["role"] == "assistant"
    assert "吸引力和关系提升" in session.history[0]["content"]
    assert saved and saved[0].session_id == "imp_new"


@pytest.mark.asyncio
async def test_get_or_create_returns_owned_session(monkeypatch) -> None:
    owned = ImprovementSession(
        session_id="imp_ok",
        user_id=101,
        history=[{"role": "assistant", "content": "已有开场"}],
    )

    async def _load_session(session_id: str):
        return owned

    monkeypatch.setattr(
        "app.services.improvement_coach_service._load_session",
        _load_session,
    )

    session = await improvement_coach_service.get_or_create_with_opening(
        user_id=101,
        session_id="imp_ok",
    )
    assert session.session_id == "imp_ok"
    assert session.history[0]["content"] == "已有开场"


@pytest.mark.asyncio
async def test_confirm_plan_continues_when_profile_unavailable(monkeypatch) -> None:
    owned = ImprovementSession(
        session_id="imp_confirm",
        user_id=101,
        phase="awaiting_confirm",
        proposed_focus=[
            {"key": "eq", "title": "情商沟通", "reason": "表达容易卡住"},
        ],
        history=[],
    )
    saved: list[ImprovementSession] = []
    prompts: list[str] = []

    async def _load_session(session_id: str):
        return owned

    async def _save_session(session: ImprovementSession) -> None:
        saved.append(session)

    async def _profile_context(user_id: int, db) -> str:
        return ""

    async def _structured_output(prompt: str, schema, max_tokens: int = 1200):
        prompts.append(prompt)
        return {
            "growth_plan": ["每天练一次清晰表达"],
            "modules": [{"key": "eq", "title": "情商", "steps": ["复盘一次对话"]}],
            "opening_coach_message": "好，我们从表达开始。",
        }

    async def _patch_profile(*, db, user_id: int, payload: dict):
        assert payload["growth_plan"] == ["每天练一次清晰表达"]
        return None

    monkeypatch.setattr(
        "app.services.improvement_coach_service._load_session",
        _load_session,
    )
    monkeypatch.setattr(
        "app.services.improvement_coach_service._save_session",
        _save_session,
    )
    monkeypatch.setattr(improvement_coach_service, "_profile_context", _profile_context)
    monkeypatch.setattr(
        "app.services.improvement_coach_service.llm_service.structured_output",
        _structured_output,
    )
    monkeypatch.setattr(
        "app.services.improvement_coach_service.relationship_profile_service.patch_profile",
        _patch_profile,
    )

    result = await improvement_coach_service.confirm_plan(
        user_id=101,
        session_id="imp_confirm",
        selected_keys=None,
        db=object(),  # unused; profile path stubbed
    )

    assert result["phase"] == "coaching"
    assert result["plan_items"] == ["每天练一次清晰表达"]
    assert "暂无档案参考" in prompts[0]
    assert saved and saved[0].phase == "coaching"


@pytest.mark.asyncio
async def test_profile_context_returns_empty_on_failure(monkeypatch) -> None:
    async def _get_profile(*, db, user_id: int):
        raise RuntimeError("db down")

    monkeypatch.setattr(
        "app.services.improvement_coach_service.relationship_profile_service.get_profile",
        _get_profile,
    )

    ctx = await improvement_coach_service._profile_context(user_id=101, db=object())
    assert ctx == ""


@pytest.mark.asyncio
async def test_profile_context_returns_empty_when_profile_null(monkeypatch) -> None:
    async def _get_profile(*, db, user_id: int):
        return None

    monkeypatch.setattr(
        "app.services.improvement_coach_service.relationship_profile_service.get_profile",
        _get_profile,
    )

    ctx = await improvement_coach_service._profile_context(user_id=101, db=object())
    assert ctx == ""
