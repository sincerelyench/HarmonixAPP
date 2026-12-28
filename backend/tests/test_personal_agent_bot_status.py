"""Bot-list red/yellow attention dots — durable seen/replied cursors."""

from __future__ import annotations

import pytest

from app.services.personal_agent_bot_status import (
    DEMO_INTEREST_EVENT,
    compute_dot,
    personal_agent_bot_status,
)


@pytest.mark.asyncio
async def test_red_then_yellow_then_clear(monkeypatch) -> None:
    store: dict[str, object] = {}

    async def fake_get(key: str):
        return store.get(key)

    async def fake_set(key: str, value, ttl_seconds: int) -> None:
        store[key] = value

    monkeypatch.setattr(
        "app.services.personal_agent_bot_status.cache_get_json", fake_get
    )
    monkeypatch.setattr(
        "app.services.personal_agent_bot_status.cache_set_json", fake_set
    )

    user_id = 101
    pushed = await personal_agent_bot_status.push_proactive(
        user_id,
        bot_id="match",
        preview="有人对你感兴趣",
        event_kind="match_interest",
        event_id="evt1",
        at_ms=1_000,
    )
    assert pushed["bot"]["dot"] == "red"
    # spa recommend shares state with ha2 match
    listed = await personal_agent_bot_status.list_status(user_id)
    by_id = {b["bot_id"]: b for b in listed["bots"]}
    assert by_id["match"]["dot"] == "red"
    assert by_id["recommend"]["dot"] == "red"

    seen = await personal_agent_bot_status.mark_seen(
        user_id, bot_id="recommend", at_ms=2_000
    )
    assert seen["bot"]["dot"] == "yellow"
    by_id_after = {b["bot_id"]: b for b in seen["bots"]}
    assert by_id_after["match"]["dot"] == "yellow"

    replied = await personal_agent_bot_status.mark_replied(
        user_id, bot_id="match", at_ms=3_000
    )
    assert replied["bot"]["dot"] is None
    assert all(b["dot"] is None for b in replied["bots"] if b["bot_id"] in ("match", "recommend"))


@pytest.mark.asyncio
async def test_ensure_demo_interest_once(monkeypatch) -> None:
    store: dict[str, object] = {}

    async def fake_get(key: str):
        return store.get(key)

    async def fake_set(key: str, value, ttl_seconds: int) -> None:
        store[key] = value

    monkeypatch.setattr(
        "app.services.personal_agent_bot_status.cache_get_json", fake_get
    )
    monkeypatch.setattr(
        "app.services.personal_agent_bot_status.cache_set_json", fake_set
    )

    user_id = 102
    first = await personal_agent_bot_status.ensure_demo_match_interest(user_id)
    assert first["ensured"] is True
    assert first["bot"]["dot"] == "red"
    assert first["bot"]["event_id"] == DEMO_INTEREST_EVENT

    again = await personal_agent_bot_status.ensure_demo_match_interest(user_id)
    assert again["ensured"] is False
    assert again["reason"] == "already_active"

    await personal_agent_bot_status.mark_seen(user_id, bot_id="match")
    await personal_agent_bot_status.mark_replied(user_id, bot_id="match", dismiss=True)
    cleared = await personal_agent_bot_status.ensure_demo_match_interest(user_id)
    assert cleared["ensured"] is False
    assert cleared["reason"] == "demo_already_cleared"


def test_compute_dot_priority() -> None:
    assert compute_dot({"last_proactive_at": None}) is None
    assert compute_dot({"last_proactive_at": 10, "last_seen_at": None}) == "red"
    assert (
        compute_dot(
            {"last_proactive_at": 10, "last_seen_at": 10, "last_replied_at": None}
        )
        == "yellow"
    )
    assert (
        compute_dot(
            {"last_proactive_at": 10, "last_seen_at": 10, "last_replied_at": 10}
        )
        is None
    )
