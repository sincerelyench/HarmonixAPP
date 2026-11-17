import json
from collections.abc import AsyncGenerator
from datetime import UTC, datetime
from typing import Literal, cast

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.redis import cache_delete, cache_get_json, cache_set_json
from app.models.chat import Conversation
from app.models.match import Match
from app.models.user import User, UserTrait
from app.schemas.chat import ChatMessageItem
from app.services.llm_service import llm_service


class ChatService:
    async def send_demo_message(
        self,
        db: AsyncSession,
        match_id: int,
        user_id: int,
        message: str,
    ) -> str:
        match = await db.scalar(select(Match).where(Match.id == match_id))
        if match is None:
            raise ValueError("Match not found")
        if user_id not in {match.user_low, match.user_high}:
            raise ValueError("User not in this match")

        candidate_id = match.user_high if user_id == match.user_low else match.user_low
        candidate = await db.scalar(select(User).where(User.id == candidate_id))
        if candidate is None:
            raise ValueError("Candidate not found")

        # Save user's message
        await self._append_message(
            db=db, match_id=match_id, user_id=user_id, role="user", content=message
        )
        await db.commit()
        await cache_delete(f"conv:{match_id}")

        trait_text = await self._load_user_trait_summary(db=db, user_id=candidate_id)
        name = candidate.nickname or f"User {candidate_id}"

        # Get context to make reply more natural
        context = await self._load_context(db=db, match_id=match_id)

        prompt = (
            f"You are {name}. Your traits:\n{trait_text}\n\n"
            "Respond naturally to the user based on your personality. Keep it short.\n\n"
            f"Recent context:\n{self._render_context(context)}"
        )
        reply = await llm_service.generate(prompt=prompt, max_tokens=300)
        reply = reply.strip()

        # Save candidate's reply
        await self._append_message(
            db=db, match_id=match_id, user_id=candidate_id, role="assistant", content=reply
        )
        await db.commit()
        await cache_delete(f"conv:{match_id}")

        return reply

    async def suggest_reply(
        self,
        db: AsyncSession,
        match_id: int,
        user_id: int,
        user_message: str,
    ) -> tuple[str, int]:
        match = await db.scalar(select(Match).where(Match.id == match_id))
        if match is None:
            raise ValueError("Match not found")
        if user_id not in {match.user_low, match.user_high}:
            raise ValueError("User not in this match")

        await self._assert_chat_allowed(db=db, user_id=user_id, match_id=match_id)

        context = await self._load_context(db=db, match_id=match_id)
        context_count = len(context)
        trait_text = await self._load_user_trait_summary(db=db, user_id=user_id)

        prompt = (
            "You are assisting a user to craft a thoughtful dating app message. "
            "Provide one concise, warm, and actionable reply suggestion only.\n\n"
            f"User traits:\n{trait_text}\n\n"
            f"Recent context:\n{self._render_context(context)}\n\n"
            f"Latest user draft:\n{user_message}"
        )
        suggestion = await llm_service.generate(prompt=prompt, max_tokens=300)

        # H12: Only persist the user's actual message to conversation history.
        # The AI suggestion is returned to the client but NOT stored — it is a
        # draft aid, not a sent message. Storing it would corrupt chat context.
        await self._append_message(
            db=db, match_id=match_id, user_id=user_id, role="user", content=user_message
        )
        await db.commit()
        await cache_delete(f"conv:{match_id}")

        return suggestion.strip(), context_count

    async def stream_coaching(
        self,
        db: AsyncSession,
        match_id: int,
        user_id: int,
        prompt: str,
    ) -> AsyncGenerator[str, None]:
        match = await db.scalar(select(Match).where(Match.id == match_id))
        if match is None:
            raise ValueError("Match not found")
        if user_id not in {match.user_low, match.user_high}:
            raise ValueError("User not in this match")

        await self._assert_chat_allowed(db=db, user_id=user_id, match_id=match_id)

        context = await self._load_context(db=db, match_id=match_id)
        trait_text = await self._load_user_trait_summary(db=db, user_id=user_id)

        final_prompt = (
            "Provide supportive relationship coaching in short chunks.\n\n"
            f"User traits:\n{trait_text}\n\n"
            f"Recent context:\n{self._render_context(context)}\n\n"
            f"User request:\n{prompt}"
        )
        return llm_service.stream(prompt=final_prompt, max_tokens=300)

    @staticmethod
    async def _assert_chat_allowed(
        db: AsyncSession, user_id: int, match_id: int
    ) -> None:
        """Enforce exclusive chat mode: once a user is in heartbeat, they may only
        chat within their heartbeat match. Any attempt to use another match raises."""
        user = await db.scalar(select(User).where(User.id == user_id))
        if user is None:
            raise ValueError("User not found")
        if user.heartbeat_match_id is not None and user.heartbeat_match_id != match_id:
            raise ValueError(
                "You are in exclusive heartbeat mode and may only chat with your "
                "matched partner. Other conversations are not available."
            )

    async def _load_context(
        self, db: AsyncSession, match_id: int
    ) -> list[ChatMessageItem]:
        cache_key = f"conv:{match_id}"
        cached = await cache_get_json(cache_key)
        if isinstance(cached, list):
            return [ChatMessageItem.model_validate(item) for item in cached]

        rows = await db.scalars(
            select(Conversation)
            .where(Conversation.match_id == match_id)
            .order_by(Conversation.created_at.desc(), Conversation.id.desc())
            .limit(20)
        )
        messages: list[ChatMessageItem] = []
        for row in reversed(list(rows)):
            if row.role not in ("user", "assistant", "system"):
                continue
            messages.append(
                ChatMessageItem(
                    role=cast(Literal["user", "assistant", "system"], row.role),
                    content=row.content,
                )
            )
        await cache_set_json(
            cache_key,
            [item.model_dump() for item in messages],
            ttl_seconds=30 * 60,
        )
        return messages

    async def _load_user_trait_summary(self, db: AsyncSession, user_id: int) -> str:
        rows = await db.scalars(select(UserTrait).where(UserTrait.user_id == user_id))
        traits = []
        for row in rows:
            if row.trait_value is not None:
                traits.append(f"{row.trait_key}: {row.trait_value}")
            elif row.trait_text is not None:
                traits.append(f"{row.trait_key}: {row.trait_text}")
        return "\n".join(traits) if traits else "No traits available"

    async def _append_message(
        self,
        db: AsyncSession,
        match_id: int,
        user_id: int,
        role: str,
        content: str,
    ) -> None:
        db.add(
            Conversation(
                match_id=match_id,
                user_id=user_id,
                role=role,
                content=content,
                created_at=datetime.now(UTC),
            )
        )
        await db.flush()

    @staticmethod
    def _render_context(context: list[ChatMessageItem]) -> str:
        if not context:
            return "(empty)"
        payload = [{"role": item.role, "content": item.content} for item in context]
        return json.dumps(payload, ensure_ascii=True)


chat_service = ChatService()
