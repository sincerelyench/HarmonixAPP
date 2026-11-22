"""Write the 我的 personality portrait from archive chat, daily companion chat,
and sentences already understood in the archive.

The portrait quotes those words. It is not a match score, ranking, or state
transition, and short trait tags are not enough.
"""

from __future__ import annotations

import logging

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.conversation import AI_TURN_ROLE_USER, AISession, AITurn
from app.models.user import UserMemory
from app.services.onboard_chat_service import onboard_chat_service
from app.services.relationship_profile_service import relationship_profile_service

logger = logging.getLogger(__name__)


def _unique_lines(lines: list[str], *, seen: set[str], minimum: int) -> list[str]:
    kept: list[str] = []
    for line in lines:
        key = " ".join(line.split())
        if len(key) < minimum or key in seen:
            continue
        seen.add(key)
        kept.append(key)
    return kept[-12:]


def compose_personality_portrait(
    *,
    user_lines: list[str] | None = None,
    companion_lines: list[str] | None = None,
    understood_notes: list[str] | None = None,
    relationship_notes: list[str] | None = None,
    ideal_notes: list[str] | None = None,
) -> str | None:
    seen: set[str] = set()
    archive = _unique_lines(user_lines or [], seen=seen, minimum=6)
    companion = _unique_lines(companion_lines or [], seen=seen, minimum=6)
    understood = _unique_lines(
        [*(understood_notes or []), *(relationship_notes or []), *(ideal_notes or [])],
        seen=seen,
        minimum=12,
    )
    if not archive and not companion and not understood:
        return None

    parts: list[str] = []
    if archive:
        quoted = "\n".join(f"{index}. {line[:280]}" for index, line in enumerate(archive, start=1))
        parts.append("你在建档里已经说过这些话。人格画像按原话写在这里，不是先贴一组标签：\n" + quoted)
    if companion:
        quoted = "\n".join(f"{index}. {line[:280]}" for index, line in enumerate(companion, start=1))
        parts.append("日常陪伴里，你已经说过这些话：\n" + quoted)
    if understood:
        quoted = "\n".join(f"- {line[:280]}" for line in understood[:8])
        parts.append("档案里已经理解到这些，不是一组标签：\n" + quoted)
    parts.append("这段画像只整理你已经说过、档案里已经理解到的内容，好让「我的」记住你。它不打匹配分，也不改变合拍状态。")
    return "\n\n".join(parts)


async def _turn_lines(db: AsyncSession, user_id: int, mode: str) -> list[str]:
    try:
        stored = await db.scalars(
            select(AITurn.content)
            .join(AISession, AISession.session_id == AITurn.session_id)
            .where(
                AITurn.user_id == user_id,
                AITurn.role == AI_TURN_ROLE_USER,
                AISession.mode == mode,
            )
            .order_by(AITurn.created_at.asc())
        )
        return [line for line in stored if isinstance(line, str)]
    except Exception:
        logger.info("personality_portrait.turns_skipped user_id=%s mode=%s", user_id, mode)
        return []


async def _memory_lines(db: AsyncSession, user_id: int) -> list[str]:
    """Archive understanding already written down. Private and match-only notes stay out."""
    try:
        rows = await db.execute(
            select(UserMemory.description, UserMemory.content)
            .where(
                UserMemory.user_id == user_id,
                UserMemory.is_deleted == 0,
                UserMemory.layer != "private",
                UserMemory.match_id.is_(None),
            )
            .order_by(UserMemory.created_at.desc())
            .limit(8)
        )
        lines: list[str] = []
        for description, content in rows.all():
            if isinstance(description, str):
                lines.append(description)
            if isinstance(content, str):
                lines.append(content)
        return lines
    except Exception:
        logger.info("personality_portrait.memory_skipped user_id=%s", user_id)
        return []


async def load_personality_portrait(db: AsyncSession, user_id: int) -> str | None:
    """Best-effort. A missing ledger must not blank the rest of 我的."""
    try:
        archive_lines: list[str] = []
        session = await onboard_chat_service.get_state(user_id=user_id, db=db)
        if session is not None:
            archive_lines.extend(
                message.get("content", "")
                for message in session.history
                if message.get("role") == "user"
            )
        archive_lines.extend(await _turn_lines(db, user_id, "onboarding"))
        companion_lines = await _turn_lines(db, user_id, "companion")

        relationship_notes: list[str] = []
        ideal_notes: list[str] = []
        try:
            profile = await relationship_profile_service.get_profile(db, user_id)
            relationship_notes = list(profile.self_profile or [])
            ideal_notes = list(profile.ideal_partner_profile or [])
        except Exception:
            logger.info("personality_portrait.profile_skipped user_id=%s", user_id)

        understood = await _memory_lines(db, user_id)
        return compose_personality_portrait(
            user_lines=archive_lines,
            companion_lines=companion_lines,
            understood_notes=understood,
            relationship_notes=relationship_notes,
            ideal_notes=ideal_notes,
        )
    except Exception:
        logger.exception("personality_portrait.load_failed user_id=%s", user_id)
        return None
