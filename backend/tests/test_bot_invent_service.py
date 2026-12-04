"""Tests for Personal Agent invent helpers (no match scoring)."""

from __future__ import annotations

import pytest

from app.services.bot_invent_service import invent_bot, invent_bot_local


def test_invent_bot_local_uses_requirement_as_seed_context() -> None:
    bot = invent_bot_local("想找周末一起打网球的搭子")
    assert "网球" in bot["title"] or "网球" in bot["requirement"]
    assert bot["requirement"] == "想找周末一起打网球的搭子"
    assert "不要打匹配分" in bot["system_prompt"]
    assert "马上帮你理清细节" in bot["opening"]


@pytest.mark.asyncio
async def test_invent_bot_falls_back_when_llm_fails(monkeypatch) -> None:
    async def _boom(**_kwargs):
        raise RuntimeError("llm down")

    monkeypatch.setattr(
        "app.services.bot_invent_service.llm_service.structured_output",
        _boom,
    )
    bot, polished = await invent_bot("找个一起徒步的人")
    assert polished is False
    assert bot["requirement"] == "找个一起徒步的人"
    assert bot["title"]


@pytest.mark.asyncio
async def test_invent_bot_merges_llm_fields(monkeypatch) -> None:
    async def _ok(**_kwargs):
        return {
            "title": "徒步搭子",
            "subtitle": "周末户外",
            "opening": "你好，我们先说下你常走哪条线？",
            "system_prompt": "帮用户找徒步伙伴，不要打匹配分。",
        }

    monkeypatch.setattr(
        "app.services.bot_invent_service.llm_service.structured_output",
        _ok,
    )
    bot, polished = await invent_bot("想找徒步伙伴")
    assert polished is True
    assert bot["title"] == "徒步搭子"
    assert bot["subtitle"] == "周末户外"
    assert "常走哪条线" in bot["opening"]
    assert bot["requirement"] == "想找徒步伙伴"
