from datetime import UTC, datetime

from sqlalchemy import and_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import UserMemory, UserTrait
from app.models.voice import (
    VOICE_TURN_EXTRACTION_DONE,
    VOICE_TURN_EXTRACTION_FAILED,
    UserMemorySummary,
    VoiceSession,
    VoiceTurn,
)
from app.schemas.user import UserTraitItem
from app.services.conversation_extraction_service import conversation_extraction_service
from app.services.memory_service import (
    build_trait_freshness_block,
    get_relevant_memories,
)


class VoiceMemoryService:
    async def get_bootstrap_context(
        self,
        *,
        db: AsyncSession,
        user_id: int,
        match_id: int | None,
    ) -> tuple[str, int, str]:
        scope = "relationship" if match_id is not None else "user"
        summary = await db.scalar(
            select(UserMemorySummary).where(
                UserMemorySummary.user_id == user_id,
                UserMemorySummary.match_id == match_id,
                UserMemorySummary.scope == scope,
            )
        )

        if summary is None:
            summary_text, version = await self.refresh_summary(
                db=db,
                user_id=user_id,
                match_id=match_id,
            )
        else:
            summary_text = summary.summary_text
            version = summary.memory_version

        trait_rows = await db.scalars(select(UserTrait).where(UserTrait.user_id == user_id))
        traits = [
            UserTraitItem(
                trait_key=row.trait_key,
                trait_value=row.trait_value,
                trait_text=row.trait_text,
                confidence=row.confidence,
                last_validated_at=row.last_validated_at,
            )
            for row in trait_rows
        ]
        trait_freshness = build_trait_freshness_block(traits)
        return summary_text, version, trait_freshness

    async def refresh_summary(
        self,
        *,
        db: AsyncSession,
        user_id: int,
        match_id: int | None,
    ) -> tuple[str, int]:
        scope = "relationship" if match_id is not None else "user"
        memories = await get_relevant_memories(user_id, db, limit=5, match_id=match_id)
        if memories:
            lines = []
            for mem in memories:
                snippet = mem.content.strip().replace("\n", " ")
                if len(snippet) > 80:
                    snippet = snippet[:80] + "..."
                lines.append(f"- {mem.name}: {snippet}")
            summary_text = "\n".join(lines)
        else:
            summary_text = "暂无长期记忆，请基于当前对话理解用户意图。"

        row = await db.scalar(
            select(UserMemorySummary).where(
                UserMemorySummary.user_id == user_id,
                UserMemorySummary.match_id == match_id,
                UserMemorySummary.scope == scope,
            )
        )
        now = datetime.now(UTC)
        if row is None:
            row = UserMemorySummary(
                user_id=user_id,
                match_id=match_id,
                scope=scope,
                summary_text=summary_text,
                memory_version=1,
                updated_at=now,
            )
            db.add(row)
        else:
            row.summary_text = summary_text
            row.memory_version += 1
            row.updated_at = now

        await db.commit()
        return row.summary_text, row.memory_version

    async def extract_for_turn(
        self,
        *,
        db: AsyncSession,
        session_id: str,
        turn_id: str,
    ) -> None:
        session = await db.scalar(select(VoiceSession).where(VoiceSession.session_id == session_id))
        if session is None:
            return

        turn = await db.scalar(
            select(VoiceTurn).where(
                VoiceTurn.session_id == session_id,
                VoiceTurn.turn_id == turn_id,
            )
        )
        if turn is None:
            return

        fallback_history: list[dict[str, str]] = []
        turns = await db.scalars(
            select(VoiceTurn)
            .where(VoiceTurn.session_id == session_id)
            .order_by(VoiceTurn.sequence_no.asc())
            .limit(20)
        )
        turn_rows = list(turns)
        total_user_chars = 0
        for row in turn_rows:
            fallback_history.append({"role": "user", "content": row.user_transcript_final})
            total_user_chars += len(row.user_transcript_final)
            if row.assistant_response_final:
                fallback_history.append({"role": "assistant", "content": row.assistant_response_final})

        try:
            await conversation_extraction_service.run_for_session(
                db=db,
                user_id=session.user_id,
                session_id=session_id,
                source_mode=session.mode,
                match_id=session.match_id,
                fallback_history=fallback_history,
                fallback_msg_count=max(len([m for m in fallback_history if m.get("role") == "user"]), 1),
                current_char_count=total_user_chars if session.mode == "listening_record" else None,
            )
            turn.extraction_status = VOICE_TURN_EXTRACTION_DONE
            await db.commit()
        except Exception:
            turn.extraction_status = VOICE_TURN_EXTRACTION_FAILED
            await db.commit()
            return

        await self.refresh_summary(db=db, user_id=session.user_id, match_id=session.match_id)

    async def build_session_summary(
        self,
        *,
        db: AsyncSession,
        session_id: str,
    ) -> str:
        turns = await db.scalars(
            select(VoiceTurn)
            .where(VoiceTurn.session_id == session_id)
            .order_by(VoiceTurn.sequence_no.desc())
            .limit(3)
        )
        rows = list(turns)
        if not rows:
            return "本次会话较短，暂无可总结内容。"
        rows.reverse()
        lines = []
        for row in rows:
            snippet = row.user_transcript_final.strip().replace("\n", " ")
            if len(snippet) > 50:
                snippet = snippet[:50] + "..."
            lines.append(f"- {snippet}")
        return "本次会话重点:\n" + "\n".join(lines)

    async def get_discovery_info(
        self,
        *,
        db: AsyncSession,
        user_id: int,
        match_id: int | None,
    ) -> tuple[str | None, int]:
        scope = "relationship" if match_id is not None else "user"
        base_filter = and_(
            UserMemory.user_id == user_id,
            UserMemory.is_deleted == 0,
            (UserMemory.expires_at.is_(None))
            | (UserMemory.expires_at > datetime.now(UTC)),
        )
        scope_filter = (
            and_(base_filter, UserMemory.match_id == match_id)
            if match_id is not None
            else and_(base_filter, UserMemory.match_id.is_(None))
        )

        count_query = select(UserMemory.id).where(scope_filter)
        count_result = await db.scalars(count_query)
        discovery_count = len(list(count_result))

        latest = await db.scalar(
            select(UserMemory)
            .where(scope_filter)
            .order_by(UserMemory.created_at.desc())
            .limit(1)
        )
        if latest is None:
            return None, discovery_count

        snippet = latest.content.strip().replace("\n", " ")
        if len(snippet) > 80:
            snippet = snippet[:80] + "..."
        latest_discovery = f"{latest.name}: {snippet}"
        return latest_discovery, discovery_count

    async def get_memory_version(
        self,
        *,
        db: AsyncSession,
        user_id: int,
        match_id: int | None,
    ) -> int:
        scope = "relationship" if match_id is not None else "user"
        row = await db.scalar(
            select(UserMemorySummary).where(
                and_(
                    UserMemorySummary.user_id == user_id,
                    UserMemorySummary.match_id == match_id,
                    UserMemorySummary.scope == scope,
                )
            )
        )
        return row.memory_version if row is not None else 0


voice_memory_service = VoiceMemoryService()
