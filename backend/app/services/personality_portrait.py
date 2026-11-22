"""Write the 我的 personality portrait from archive conversation text.

The portrait quotes what the user already said. It is an explanation of those
words, not a match score, ranking, or state transition.
"""

from __future__ import annotations

import logging

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.conversation import AI_TURN_ROLE_USER, AISession, AITurn
from app.services.onboard_chat_service import onboard_chat_service
from app.services.relationship_profile_service import relationship_profile_service

logger = logging.getLogger(__name__)


def compose_personality_portrait(
    *,
    user_lines: list[str],
    relationship_notes: list[str] | None = None,
    ideal_notes: list[str] | None = None,
) -> str | None:
    lines = [line.strip() for line in user_lines if line and len(line.strip()) >= 6]
    lines = lines[-12:]
    notes = [note.strip() for note in (relationship_notes or []) if note and len(note.strip()) >= 12]
    ideals = [note.strip() for note in (ideal_notes or []) if note and len(note.strip()) >= 12]
    if not lines and not notes and not ideals:
        return None

    parts: list[str] = []
    if lines:
        quoted = "\n".join(f"{index}. {line[:280]}" for index, line in enumerate(lines, start=1))
        parts.append("你在建档里已经说过这些话。人格画像按原话写在这里，不是先贴一组标签：\n" + quoted)
    reading: list[str] = []
    if notes:
        reading.append("档案里还记下了这些原话或描述：\n" + "\n".join(f"- {note[:280]}" for note in notes[:6]))
    if ideals:
        reading.append("你描述想靠近的人：\n" + "\n".join(f"- {note[:280]}" for note in ideals[:4]))
    if reading:
        parts.append("\n".join(reading))
    if not parts:
        return None
    parts.append("这段画像只整理你已经说过的内容，好让「我的」记住你。它不打匹配分，也不改变合拍状态。")
    return "\n\n".join(parts)


async def load_personality_portrait(db: AsyncSession, user_id: int) -> str | None:
    """Best-effort. A missing ledger must not blank the rest of 我的."""
    try:
        lines: list[str] = []
        session = await onboard_chat_service.get_state(user_id=user_id, db=db)
        if session is not None:
            lines.extend(
                message.get("content", "")
                for message in session.history
                if message.get("role") == "user"
            )

        stored = await db.scalars(
            select(AITurn.content)
            .join(AISession, AISession.session_id == AITurn.session_id)
            .where(
                AITurn.user_id == user_id,
                AITurn.role == AI_TURN_ROLE_USER,
                AISession.mode == "onboarding",
            )
            .order_by(AITurn.created_at.asc())
        )
        lines.extend(list(stored))

        relationship_notes: list[str] = []
        ideal_notes: list[str] = []
        try:
            profile = await relationship_profile_service.get_profile(db, user_id)
            relationship_notes = list(profile.self_profile or [])
            ideal_notes = list(profile.ideal_partner_profile or [])
        except Exception:
            logger.info("personality_portrait.profile_skipped user_id=%s", user_id)

        # Drop exact repeats while keeping the earliest wording.
        seen: set[str] = set()
        unique: list[str] = []
        for line in lines:
            key = " ".join(line.split())
            if not key or key in seen:
                continue
            seen.add(key)
            unique.append(key)
        return compose_personality_portrait(
            user_lines=unique,
            relationship_notes=relationship_notes,
            ideal_notes=ideal_notes,
        )
    except Exception:
        logger.exception("personality_portrait.load_failed user_id=%s", user_id)
        return None
