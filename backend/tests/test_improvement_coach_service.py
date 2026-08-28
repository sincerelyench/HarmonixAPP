from __future__ import annotations

import pytest

from app.services.improvement_coach_service import (
    ImprovementSession,
    build_daily_brief_message,
    coaching_day_index,
    derive_seed_focus_from_archive,
    derive_seed_tasks_from_archive,
    improvement_coach_service,
    opening_message_from_history,
    select_today_tasks,
    task_progress,
    today_key,
)


def test_derive_seed_focus_from_archive_uses_self_and_ideal() -> None:
    focus = derive_seed_focus_from_archive(
        self_profile=["表达直接", "沟通时容易焦虑回避"],
        ideal_partner_profile=["情绪稳定", "愿意倾听"],
        relationship_priorities=["长期承诺"],
    )
    assert len(focus) >= 2
    titles = " ".join(f["title"] for f in focus)
    reasons = " ".join(f["reason"] for f in focus)
    assert "焦虑" in titles or "焦虑" in reasons
    assert "情绪稳定" in titles or "情绪稳定" in reasons
    assert "自我画像" in reasons or "理想对象" in reasons


def test_derive_seed_tasks_from_archive() -> None:
    tasks = derive_seed_tasks_from_archive(
        ["表达不足"],
        ["耐心沟通"],
    )
    assert 1 <= len(tasks) <= 6
    assert all(t["status"] == "pending" for t in tasks)
    assert all(t["title"] for t in tasks)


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

    async def _latest_session_id(user_id: int):
        return None

    monkeypatch.setattr(improvement_coach_service, "create_session", _create_session)
    monkeypatch.setattr(
        "app.services.improvement_coach_service._save_session",
        _save_session,
    )
    monkeypatch.setattr(
        "app.services.improvement_coach_service._latest_session_id",
        _latest_session_id,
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

    async def _load_archive_lists(user_id: int, db):
        return [], [], []

    async def _structured_output(prompt: str, schema, max_tokens: int = 1200):
        prompts.append(prompt)
        return {
            "growth_plan": ["每天练一次清晰表达"],
            "modules": [{"key": "eq", "title": "情商", "steps": ["复盘一次对话"]}],
            "tasks": [
                {"title": "复盘一次卡住的对话", "detail": "写下触发点"},
                {"title": "练习我感到句式", "detail": "今天练 3 次"},
                {"title": "安排一次轻量社交", "detail": "约 30 分钟"},
            ],
            "rationale": "因为你表达容易卡住，所以优先练清晰表达。",
            "how_to_execute": "每天看今日任务，按说明练习并反馈进展。",
            "expected_outcomes": ["卡住时能更快开口", "约会沟通更稳"],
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
    monkeypatch.setattr(improvement_coach_service, "_load_archive_lists", _load_archive_lists)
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
    assert "表达容易卡住" in result["rationale"]
    assert "今日任务" in result["how_to_execute"]
    assert result["expected_outcomes"]
    assert "档案血缘" in prompts[0] or "确认方向" in prompts[0]
    assert saved and saved[0].phase == "coaching"


@pytest.mark.asyncio
async def test_draft_plan_stores_preview_without_coaching(monkeypatch) -> None:
    owned = ImprovementSession(
        session_id="imp_draft",
        user_id=101,
        phase="awaiting_confirm",
        proposed_focus=[
            {"key": "eq", "title": "情商沟通", "reason": "表达容易卡住"},
        ],
        history=[],
    )
    saved: list[ImprovementSession] = []

    async def _load_session(session_id: str):
        return owned

    async def _save_session(session: ImprovementSession) -> None:
        saved.append(session)

    async def _load_archive_lists(user_id: int, db):
        return ["沟通时容易焦虑"], ["情绪稳定"], []

    async def _profile_context(user_id: int, db) -> str:
        return "自我画像：沟通时容易焦虑"

    async def _structured_output(prompt: str, schema, max_tokens: int = 1600):
        return {
            "growth_plan": ["练习清晰表达", "稳定约会节奏", "边界练习"],
            "modules": [{"key": "eq", "title": "情商", "steps": ["复盘一次对话"]}],
            "tasks": [
                {"title": "复盘一次卡住的对话", "detail": "写下触发点"},
                {"title": "练习我感到句式", "detail": "今天练 3 次"},
                {"title": "安排一次轻量社交", "detail": "约 30 分钟"},
            ],
            "rationale": "基于自我短板与理想对象吸引力目标生成。",
            "how_to_execute": "1. 看今日任务 2. 练习 3. 反馈进展",
            "expected_outcomes": ["沟通更顺", "靠近理想对象特质更有方法", "节奏更稳"],
            "opening_coach_message": "确认后我们从第一项开始。",
        }

    monkeypatch.setattr(
        "app.services.improvement_coach_service._load_session",
        _load_session,
    )
    monkeypatch.setattr(
        "app.services.improvement_coach_service._save_session",
        _save_session,
    )
    monkeypatch.setattr(improvement_coach_service, "_load_archive_lists", _load_archive_lists)
    monkeypatch.setattr(improvement_coach_service, "_profile_context", _profile_context)
    monkeypatch.setattr(
        "app.services.improvement_coach_service.llm_service.structured_output",
        _structured_output,
    )

    view = await improvement_coach_service.draft_plan(
        user_id=101,
        session_id="imp_draft",
        selected_keys=None,
        db=object(),
        force=True,
    )
    assert view["phase"] == "awaiting_confirm"
    assert view["plan_items"]
    assert "自我短板" in view["rationale"] or "理想对象" in view["rationale"]
    assert "今日任务" in view["how_to_execute"] or "练习" in view["how_to_execute"]
    assert len(view["expected_outcomes"]) >= 2
    assert len(view["tasks"]) >= 3
    assert view["today_tasks"] == []
    assert view["day_index"] == 0
    assert saved and saved[-1].phase == "awaiting_confirm"
    assert saved[-1].draft_opening


@pytest.mark.asyncio
async def test_confirm_uses_existing_draft_without_regen(monkeypatch) -> None:
    owned = ImprovementSession(
        session_id="imp_preview",
        user_id=101,
        phase="awaiting_confirm",
        proposed_focus=[{"key": "eq", "title": "情商沟通", "reason": "表达卡住"}],
        plan_items=["练习清晰表达", "约会节奏", "边界"],
        tasks=[
            {"id": "a", "title": "任务1", "detail": "", "status": "pending", "feedback": ""},
            {"id": "b", "title": "任务2", "detail": "", "status": "pending", "feedback": ""},
            {"id": "c", "title": "任务3", "detail": "", "status": "pending", "feedback": ""},
        ],
        rationale="档案短板优先",
        how_to_execute="每天打卡今日任务并反馈。",
        expected_outcomes=["更敢表达", "节奏更稳"],
        draft_opening="确认后开始第一项。",
        history=[],
    )
    llm_calls: list[str] = []

    async def _load_session(session_id: str):
        return owned

    async def _save_session(session: ImprovementSession) -> None:
        return None

    async def _load_archive_lists(user_id: int, db):
        return [], [], []

    async def _structured_output(prompt: str, schema, max_tokens: int = 1600):
        llm_calls.append(prompt)
        raise AssertionError("should not regenerate when preview exists")

    async def _patch_profile(*, db, user_id: int, payload: dict):
        return None

    monkeypatch.setattr(
        "app.services.improvement_coach_service._load_session",
        _load_session,
    )
    monkeypatch.setattr(
        "app.services.improvement_coach_service._save_session",
        _save_session,
    )
    monkeypatch.setattr(improvement_coach_service, "_load_archive_lists", _load_archive_lists)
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
        session_id="imp_preview",
        selected_keys=None,
        db=object(),
    )
    assert llm_calls == []
    assert result["phase"] == "coaching"
    assert result["rationale"] == "档案短板优先"
    assert result["how_to_execute"] == "每天打卡今日任务并反馈。"
    assert result["expected_outcomes"] == ["更敢表达", "节奏更稳"]
    assert len(result["today_tasks"]) >= 1
    assert result["day_index"] >= 1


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


def test_select_today_tasks_prefers_unfinished_in_order() -> None:
    tasks = [
        {"id": "1", "title": "A", "status": "done"},
        {"id": "2", "title": "B", "status": "pending"},
        {"id": "3", "title": "C", "status": "partial"},
        {"id": "4", "title": "D", "status": "blocked"},
    ]
    today = select_today_tasks(tasks, max_count=2, day_index=1)
    assert [t["id"] for t in today] == ["2", "3"]


def test_select_today_tasks_empty_when_all_done() -> None:
    tasks = [
        {"id": "1", "title": "A", "status": "done"},
        {"id": "2", "title": "B", "status": "done"},
    ]
    assert select_today_tasks(tasks) == []


def test_build_daily_brief_lists_today_tasks() -> None:
    msg = build_daily_brief_message(
        day_index=2,
        today_tasks=[{"title": "练习表达", "detail": "写三段", "status": "pending"}],
        progress={"total": 4, "done": 1, "pending": 3},
    )
    assert "第 2 天" in msg
    assert "今日任务" in msg
    assert "练习表达" in msg
    assert "已完成" in msg and "部分完成" in msg and "卡住了" in msg


def test_task_progress_counts_partial_and_blocked() -> None:
    prog = task_progress(
        [
            {"status": "done"},
            {"status": "partial"},
            {"status": "blocked"},
            {"status": "pending"},
        ]
    )
    assert prog == {"total": 4, "done": 1, "pending": 1, "partial": 1, "blocked": 1}


def test_coaching_day_index_calendar() -> None:
    # Fixed timestamps in Asia/Shanghai
    start = 1_700_000_000.0  # approx
    assert coaching_day_index(None) == 1
    assert coaching_day_index(start, now=start) == 1
    assert coaching_day_index(start, now=start + 86400 * 2 + 100) >= 3


@pytest.mark.asyncio
async def test_get_or_create_resumes_latest_and_injects_daily_brief(monkeypatch) -> None:
    owned = ImprovementSession(
        session_id="imp_resume",
        user_id=101,
        phase="coaching",
        tasks=[
            {"id": "t1", "title": "练习倾听", "detail": "15 分钟", "status": "pending", "feedback": ""},
            {"id": "t2", "title": "约会节奏", "detail": "", "status": "pending", "feedback": ""},
        ],
        coaching_started_at=1_700_000_000.0,
        history=[{"role": "assistant", "content": "计划已确认"}],
        message_count=1,
    )
    saved: list[ImprovementSession] = []

    async def _latest_session_id(user_id: int):
        return "imp_resume"

    async def _load_session(session_id: str):
        return owned

    async def _save_session(session: ImprovementSession) -> None:
        saved.append(session)

    monkeypatch.setattr(
        "app.services.improvement_coach_service._latest_session_id",
        _latest_session_id,
    )
    monkeypatch.setattr(
        "app.services.improvement_coach_service._load_session",
        _load_session,
    )
    monkeypatch.setattr(
        "app.services.improvement_coach_service._save_session",
        _save_session,
    )

    session = await improvement_coach_service.get_or_create_with_opening(user_id=101)
    assert session.session_id == "imp_resume"
    assert session.last_daily_brief_date == today_key()
    assert any("今日任务" in m.get("content", "") for m in session.history if m.get("role") == "assistant")
    view = improvement_coach_service.session_view(session)
    assert len(view["today_tasks"]) >= 1
    assert view["day_index"] >= 1


@pytest.mark.asyncio
async def test_update_task_accepts_partial_and_blocked(monkeypatch) -> None:
    owned = ImprovementSession(
        session_id="imp_fb",
        user_id=101,
        phase="coaching",
        tasks=[
            {"id": "t1", "title": "练习", "status": "pending", "feedback": "", "completed_at": None},
            {"id": "t2", "title": "复盘", "status": "pending", "feedback": "", "completed_at": None},
        ],
        coaching_started_at=1_700_000_000.0,
        last_daily_brief_date=today_key(),
        today_task_ids=["t1"],
    )

    async def _load_session(session_id: str):
        return owned

    async def _save_session(session: ImprovementSession) -> None:
        return None

    monkeypatch.setattr(
        "app.services.improvement_coach_service._load_session",
        _load_session,
    )
    monkeypatch.setattr(
        "app.services.improvement_coach_service._save_session",
        _save_session,
    )

    res = await improvement_coach_service.update_task(
        user_id=101,
        session_id="imp_fb",
        task_id="t1",
        status="partial",
        feedback="练了一半",
    )
    assert res["task"]["status"] == "partial"
    assert res["task"]["feedback"] == "练了一半"
    assert res["progress"]["partial"] == 1

    res2 = await improvement_coach_service.update_task(
        user_id=101,
        session_id="imp_fb",
        task_id="t1",
        status="blocked",
        feedback="不知道怎么开口",
    )
    assert res2["task"]["status"] == "blocked"
