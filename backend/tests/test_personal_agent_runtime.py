"""Personal Agent runtime: control bypasses model; Admission re-reads control."""

from __future__ import annotations

import pytest

from app.services.personal_agent_runtime import (
    PA_ARCHITECTURE_BOUNDARY,
    PA_MEMORY_BOUNDARY,
    personal_agent_runtime,
)


@pytest.mark.asyncio
async def test_control_pause_bypasses_model_and_blocks_admission(monkeypatch) -> None:
    store: dict[str, object] = {}

    async def fake_get(key: str):
        return store.get(key)

    async def fake_set(key: str, value, ttl_seconds: int) -> None:
        store[key] = value

    monkeypatch.setattr(
        "app.services.personal_agent_runtime.cache_get_json", fake_get
    )
    monkeypatch.setattr(
        "app.services.personal_agent_runtime.cache_set_json", fake_set
    )

    user_id = 101
    state = await personal_agent_runtime.propose_action_from_harness(
        user_id,
        intent="发一封跟进邮件",
        idempotency_key="k1",
        connector="mail",
    )
    action_id = state["actions"][0]["id"]

    # Without authorize, Admission denies
    decision = await personal_agent_runtime.admit_action(user_id, action_id)
    assert decision["admitted"] is False
    assert decision["reason"] == "awaiting_explicit_authorize"

    # Explicit approve writes control/action state directly (via_model=False path)
    state = await personal_agent_runtime.apply_control(
        user_id, command="approve_action", action_id=action_id
    )
    assert state["actions"][0]["status"] == "authorized"
    assert state["alignment"][0]["grants_authorization"] is False

    decision = await personal_agent_runtime.admit_action(user_id, action_id)
    assert decision["admitted"] is True
    assert decision["tool_env"] == "connector"

    # Pause/stop writes control state; Admission must re-read and deny
    await personal_agent_runtime.apply_control(user_id, command="pause")
    decision = await personal_agent_runtime.admit_action(user_id, action_id)
    assert decision["admitted"] is False
    assert decision["reason"] == "control_stopped"
    assert "客户端" in PA_ARCHITECTURE_BOUNDARY
    assert "不能产生授权" in PA_MEMORY_BOUNDARY


@pytest.mark.asyncio
async def test_router_dedupes_events_and_checkpoints_focus(monkeypatch) -> None:
    store: dict[str, object] = {}

    async def fake_get(key: str):
        return store.get(key)

    async def fake_set(key: str, value, ttl_seconds: int) -> None:
        store[key] = value

    monkeypatch.setattr(
        "app.services.personal_agent_runtime.cache_get_json", fake_get
    )
    monkeypatch.setattr(
        "app.services.personal_agent_runtime.cache_set_json", fake_set
    )

    user_id = 102
    state = await personal_agent_runtime.upsert_focus(user_id, title="找徒步搭子")
    focus_id = state["focus_goals"][0]["id"]

    first = await personal_agent_runtime.route_event(
        user_id,
        event_id="evt-1",
        source="visibility",
        kind="checkpoint",
        focus_id=focus_id,
        checkpoint="已澄清周末时间",
    )
    assert first["deduped"] is False
    assert first["state"]["focus_goals"][0]["checkpoint"] == "已澄清周末时间"

    second = await personal_agent_runtime.route_event(
        user_id,
        event_id="evt-1",
        source="visibility",
        kind="checkpoint",
        focus_id=focus_id,
        checkpoint="不应覆盖",
    )
    assert second["deduped"] is True
    assert second["state"]["focus_goals"][0]["checkpoint"] == "已澄清周末时间"


def test_prefix_caching_is_deterministic_and_time_stays_in_tail() -> None:
    from app.services.personal_agent_context import (
        assemble_model_context,
        fixed_prefix_text,
        prefix_fingerprint,
    )

    a = fixed_prefix_text()
    b = fixed_prefix_text()
    assert a == b
    assert prefix_fingerprint(a) == prefix_fingerprint(b)
    # Wall-clock values must not appear in the fixed prefix (rule text may mention 时间).
    assert "2026-" not in a
    assert "T" not in a or "ISO" not in a  # no live timestamp payload
    assert "尾部附记优先" in a
    assert "不能作为执行依据" in a or "不能作执行依据" in a

    state = {
        "control": {"stopped": False, "proactivity": "suggest", "act_gate_enabled": True},
        "focus_goals": [
            {
                "id": "f1",
                "title": "找搭子",
                "status": "active",
                "revision": "改成周末",
                "checkpoint": "已问时间",
            }
        ],
        "knowledge": [],
        "alignment": [],
        "actions": [],
        "context_snapshot": {"text": "旧快照 v1", "focus_ids": []},
        "offloads": [],
    }
    parts = assemble_model_context(state, now_iso="2026-12-08T01:00:00+08:00", new_input="你好")
    assert parts["prefix"] == a
    assert "2026-12-08" in parts["tail"]
    assert "你好" in parts["tail"]
    assert "附记优先于快照" in parts["tail"]
    assert parts["derivative_only"] is True
    assert parts["not_execution_authority"] is True


def test_idle_compress_preserves_constraints() -> None:
    from app.services.personal_agent_context import idle_compress_snapshot

    state = {
        "control": {"stopped": False, "proactivity": "suggest", "act_gate_enabled": True},
        "focus_goals": [{"id": "f1", "title": "找搭子", "status": "active"}],
        "actions": [],
    }
    snap = idle_compress_snapshot(state)
    assert snap["preserved_constraints"] is True
    assert "保留约束" in snap["text"]
    assert "不能作执行依据" in snap["text"] or "不能作为执行依据" in snap["text"]
    assert "找搭子" in snap["text"]


@pytest.mark.asyncio
async def test_knowledge_never_grants_authorization(monkeypatch) -> None:
    store: dict[str, object] = {}

    async def fake_get(key: str):
        return store.get(key)

    async def fake_set(key: str, value, ttl_seconds: int) -> None:
        store[key] = value

    monkeypatch.setattr(
        "app.services.personal_agent_runtime.cache_get_json", fake_get
    )
    monkeypatch.setattr(
        "app.services.personal_agent_runtime.cache_set_json", fake_set
    )

    user_id = 103
    state = await personal_agent_runtime.upsert_knowledge(
        user_id,
        kind="preference",
        content="更喜欢先听完再给建议",
        confirmed=True,
    )
    assert state["knowledge"][0]["grants_authorization"] is False
    ctx = personal_agent_runtime.build_harness_context(state)
    assert "只影响方案" in ctx or "不能产生授权" in ctx
    assert "权威状态" in ctx or "Admission" in ctx
