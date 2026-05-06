"""
Companion Chat Service — free-form AI companion for the Discover tab.

Architecture:
  - Each conversation session is identified by a UUID session_id (NOT user_id).
    A single user can have multiple runtime sessions cached in Redis.
  - Redis key: companion_session:{session_id}  (TTL 30 days)
  - A user's session index is stored at: companion_index:{user_id}
    (list of session_id, most recent first; TTL 90 days)
  - Redis keeps runtime session state for generation and resume behavior.
    Canonical user-visible history lives in ai_sessions/ai_turns.
  - Opening message: AI does NOT proactively speak when resuming an old session.
    It only speaks first for brand-new sessions (optional; callers may skip it).

Memory integration:
  - After each streaming turn completes, memory extraction is triggered
    asynchronously (fire-and-forget) via asyncio.create_task().
    This does NOT block the streaming response.
  - Before building the LLM messages, relevant user memories are fetched and
    injected as a <system-reminder> block at the top of the conversation.
  - The memory injection adds a DB call; it is guarded with a timeout so that
    a slow DB never stalls the companion response.

SSE event protocol (identical to onboard_chat_service):
  {"type": "delta", "text": "..."}   — streaming text chunk
  {"type": "meta", "session_id": "...", "message_count": N}  — end-of-turn metadata
  {"type": "done"}                   — stream complete
  {"type": "error", "message": "..."}— recoverable error

LLM boundary:
  - Used for: chat response generation (companion/support role)
  - Used for: background memory extraction (preference/feedback/context)
  - NOT used for: scoring, matching, state transitions

Isolation from onboarding:
  - Different Redis key prefix (companion_session vs onboard_session)
  - Different system prompt (emotional companion, not structured extraction)
  - No topic tracking, no phase logic, no can_extract flag
"""

from __future__ import annotations

import asyncio
import json
import uuid
from collections.abc import AsyncGenerator
from time import perf_counter, time
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.db.redis import cache_get_json, cache_set_json
from app.services.conversation_service import conversation_service
from app.services.llm_service import llm_service
from app.utils.logging import get_logger

logger = get_logger(__name__)

# ── Constants ─────────────────────────────────────────────────────────────────

SESSION_TTL_SECONDS = 86_400 * 30   # 30 days runtime cache for companion session state
INDEX_TTL_SECONDS = 86_400 * 90     # 90 days for the session index
SESSION_KEY_PREFIX = "companion_session"
INDEX_KEY_PREFIX = "companion_index"
MAX_SESSIONS_PER_USER = 50          # cap the index to prevent unbounded growth
MAX_HISTORY_LEN = 200               # max messages kept per session

# Memory injection timeout — don't stall streaming for a slow DB
_MEMORY_FETCH_TIMEOUT_SECONDS = 2.0

# Context compression — fold early messages into a summary when history grows long
_COMPRESS_THRESHOLD = 40            # trigger compression when history exceeds this
_COMPRESS_KEEP_RECENT = 20          # always keep this many raw recent messages
_COMPRESS_SUMMARY_MARKER = "[compressed_summary]"  # prefix to identify injected summaries


# ── Session Data Class ────────────────────────────────────────────────────────

class CompanionSession:
    """Serialisable companion session stored in Redis."""

    __slots__ = (
        "session_id",
        "user_id",
        "message_count",
        "history",
        "created_at",
        "updated_at",
        "title",  # first user message (truncated), used as preview in history list
    )

    def __init__(
        self,
        session_id: str,
        user_id: int,
        message_count: int = 0,
        history: list[dict[str, str]] | None = None,
        created_at: float | None = None,
        updated_at: float | None = None,
        title: str = "",
    ) -> None:
        now = time()
        self.session_id = session_id
        self.user_id = user_id
        self.message_count = message_count
        self.history: list[dict[str, str]] = history or []
        self.created_at = created_at or now
        self.updated_at = updated_at or now
        self.title = title

    def to_dict(self) -> dict[str, Any]:
        return {
            "session_id": self.session_id,
            "user_id": self.user_id,
            "message_count": self.message_count,
            "history": self.history,
            "created_at": self.created_at,
            "updated_at": self.updated_at,
            "title": self.title,
        }

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "CompanionSession":
        return cls(**data)

    def preview(self) -> str:
        """Last AI message truncated to 40 chars, used as list item subtitle."""
        for msg in reversed(self.history):
            if msg["role"] == "assistant":
                text = msg["content"]
                return text[:40] + ("…" if len(text) > 40 else "")
        return ""


# ── Redis helpers ─────────────────────────────────────────────────────────────

def _session_key(session_id: str) -> str:
    return f"{SESSION_KEY_PREFIX}:{session_id}"


def _index_key(user_id: int) -> str:
    return f"{INDEX_KEY_PREFIX}:{user_id}"


async def _load_session(session_id: str) -> CompanionSession | None:
    data = await cache_get_json(_session_key(session_id))
    if data is None:
        return None
    try:
        return CompanionSession.from_dict(data)
    except Exception as exc:
        logger.warning("companion.session_load_failed session_id=%s error=%s", session_id, exc)
        return None


async def _save_session(session: CompanionSession) -> None:
    session.updated_at = time()
    await cache_set_json(_session_key(session.session_id), session.to_dict(), SESSION_TTL_SECONDS)


async def _load_index(user_id: int) -> list[str]:
    """Load list of session_ids for a user (most recent first)."""
    data = await cache_get_json(_index_key(user_id))
    if isinstance(data, list):
        return data
    return []


async def _save_index(user_id: int, session_ids: list[str]) -> None:
    capped = session_ids[:MAX_SESSIONS_PER_USER]
    await cache_set_json(_index_key(user_id), capped, INDEX_TTL_SECONDS)


async def _register_session(user_id: int, session_id: str) -> None:
    """Prepend session_id to the user's index (dedup + cap)."""
    index = await _load_index(user_id)
    if session_id in index:
        index.remove(session_id)
    index.insert(0, session_id)
    await _save_index(user_id, index)


# ── Context compression ───────────────────────────────────────────────────────

def _should_compress(history: list[dict[str, str]]) -> bool:
    """
    Return True if the non-summary portion of history exceeds _COMPRESS_THRESHOLD.
    Counts only actual user/assistant turns, not injected summary messages.
    """
    real_msgs = [
        m for m in history
        if not (m["role"] == "system" and m["content"].startswith(_COMPRESS_SUMMARY_MARKER))
    ]
    return len(real_msgs) > _COMPRESS_THRESHOLD


async def _compress_history(
    session: "CompanionSession",
) -> None:
    """
    Fold early messages into a system-level summary block.

    Strategy:
    1. Split history into [old_turns | recent_turns], keeping _COMPRESS_KEEP_RECENT
       raw messages.
    2. Any existing compressed-summary message at index 0 is merged into the
       old_turns to be re-summarised (cascade compaction).
    3. Call LLM to summarise old_turns.
    4. Replace session.history with [summary_msg] + recent_turns and persist.

    This is always called asynchronously (never on the SSE hot path).
    """
    # Split off any existing summary at the front
    history_without_summary = [
        m for m in session.history
        if not (m["role"] == "system" and m["content"].startswith(_COMPRESS_SUMMARY_MARKER))
    ]
    existing_summaries = [
        m for m in session.history
        if m["role"] == "system" and m["content"].startswith(_COMPRESS_SUMMARY_MARKER)
    ]

    if len(history_without_summary) <= _COMPRESS_KEEP_RECENT:
        return  # nothing to fold

    to_compress = history_without_summary[:-_COMPRESS_KEEP_RECENT]
    recent = history_without_summary[-_COMPRESS_KEEP_RECENT:]

    # Include prior summary text as context for the LLM to merge
    prior_summary_text = ""
    if existing_summaries:
        prior_summary_text = existing_summaries[0]["content"].replace(
            _COMPRESS_SUMMARY_MARKER + "\n", ""
        )

    convo_block = "\n".join(
        f"{'用户' if m['role'] == 'user' else 'AI'}：{m['content']}"
        for m in to_compress
    )

    prior_section = (
        f"## 已有摘要\n{prior_summary_text}\n\n" if prior_summary_text else ""
    )
    compress_prompt = (
        f"{prior_section}"
        "## 需要压缩的对话片段\n"
        f"{convo_block}\n\n"
        "请将以上内容（以及已有摘要，如有）合并为一段简洁的中文摘要，"
        "保留关键情绪、话题转折和用户核心诉求。不超过200字。"
    )

    try:
        summary_text = await llm_service.generate(
            prompt=compress_prompt,
            max_tokens=300,
        )
    except Exception as exc:
        logger.warning(
            "companion.compress_llm_failed session_id=%s error=%s",
            session.session_id, exc,
        )
        return  # leave history unchanged on LLM failure

    summary_msg = {
        "role": "system",
        "content": f"{_COMPRESS_SUMMARY_MARKER}\n{summary_text}",
    }
    session.history = [summary_msg] + recent
    await _save_session(session)
    logger.info(
        "companion.history_compressed session_id=%s original=%s new=%s",
        session.session_id,
        len(history_without_summary) + len(existing_summaries),
        len(session.history),
    )


# ── Prompt builder ────────────────────────────────────────────────────────────

_COMPANION_SYSTEM_PROMPT = """你是合拍 AI 的陪伴助手。你的角色是一个真诚、温暖的朋友，专注于婚恋情感支持。

你的核心职责：
- 倾听用户的情绪和困惑，给予真实的情感回应
- 帮助用户梳理对感情和伴侣的期待
- 在用户焦虑或受伤时提供安慰和视角
- 当用户提到约会/见面时，提供实用的沟通建议

对话规则：
- 回复简洁，不超过3句话，像朋友发消息
- 每次只问一个问题（如果需要问的话）
- 不要给说教式的大段建议
- 不要假装是心理咨询师或治疗师
- 如果用户明显在寻找匹配/看候选人，温和引导他们去"合拍"页面

你不能做的：
- 不能承诺"你一定能找到"
- 不能对具体的人做评判或打分
- 不能替代真实的心理咨询（如有严重心理问题，建议寻求专业帮助）"""


# ── Main service class ────────────────────────────────────────────────────────

class CompanionService:

    async def _mirror_turn_to_conversation(
        self,
        *,
        db: AsyncSession,
        session: CompanionSession,
        user_message: str,
        assistant_message: str,
        match_id: int | None,
    ) -> None:
        canonical = await conversation_service.get_session(db=db, session_id=session.session_id)
        if canonical is None:
            canonical = await conversation_service.create_session(
                db=db,
                user_id=session.user_id,
                session_id=session.session_id,
                mode="companion",
                title=session.title,
                match_id=match_id,
                metadata_json={"source": "companion_session", "mirrors_companion_session_id": session.session_id},
            )

        await conversation_service.append_turn(
            db=db,
            session=canonical,
            role="user",
            content=user_message,
            input_channel="text",
            interrupted=False,
            provider_meta_json={"source": "companion_chat"},
        )
        await conversation_service.append_turn(
            db=db,
            session=canonical,
            role="assistant",
            content=assistant_message,
            input_channel="text",
            interrupted=False,
            provider_meta_json={"source": "companion_chat"},
        )

    async def _build_llm_messages(
        self,
        *,
        user_id: int,
        history: list[dict[str, str]],
        db: AsyncSession | None = None,
        match_id: int | None = None,
    ) -> list[dict[str, str]]:
        from app.services.memory_service import (
            build_memory_context,
            build_trait_freshness_block,
            get_relevant_memories,
        )

        memory_block = ""
        trait_freshness_block = ""
        if db is not None:
            try:
                from app.db.database import SessionLocal
                from app.models.user import UserTrait
                from app.schemas.user import UserTraitItem as _UTI
                from sqlalchemy import select as _select

                async def _fetch_context():
                    async with SessionLocal() as mem_db:
                        memories = await get_relevant_memories(user_id, mem_db, limit=5, match_id=match_id)
                        trait_rows = await mem_db.scalars(
                            _select(UserTrait).where(UserTrait.user_id == user_id)
                        )
                        traits = [
                            _UTI(
                                trait_key=r.trait_key,
                                trait_value=r.trait_value,
                                trait_text=r.trait_text,
                                confidence=r.confidence,
                                last_validated_at=r.last_validated_at,
                            )
                            for r in trait_rows
                        ]
                        return memories, traits

                memories, traits = await asyncio.wait_for(
                    _fetch_context(),
                    timeout=_MEMORY_FETCH_TIMEOUT_SECONDS,
                )
                memory_block = build_memory_context(memories)
                trait_freshness_block = build_trait_freshness_block(traits)
            except asyncio.TimeoutError:
                logger.warning(
                    "companion.memory_fetch_timeout user_id=%s — proceeding without memory",
                    user_id,
                )
            except Exception as exc:
                logger.warning(
                    "companion.memory_fetch_failed user_id=%s error=%s",
                    user_id, exc,
                )

        system_content = _COMPANION_SYSTEM_PROMPT
        extra_blocks = [b for b in [memory_block, trait_freshness_block] if b]
        if extra_blocks:
            system_content = _COMPANION_SYSTEM_PROMPT + "\n\n" + "\n\n".join(extra_blocks)

        messages: list[dict[str, str]] = [{"role": "system", "content": system_content}]
        messages.extend(history)
        return messages

    async def generate_reply_for_history(
        self,
        *,
        user_id: int,
        history: list[dict[str, str]],
        db: AsyncSession | None = None,
        match_id: int | None = None,
    ) -> str:
        messages = await self._build_llm_messages(
            user_id=user_id,
            history=history,
            db=db,
            match_id=match_id,
        )

        chunks: list[str] = []
        async for chunk in self._stream_with_messages(messages):
            chunks.append(chunk)
        return "".join(chunks).strip()

    async def stream_reply_for_history(
        self,
        *,
        user_id: int,
        history: list[dict[str, str]],
        db: AsyncSession | None = None,
        match_id: int | None = None,
    ) -> AsyncGenerator[str, None]:
        """Like generate_reply_for_history but yields raw token chunks for SSE streaming."""
        messages = await self._build_llm_messages(
            user_id=user_id,
            history=history,
            db=db,
            match_id=match_id,
        )
        async for chunk in self._stream_with_messages(messages):
            yield chunk

    async def create_session(self, user_id: int) -> CompanionSession:
        """Create a new companion session and register it in the user's index."""
        session = CompanionSession(
            session_id=str(uuid.uuid4()),
            user_id=user_id,
        )
        await _save_session(session)
        await _register_session(user_id, session.session_id)
        logger.info("companion.session_created user_id=%s session_id=%s", user_id, session.session_id)
        return session

    async def get_session(self, session_id: str) -> CompanionSession | None:
        """Load an existing session by ID."""
        return await _load_session(session_id)

    async def list_sessions(self, user_id: int) -> list[dict[str, Any]]:
        """
        Return summary list of all sessions for a user (most recent first).
        Each entry: {session_id, title, preview, message_count, updated_at}
        Dead session_ids (expired in Redis) are silently skipped and removed from index.
        """
        index = await _load_index(user_id)
        summaries = []
        valid_ids = []

        for sid in index:
            session = await _load_session(sid)
            if session is None:
                continue  # expired — skip
            valid_ids.append(sid)
            summaries.append({
                "session_id": session.session_id,
                "title": session.title or "新对话",
                "preview": session.preview(),
                "message_count": session.message_count,
                "updated_at": session.updated_at,
            })

        # Clean up expired IDs from index
        if len(valid_ids) != len(index):
            await _save_index(user_id, valid_ids)

        return summaries

    async def stream_chat_turn(
        self,
        user_id: int,
        user_message: str,
        session_id: str | None,
        db: AsyncSession | None = None,
        match_id: int | None = None,
    ) -> AsyncGenerator[str, None]:
        """
        Process one user message and stream the AI response.
        If session_id is None or not found, creates a new session.
        Returns an async generator yielding SSE-formatted strings.

        db: optional AsyncSession.  When provided, relevant memories are
            injected into the LLM context and background extraction runs
            after the turn completes.
        match_id: optional.  When provided, relationship-scoped memories for
            this match pair are injected and extracted alongside user memories.
        """
        async for chunk in self._stream_impl(user_id, user_message, session_id, db, match_id):
            yield chunk

    async def _stream_impl(
        self,
        user_id: int,
        user_message: str,
        session_id: str | None,
        db: AsyncSession | None = None,
        match_id: int | None = None,
    ) -> AsyncGenerator[str, None]:
        # Load or create session
        session: CompanionSession | None = None
        if session_id:
            session = await _load_session(session_id)
            if session is None:
                logger.info("companion.session_expired session_id=%s — creating new", session_id)

        if session is None:
            session = await self.create_session(user_id)

        # Set title from first user message
        if not session.title:
            session.title = user_message[:30] + ("…" if len(user_message) > 30 else "")

        # Append user message
        session.history.append({"role": "user", "content": user_message})
        session.message_count += 1

        # Trim history if it grows too long (keep most recent)
        if len(session.history) > MAX_HISTORY_LEN:
            session.history = session.history[-MAX_HISTORY_LEN:]

        messages = await self._build_llm_messages(
            user_id=user_id,
            history=session.history,
            db=db,
            match_id=match_id,
        )

        # Stream AI response
        full_ai_reply = ""
        started = perf_counter()
        try:
            async for chunk in self._stream_with_messages(messages):
                full_ai_reply += chunk
                yield f"data: {json.dumps({'type': 'delta', 'text': chunk})}\n\n"
        except Exception as exc:
            logger.error("companion.stream_failed session_id=%s error=%s", session.session_id, exc)
            yield f"data: {json.dumps({'type': 'error', 'message': 'AI 暂时不可用，请稍后再试'})}\n\n"
            return

        elapsed = int((perf_counter() - started) * 1000)
        logger.info(
            "companion.turn_streamed session_id=%s msg=%s latency_ms=%s",
            session.session_id,
            session.message_count,
            elapsed,
        )

        # Append AI reply to history
        session.history.append({"role": "assistant", "content": full_ai_reply})

        # Persist
        await _save_session(session)

        # Ensure this session is at top of user's index
        await _register_session(user_id, session.session_id)

        if db is not None:
            try:
                await self._mirror_turn_to_conversation(
                    db=db,
                    session=session,
                    user_message=user_message,
                    assistant_message=full_ai_reply,
                    match_id=match_id,
                )
            except Exception as exc:
                logger.warning(
                    "companion.turn_conversation_mirror_failed session_id=%s error=%s",
                    session.session_id,
                    exc,
                )

        # ── Background memory extraction (fire-and-forget) ─────────────────
        # Runs AFTER streaming completes so it never delays the response.
        # IMPORTANT: the request-scoped `db` session is closed when the request
        # context exits, which may happen before the background task runs.
        # We therefore open a fresh DB session inside the task.
        if db is not None:
            _history_snapshot = list(session.history)
            _msg_count = session.message_count
            _user_id = user_id
            _match_id = match_id
            _session_id = session.session_id

            async def _bg_extract() -> None:
                from app.db.database import SessionLocal
                from app.services.conversation_extraction_service import conversation_extraction_service
                try:
                    async with SessionLocal() as bg_db:
                        await conversation_extraction_service.run_for_session(
                            db=bg_db,
                            user_id=_user_id,
                            session_id=_session_id,
                            source_mode="companion",
                            match_id=_match_id,
                            fallback_history=_history_snapshot,
                            fallback_msg_count=_msg_count,
                        )
                except Exception as exc:
                    logger.warning(
                        "companion.bg_extract_failed user_id=%s error=%s",
                        _user_id, exc,
                    )

            asyncio.create_task(_bg_extract())

        # ── Background context compression (fire-and-forget) ───────────────
        # Only triggered when history grows beyond the threshold.
        # Uses a snapshot of the session object loaded fresh from Redis to avoid
        # racing with the already-saved session above.
        if _should_compress(session.history):
            _session_id_for_compress = session.session_id

            async def _bg_compress() -> None:
                fresh = await _load_session(_session_id_for_compress)
                if fresh is None:
                    return
                await _compress_history(fresh)

            asyncio.create_task(_bg_compress())

        # Send meta event
        meta = {
            "type": "meta",
            "session_id": session.session_id,
            "message_count": session.message_count,
        }
        yield f"data: {json.dumps(meta, ensure_ascii=False)}\n\n"
        yield "data: {\"type\": \"done\"}\n\n"

    async def _stream_with_messages(
        self, messages: list[dict[str, str]]
    ) -> AsyncGenerator[str, None]:
        """Stream from LLM using the full messages list."""
        try:
            stream_response = await llm_service._client.chat.completions.create(
                model=llm_service._require_model(),
                messages=messages,  # type: ignore[arg-type]
                max_tokens=300,
                temperature=0.80,
                top_p=0.9,
                stream=True,
            )
            async for chunk in stream_response:
                delta = chunk.choices[0].delta if chunk.choices else None
                if delta and delta.content:
                    yield delta.content
        except Exception as exc:
            logger.warning("companion.stream_chat_failed error=%s — falling back", exc)
            # Non-streaming fallback
            system_content = next(
                (m["content"] for m in messages if m["role"] == "system"), ""
            )
            history_str = "\n".join(
                f"{'AI' if m['role'] == 'assistant' else '用户'}：{m['content']}"
                for m in messages
                if m["role"] != "system"
            )
            combined_prompt = f"{system_content}\n\n对话历史：\n{history_str}"
            text = await llm_service.generate(prompt=combined_prompt, max_tokens=300)
            for chunk in llm_service._chunk_text(text, size=8):
                yield chunk


companion_service = CompanionService()
