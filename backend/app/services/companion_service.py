"""
Companion Chat Service — free-form AI companion for the Discover tab.

Architecture:
  - Each conversation session is identified by a UUID session_id (NOT user_id).
    A single user can have multiple historical sessions stored in Redis.
  - Redis key: companion_session:{session_id}  (TTL 30 days)
  - A user's session index is stored at: companion_index:{user_id}
    (list of session_id, most recent first; TTL 90 days)
  - History is maintained server-side; frontend sends only the new message.
  - Opening message: AI does NOT proactively speak when resuming an old session.
    It only speaks first for brand-new sessions (optional; callers may skip it).

SSE event protocol (identical to onboard_chat_service):
  {"type": "delta", "text": "..."}   — streaming text chunk
  {"type": "meta", "session_id": "...", "message_count": N}  — end-of-turn metadata
  {"type": "done"}                   — stream complete
  {"type": "error", "message": "..."}— recoverable error

LLM boundary:
  - Used for: chat response generation (companion/support role)
  - NOT used for: scoring, matching, state transitions

Isolation from onboarding:
  - Different Redis key prefix (companion_session vs onboard_session)
  - Different system prompt (emotional companion, not structured extraction)
  - No topic tracking, no phase logic, no can_extract flag
"""

from __future__ import annotations

import json
import uuid
from collections.abc import AsyncGenerator
from time import perf_counter, time
from typing import Any

from app.db.redis import cache_get_json, cache_set_json
from app.services.llm_service import llm_service
from app.utils.logging import get_logger

logger = get_logger(__name__)

# ── Constants ─────────────────────────────────────────────────────────────────

SESSION_TTL_SECONDS = 86_400 * 30   # 30 days — companion history is long-lived
INDEX_TTL_SECONDS = 86_400 * 90     # 90 days for the session index
SESSION_KEY_PREFIX = "companion_session"
INDEX_KEY_PREFIX = "companion_index"
MAX_SESSIONS_PER_USER = 50          # cap the index to prevent unbounded growth
MAX_HISTORY_LEN = 200               # max messages kept per session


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
    ) -> AsyncGenerator[str, None]:
        """
        Process one user message and stream the AI response.
        If session_id is None or not found, creates a new session.
        Returns an async generator yielding SSE-formatted strings.
        """
        return self._stream_impl(user_id, user_message, session_id)

    async def _stream_impl(
        self,
        user_id: int,
        user_message: str,
        session_id: str | None,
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

        # Build messages for LLM
        messages: list[dict[str, str]] = [
            {"role": "system", "content": _COMPANION_SYSTEM_PROMPT},
        ]
        messages.extend(session.history)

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
