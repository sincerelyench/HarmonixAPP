from __future__ import annotations

from datetime import UTC, datetime
from typing import cast
from uuid import uuid4

from sqlalchemy import delete, desc, func, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.db.redis import cache_delete
from app.models.conversation import (
    AI_SESSION_STATUS_ACTIVE,
    AI_SESSION_STATUS_ARCHIVED,
    AI_SESSION_STATUS_FINALIZED,
    AISession,
    AITurn,
)
from app.models.user import User, UserEmbedding, UserMemory, UserTrait, UserTraitRefreshCandidate
from app.utils.logging import get_logger
from app.utils.profile_embedding import profile_embedding_cache_key

logger = get_logger(__name__)
settings = get_settings()


class ConversationTurnConflictError(ValueError):
    """同一会话内的 turn_id 被不同内容重复使用。"""


class ConversationService:
    async def create_session(
        self,
        *,
        db: AsyncSession,
        user_id: int,
        mode: str,
        session_id: str | None = None,
        title: str | None = None,
        match_id: int | None = None,
        metadata_json: dict | None = None,
    ) -> AISession:
        now = datetime.now(UTC)
        session = AISession(
            session_id=session_id or uuid4().hex,
            user_id=user_id,
            mode=mode,
            status=AI_SESSION_STATUS_ACTIVE,
            title=title,
            match_id=match_id,
            metadata_json=metadata_json,
            created_at=now,
            updated_at=now,
            finalized_at=None,
            last_turn_seq=0,
            last_turn_at=None,
        )
        db.add(session)
        await db.flush()
        await db.commit()
        return session

    async def get_session(self, *, db: AsyncSession, session_id: str) -> AISession | None:
        return cast(
            AISession | None,
            await db.scalar(select(AISession).where(AISession.session_id == session_id)),
        )

    async def list_sessions(
        self,
        *,
        db: AsyncSession,
        user_id: int,
        mode: str | None = None,
        limit: int = 20,
        include_archived: bool = False,
    ) -> list[AISession]:
        stmt = select(AISession).where(AISession.user_id == user_id)
        if not include_archived:
            stmt = stmt.where(AISession.status != AI_SESSION_STATUS_ARCHIVED)
        if mode is not None:
            stmt = stmt.where(AISession.mode == mode)
        rows = await db.scalars(stmt.order_by(desc(AISession.updated_at)).limit(limit))
        return list(rows)

    async def append_turn(
        self,
        *,
        db: AsyncSession,
        session: AISession,
        role: str,
        content: str,
        input_channel: str,
        interrupted: bool = False,
        started_at: datetime | None = None,
        ended_at: datetime | None = None,
        provider_meta_json: dict | None = None,
        turn_id: str | None = None,
    ) -> AITurn:
        session_id = session.session_id
        stable_turn_id = turn_id
        if stable_turn_id is not None:
            existing = await self._find_turn(
                db=db,
                session_id=session_id,
                turn_id=stable_turn_id,
            )
            if existing is not None:
                return self._accept_existing_turn(
                    existing=existing,
                    role=role,
                    content=content,
                    input_channel=input_channel,
                    interrupted=interrupted,
                )

        now = datetime.now(UTC)
        started = started_at or now
        ended = ended_at or now
        turn = AITurn(
            turn_id=stable_turn_id or uuid4().hex,
            session_id=session_id,
            user_id=session.user_id,
            match_id=session.match_id,
            sequence_no=session.last_turn_seq + 1,
            role=role,
            content=content,
            input_channel=input_channel,
            interrupted=interrupted,
            started_at=started,
            ended_at=ended,
            provider_meta_json=provider_meta_json,
            created_at=now,
        )
        db.add(turn)
        session.last_turn_seq = turn.sequence_no
        session.last_turn_at = ended
        session.updated_at = now
        try:
            await db.flush()
            await db.commit()
        except IntegrityError as exc:
            await db.rollback()
            if stable_turn_id is None:
                raise
            existing = await self._find_turn(
                db=db,
                session_id=session_id,
                turn_id=stable_turn_id,
            )
            if existing is None:
                raise
            return self._accept_existing_turn(
                existing=existing,
                role=role,
                content=content,
                input_channel=input_channel,
                interrupted=interrupted,
                cause=exc,
            )
        return turn

    async def _find_turn(
        self,
        *,
        db: AsyncSession,
        session_id: str,
        turn_id: str,
    ) -> AITurn | None:
        return cast(
            AITurn | None,
            await db.scalar(
                select(AITurn).where(
                    AITurn.session_id == session_id,
                    AITurn.turn_id == turn_id,
                )
            ),
        )

    @staticmethod
    def _accept_existing_turn(
        *,
        existing: AITurn,
        role: str,
        content: str,
        input_channel: str,
        interrupted: bool,
        cause: Exception | None = None,
    ) -> AITurn:
        same_payload = (
            existing.role == role
            and existing.content == content
            and existing.input_channel == input_channel
            and existing.interrupted == interrupted
        )
        if not same_payload:
            raise ConversationTurnConflictError("AI_TURN_CONFLICT") from cause
        logger.info(
            "conversation.turn_duplicate_accepted session_id=%s turn_id=%s",
            existing.session_id,
            existing.turn_id,
        )
        return existing

    async def list_turns(
        self,
        *,
        db: AsyncSession,
        session_id: str,
        limit: int = 50,
    ) -> list[AITurn]:
        rows = await db.scalars(
            select(AITurn)
            .where(AITurn.session_id == session_id)
            .order_by(AITurn.sequence_no.asc())
            .limit(limit)
        )
        return list(rows)

    async def finalize_session(self, *, db: AsyncSession, session: AISession) -> AISession:
        now = datetime.now(UTC)
        session.status = AI_SESSION_STATUS_FINALIZED
        session.finalized_at = now
        session.updated_at = now
        await db.commit()
        return session

    # ── Delete / Archive ────────────────────────────────────────────────────────

    async def archive_session(self, *, db: AsyncSession, session: AISession) -> AISession:
        now = datetime.now(UTC)
        session.status = AI_SESSION_STATUS_ARCHIVED
        session.updated_at = now
        await db.commit()
        logger.info("conversation.session_archived session_id=%s user_id=%s", session.session_id, session.user_id)
        return session

    async def archive_all_sessions(self, *, db: AsyncSession, user_id: int) -> int:
        now = datetime.now(UTC)
        stmt = (
            select(AISession)
            .where(AISession.user_id == user_id)
            .where(AISession.status != AI_SESSION_STATUS_ARCHIVED)
        )
        sessions = list(await db.scalars(stmt))
        count = 0
        for session in sessions:
            session.status = AI_SESSION_STATUS_ARCHIVED
            session.updated_at = now
            count += 1
        await db.execute(delete(UserTrait).where(UserTrait.user_id == user_id))
        await db.execute(delete(UserEmbedding).where(UserEmbedding.user_id == user_id))
        await db.execute(
            delete(UserTraitRefreshCandidate).where(
                UserTraitRefreshCandidate.user_id == user_id
            )
        )
        await db.execute(
            update(UserMemory)
            .where(
                UserMemory.user_id == user_id,
                UserMemory.is_deleted == 0,
            )
            .values(updated_at=now, is_deleted=1)
        )
        await db.execute(
            update(User)
            .where(User.id == user_id)
            .values(onboarding_stage="init", updated_at=now)
        )
        await db.commit()
        await cache_delete(
            f"traits:{user_id}",
            profile_embedding_cache_key(user_id, settings.doubao_embedding_model),
            f"matches:{user_id}",
        )
        logger.info("conversation.sessions_cleared user_id=%s count=%s", user_id, count)
        return count

    # ── Risk assessment ─────────────────────────────────────────────────────────

    async def _user_has_memories(self, *, db: AsyncSession, user_id: int) -> bool:
        count = await db.scalar(
            select(func.count(UserMemory.id)).where(
                UserMemory.user_id == user_id,
                UserMemory.is_deleted == 0,
            )
        )
        return (count or 0) > 0

    async def assess_session_risk(
        self, *, db: AsyncSession, session: AISession
    ) -> dict:
        has_onboarding = session.mode == "onboarding"
        has_memory = False
        if not has_onboarding:
            has_memory = await self._user_has_memories(db=db, user_id=session.user_id)

        parts: list[str] = []
        if has_onboarding:
            parts.append("画像")
        if has_memory:
            parts.append("记忆")

        warning = None
        if parts:
            targets = "和".join(parts)
            warning = (
                f"这段对话可能已用于生成{targets}。"
                f"单独删除这段聊天记录不会自动删除{targets}；如需一并清空，请使用“清空全部历史”。是否继续？"
            )

        return {
            "has_onboarding_risk": has_onboarding,
            "has_memory_risk": has_memory,
            "warning_message": warning,
        }

    async def get_clear_statistics(
        self, *, db: AsyncSession, user_id: int
    ) -> dict:
        all_sessions = await db.scalars(
            select(AISession).where(
                AISession.user_id == user_id,
                AISession.status != AI_SESSION_STATUS_ARCHIVED,
            )
        )
        sessions_list = list(all_sessions)
        total = len(sessions_list)

        onboarding_count = sum(1 for s in sessions_list if s.mode == "onboarding")
        has_any_memories = await self._user_has_memories(db=db, user_id=user_id)
        memory_risk_count = sum(1 for s in sessions_list if has_any_memories and s.mode != "onboarding")

        return {
            "total_sessions": total,
            "onboarding_risk_count": onboarding_count,
            "memory_risk_count": memory_risk_count,
        }


conversation_service = ConversationService()
