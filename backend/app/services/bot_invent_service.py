"""Invent custom Personal Agent bots from a free-form requirement.

LLM may polish title/subtitle/opening/system_prompt. Heuristic fallback on failure.
Does NOT score matches or change match state.
"""

from __future__ import annotations

from typing import Any

from app.services.llm_service import llm_service
from app.utils.logging import get_logger

logger = get_logger(__name__)

_INVENT_SCHEMA: dict[str, Any] = {
    "type": "object",
    "properties": {
        "title": {"type": "string", "description": "助手短标题，≤12字"},
        "subtitle": {"type": "string", "description": "列表副标题，≤40字"},
        "opening": {"type": "string", "description": "可选开场白，≤80字"},
        "system_prompt": {"type": "string", "description": "人设提示，≤400字"},
    },
    "required": ["title", "subtitle", "system_prompt"],
}

_INVENT_SYSTEM = (
    "你是合拍 AI 的助手命名器。根据用户需求生成自定义 personal 社交 agent 元数据。"
    "场景是通用社交（兴趣、搭子、招聘、生意、共事、恋爱等均可），不要默认成婚恋-only 或婚恋咨询师。"
    "只输出匹配 schema 的 JSON。不要打匹配分、不要改关系状态、不要编造真人名单。"
)


def invent_bot_local(requirement: str) -> dict[str, str]:
    """Deterministic heuristic invent — always works offline."""
    trimmed = (requirement or "").strip() or "新助手"
    short = trimmed[:18]
    return {
        "title": short[:12],
        "subtitle": "按你的描述创建的助手",
        "opening": (
            f"你好，我是「{short[:12]}」。目的就是让我理解你。"
            "你刚说的需求我会当作起点，马上帮你理清细节。"
        ),
        "system_prompt": (
            f"你是合拍 AI 里的 personal 社交 agent「{short[:12]}」。用户需求：{trimmed}。"
            "用中文、温柔、具体地回应；首轮主动澄清关键细节并推进；"
            "帮助用户被理解；找人场景含兴趣/搭子/招聘/生意等，不要扮演婚恋咨询师；"
            "不要打匹配分或改关系状态。"
        ),
        "requirement": trimmed,
    }


async def invent_bot(requirement: str) -> tuple[dict[str, str], bool]:
    """
    Invent bot metadata. Returns (bot_fields, polished).
    polished=True when Doubao structured output succeeded.
    """
    local = invent_bot_local(requirement)
    trimmed = local["requirement"]
    if len(trimmed) < 2:
        return local, False

    try:
        data = await llm_service.structured_output(
            prompt=f"用户需求：{trimmed}\n请生成助手元数据 JSON。",
            schema=_INVENT_SCHEMA,
            max_tokens=600,
            system_override=_INVENT_SYSTEM,
        )
    except Exception as exc:
        logger.warning("bots.invent_llm_failed error=%s — using local heuristic", exc)
        return local, False

    if not isinstance(data, dict):
        return local, False

    title = str(data.get("title") or "").strip()[:12] or local["title"]
    subtitle = str(data.get("subtitle") or "").strip()[:48] or local["subtitle"]
    opening = str(data.get("opening") or "").strip()[:200] or local["opening"]
    system_prompt = (
        str(data.get("system_prompt") or "").strip()[:4000] or local["system_prompt"]
    )
    return {
        "title": title,
        "subtitle": subtitle,
        "opening": opening,
        "system_prompt": system_prompt,
        "requirement": trimmed,
    }, True
