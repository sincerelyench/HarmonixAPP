from __future__ import annotations

from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.services.conversation_service import conversation_service
from app.services.memory_service import extract_memories_from_chat, get_memory_index
from app.services.trait_refresh_service import trait_refresh_service


class ConversationExtractionService:
    async def run_for_session(
        self,
        *,
        db: AsyncSession,
        user_id: int,
        session_id: str,
        source_mode: str,
        match_id: int | None,
        fallback_history: list[dict[str, str]] | None = None,
        fallback_msg_count: int | None = None,
        current_char_count: int | None = None,
    ) -> dict[str, Any]:
        """Run memory + trait-candidate extraction with canonical-first history."""
        chat_history: list[dict[str, str]] = []
        used_canonical = False

        canonical = await conversation_service.get_session(db=db, session_id=session_id)
        if canonical is not None:
            turns = await conversation_service.list_turns(db=db, session_id=session_id, limit=100)
            if turns:
                used_canonical = True
                chat_history = [{"role": t.role, "content": t.content} for t in turns]

        if not chat_history and fallback_history:
            chat_history = list(fallback_history)

        if not chat_history:
            return {
                "used_canonical": used_canonical,
                "message_count": 0,
                "memory_count": 0,
                "trait_candidate_count": 0,
            }

        user_msg_count = len([m for m in chat_history if m.get("role") == "user"])
        if used_canonical:
            current_msg_count = max(user_msg_count, 1)
        else:
            current_msg_count = max(user_msg_count, fallback_msg_count or 0, 1)

        existing_index = await get_memory_index(user_id, db)
        memories = await extract_memories_from_chat(
            user_id=user_id,
            db=db,
            chat_history=chat_history,
            current_msg_count=current_msg_count,
            existing_index=existing_index,
            match_id=match_id,
            current_char_count=current_char_count,
            session_id=session_id if current_char_count is not None else None,
        )
        trait_candidates = await trait_refresh_service.extract_from_chat(
            user_id=user_id,
            session_id=session_id,
            source_mode=source_mode,
            chat_history=chat_history,
            current_msg_count=current_msg_count,
            db=db,
        )

        return {
            "used_canonical": used_canonical,
            "message_count": current_msg_count,
            "memory_count": len(memories),
            "trait_candidate_count": len(trait_candidates),
        }


conversation_extraction_service = ConversationExtractionService()
