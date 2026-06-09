"""
memory_service.py — Persistent episodic memory for users and match relationships.

Architecture overview:
──────────────────────
1. Storage: `user_memories` PostgreSQL table (see UserMemory ORM model).
2. Index: lightweight Redis key `memory_index:{user_id}` containing the
   name + description of every active memory for that user.  Kept ≤ 150
   entries / 20 KB (same limits as the design doc).  Used as a cheap
   "table of contents" that the LLM can scan to decide which full records
   to fetch.
3. Extraction: async, called after a companion chat turn.  Throttled:
   minimum 8 new messages between runs and minimum 60 s wall-clock gap.
   Only memories with confidence ≥ 0.5 are written.
4. Injection: `build_memory_context()` returns a ready-to-insert system-
   reminder block for LLM calls.  Includes freshness prefixes so the LLM
   doesn't have to do date arithmetic.
5. Freshness: memories older than 7 days get a soft warning prefix;
   older than 30 days get a stronger one.

LLM boundary (strictly enforced):
  ✅ extract insights from chat text (preference / feedback / context)
  ✅ generate human-readable freshness hints
  ❌ make match scoring decisions
  ❌ change relationship status

Design references:
  - §2 (memory layers / types), §3.3 (freshness), §4.1 (extractor throttle),
    §5.2 (injection strategy) from the memory system design doc.
"""

from __future__ import annotations

import json
import re
from datetime import UTC, datetime, timedelta
from time import time
from typing import Any

from sqlalchemy import and_, select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.redis import cache_get_json, cache_set_json
from app.models.user import (
    MEMORY_LAYER_RELATIONSHIP,
    MEMORY_LAYER_USER,
    MEMORY_TYPE_CONTEXT,
    MEMORY_TYPE_FEEDBACK,
    MEMORY_TYPE_PREFERENCE,
    MEMORY_TYPE_REFERENCE,
    UserMemory,
)
from app.schemas.user import UserTraitItem
from app.services.llm_service import llm_service
from app.utils.logging import get_logger

logger = get_logger(__name__)

# ── Constants ──────────────────────────────────────────────────────────────────

# Index limits: keep the Redis index small so it fits in LLM context cheaply.
_INDEX_MAX_ENTRIES = 150
_INDEX_MAX_BYTES = 20 * 1024        # 20 KB
_INDEX_DESCRIPTION_MAX_CHARS = 100
_INDEX_TTL_SECONDS = 86_400         # 1 day — rebuilt on every write

# Extraction throttle
_EXTRACT_MIN_NEW_MESSAGES = 8       # don't run unless ≥ 8 new msgs since last run
_EXTRACT_MIN_INTERVAL_SECONDS = 60  # at least 60 s between runs per user
_EXTRACT_MAX_MEMORIES_PER_RUN = 5   # cap so one noisy session doesn't flood DB
_EXTRACT_MIN_CONFIDENCE = 0.5       # discard anything below this
_LISTENING_MIN_CHARS = 200          # listening_record: run when ≥ 200 user chars accumulated

# Memory caps per user
_MAX_MEMORIES_PER_USER = 300
_EVICT_BATCH_SIZE = 20              # remove this many when over the cap

# TTL for context-type memories (life events change; preferences don't)
_CONTEXT_MEMORY_TTL_DAYS = 90
_REFERENCE_MEMORY_TTL_DAYS = 180

# Freshness thresholds (days)
_FRESHNESS_WARN_DAYS = 7
_FRESHNESS_STALE_DAYS = 30

# Redis key for extraction throttle state
_EXTRACT_STATE_PREFIX = "memory_extract_state"
_EXTRACT_STATE_TTL_SECONDS = 86_400 * 7    # 7 days

# ── Freshness helpers ──────────────────────────────────────────────────────────

def get_freshness_prefix(memory: UserMemory) -> str:
    """
    Return a human-readable staleness warning to prepend when injecting a
    memory into LLM context.  Empty string means the memory is fresh.

    LLMs are poor at date arithmetic, so we convert age to relative text.
    """
    if memory.updated_at is None:
        return ""
    age_days = (datetime.now(UTC) - memory.updated_at).days
    if age_days <= 1:
        return ""
    if age_days < 7:
        age_text = f"{age_days}天前"
        return f"[最后更新: {age_text}]"
    if age_days < 30:
        weeks = age_days // 7
        return f"[⚠️ 此记忆{weeks}周前更新，内容可能已变化]"
    months = age_days // 30
    return (
        f"[⚠️ 此记忆{months}个月前更新，可能已过时。"
        "涉及对方近期状态的描述请谨慎使用]"
    )


def _compute_expires_at(memory_type: str) -> datetime | None:
    """Return an expiry timestamp for context/reference memories; None otherwise."""
    if memory_type == MEMORY_TYPE_CONTEXT:
        return datetime.now(UTC) + timedelta(days=_CONTEXT_MEMORY_TTL_DAYS)
    if memory_type == MEMORY_TYPE_REFERENCE:
        return datetime.now(UTC) + timedelta(days=_REFERENCE_MEMORY_TTL_DAYS)
    return None


# ── Index management ───────────────────────────────────────────────────────────

def _memory_index_key(user_id: int) -> str:
    return f"memory_index:{user_id}"


def _build_index_line(memory: UserMemory) -> str:
    """Single line in the index: [type:name](id) — description"""
    desc = memory.description[:_INDEX_DESCRIPTION_MAX_CHARS]
    if len(memory.description) > _INDEX_DESCRIPTION_MAX_CHARS:
        desc += "…"
    return f"- [{memory.memory_type}:{memory.name}]({memory.id}) — {desc}"


async def rebuild_memory_index(user_id: int, db: AsyncSession) -> str:
    """
    Rebuild the Redis index for a user from DB and return the index string.
    Called after every memory write.
    """
    rows = await db.scalars(
        select(UserMemory)
        .where(
            and_(
                UserMemory.user_id == user_id,
                UserMemory.is_deleted == 0,
                (UserMemory.expires_at.is_(None))
                | (UserMemory.expires_at > datetime.now(UTC)),
            )
        )
        .order_by(UserMemory.updated_at.desc())
        .limit(_INDEX_MAX_ENTRIES)
    )
    memories = list(rows)

    lines = [_build_index_line(m) for m in memories]
    index_str = "\n".join(lines)

    # Enforce byte cap
    if len(index_str.encode()) > _INDEX_MAX_BYTES:
        # Trim from the end (oldest) until we fit
        while lines and len("\n".join(lines).encode()) > _INDEX_MAX_BYTES:
            lines.pop()
        omitted = len(memories) - len(lines)
        index_str = "\n".join(lines)
        if omitted:
            index_str += f"\n… (省略 {omitted} 条旧记忆)"

    await cache_set_json(_memory_index_key(user_id), index_str, _INDEX_TTL_SECONDS)
    return index_str


async def get_memory_index(user_id: int, db: AsyncSession) -> str:
    """Return cached index; rebuild from DB on cache miss."""
    cached = await cache_get_json(_memory_index_key(user_id))
    if isinstance(cached, str):
        return cached
    return await rebuild_memory_index(user_id, db)


# ── Write helpers ──────────────────────────────────────────────────────────────

async def _evict_stale_memories(user_id: int, db: AsyncSession) -> None:
    """
    Soft-delete the oldest + lowest-confidence memories when the user is over cap.
    """
    count_result = await db.execute(
        select(UserMemory.id)
        .where(and_(UserMemory.user_id == user_id, UserMemory.is_deleted == 0))
    )
    ids = [row[0] for row in count_result]
    if len(ids) <= _MAX_MEMORIES_PER_USER:
        return

    # Load candidates sorted by confidence ASC, created_at ASC (oldest+weakest first)
    evict_candidates = await db.scalars(
        select(UserMemory)
        .where(and_(UserMemory.user_id == user_id, UserMemory.is_deleted == 0))
        .order_by(UserMemory.confidence.asc(), UserMemory.created_at.asc())
        .limit(_EVICT_BATCH_SIZE)
    )
    for mem in evict_candidates:
        mem.is_deleted = 1
    await db.flush()
    logger.info("memory.evicted user_id=%s count=%s", user_id, _EVICT_BATCH_SIZE)


_SENSITIVE_PATTERNS = [
    re.compile(r"1[3-9]\d{9}"),                  # CN mobile
    re.compile(r"\d{17}[\dXx]"),                  # CN ID card
    re.compile(r"\d{16,19}"),                      # bank card
    re.compile(r"[\w.\-]+@[\w.\-]+\.\w+"),         # email
    re.compile(r"密码[:：]\s*\S+"),                 # password
]


def _redact_sensitive(text: str) -> str:
    for pat in _SENSITIVE_PATTERNS:
        text = pat.sub("[已脱敏]", text)
    return text


async def write_memory(
    db: AsyncSession,
    user_id: int,
    layer: str,
    memory_type: str,
    name: str,
    description: str,
    content: str,
    source: str,
    confidence: float,
    match_id: int | None = None,
    _commit: bool = True,
) -> UserMemory | None:
    """
    Persist a single memory record after validation.

    Returns the created UserMemory, or None if validation failed.

    _commit: when True (default), this function owns the commit.  Pass False
    when the caller manages the transaction (e.g. save_feedback already commits).
    Using False avoids a double-commit on the same session and keeps the caller's
    unit-of-work intact.
    """
    if confidence < _EXTRACT_MIN_CONFIDENCE:
        logger.debug(
            "memory.write_skipped_low_confidence user_id=%s name=%s confidence=%.2f",
            user_id, name, confidence,
        )
        return None

    # Redact sensitive data before persisting
    content = _redact_sensitive(content)
    description = _redact_sensitive(description)

    now = datetime.now(UTC)
    memory = UserMemory(
        user_id=user_id,
        match_id=match_id,
        layer=layer,
        memory_type=memory_type,
        name=name,
        description=description,
        content=content,
        source=source,
        confidence=confidence,
        created_at=now,
        updated_at=now,
        last_validated_at=now,
        expires_at=_compute_expires_at(memory_type),
        is_deleted=0,
    )
    await _evict_stale_memories(user_id, db)
    db.add(memory)
    await db.flush()
    if _commit:
        await db.commit()

    # Rebuild index
    await rebuild_memory_index(user_id, db)
    logger.info(
        "memory.written user_id=%s layer=%s type=%s name=%s confidence=%.2f source=%s",
        user_id, layer, memory_type, name, confidence, source,
    )
    return memory


# ── Retrieval & injection ──────────────────────────────────────────────────────

async def get_relevant_memories(
    user_id: int,
    db: AsyncSession,
    limit: int = 5,
    match_id: int | None = None,
) -> list[UserMemory]:
    """
    Return the most recent, non-expired, non-deleted memories for a user.

    For companion chat (match_id=None) we return user-scoped memories.
    For match coaching we also include relationship-scoped memories for
    that specific match pair.

    We use recency + confidence as a proxy for relevance rather than a
    second LLM call (no pgvector embeddings for memories yet).  This is
    efficient and accurate enough given our memory volume.
    """
    base_filter = and_(
        UserMemory.user_id == user_id,
        UserMemory.is_deleted == 0,
        (UserMemory.expires_at.is_(None))
        | (UserMemory.expires_at > datetime.now(UTC)),
    )

    if match_id is not None:
        # Include both user-scoped and relationship-scoped for this match
        scope_filter = and_(
            base_filter,
            (UserMemory.match_id == match_id) | (UserMemory.match_id.is_(None)),
        )
    else:
        scope_filter = and_(base_filter, UserMemory.match_id.is_(None))

    rows = await db.scalars(
        select(UserMemory)
        .where(scope_filter)
        .order_by(
            UserMemory.confidence.desc(),
            UserMemory.updated_at.desc(),
        )
        .limit(limit)
    )
    return list(rows)


def build_memory_context(memories: list[UserMemory]) -> str:
    """
    Build a system-reminder block to inject into LLM context.
    Returns empty string if no memories.

    Format:
        <system-reminder>
        以下是关于当前用户的已知记忆，可据此提供更个性化的回复：
        ---
        [preference: 沟通风格偏好] [最后更新: 3天前]
        讨厌查户口式提问，喜欢故事分享式聊天。
        ---
        ...
        </system-reminder>
    """
    if not memories:
        return ""

    parts: list[str] = [
        "<system-reminder>",
        "以下是关于当前用户的已知记忆，可据此提供更个性化的回复：",
    ]
    for mem in memories:
        freshness = get_freshness_prefix(mem)
        header = f"[{mem.memory_type}: {mem.name}]"
        if freshness:
            header += f" {freshness}"
        parts.append("---")
        parts.append(header)
        parts.append(mem.content)
    parts.append("---")
    parts.append("</system-reminder>")
    return "\n".join(parts)


def build_trait_freshness_block(traits: list[UserTraitItem]) -> str:
    """
    Scan extracted traits and return a system-reminder block warning the LLM
    about stale traits.  Returns empty string if all traits are fresh (< 7 days).

    This is injected into the companion system prompt alongside memory context.
    Scoring is NOT affected — freshness is purely an LLM-injection concern.

    Freshness rules (mirrors memory freshness thresholds):
      < 7 days   → fresh, no warning
      7–29 days  → soft warning: "N周前更新，内容可能已变化"
      ≥ 30 days  → strong warning: "N月前更新，可能已过时"
      None       → treated as unknown age; soft warning added
    """
    now = datetime.now(UTC)
    warn_lines: list[str] = []

    for t in traits:
        if t.last_validated_at is None:
            # Unknown age — soft warning
            label = t.trait_text or (f"{t.trait_value:.2f}" if t.trait_value is not None else "?")
            warn_lines.append(f"- [{t.trait_key}={label}] [⚠️ 从未更新，可能已过时]")
            continue

        age_days = (now - t.last_validated_at).days
        if age_days < _FRESHNESS_WARN_DAYS:
            continue  # fresh, skip

        label = t.trait_text or (f"{t.trait_value:.2f}" if t.trait_value is not None else "?")
        if age_days < _FRESHNESS_STALE_DAYS:
            weeks = age_days // 7
            prefix = f"⚠️ {weeks}周前更新，可能已变化"
        else:
            months = age_days // 30
            prefix = f"⚠️ {months}个月前更新，可能已过时"
        warn_lines.append(f"- [{t.trait_key}={label}] [{prefix}]")

    if not warn_lines:
        return ""

    lines = [
        "<system-reminder>",
        "以下用户特质数据可能已过时，请结合对话中的最新信息判断：",
    ] + warn_lines + ["</system-reminder>"]
    return "\n".join(lines)


# ── Async extraction from companion chat ──────────────────────────────────────

def _extract_state_key(user_id: int) -> str:
    return f"{_EXTRACT_STATE_PREFIX}:{user_id}"


def _extract_state_key_for_session(session_id: str) -> str:
    return f"{_EXTRACT_STATE_PREFIX}:listening:{session_id}"


async def _should_run_extraction(
    user_id: int,
    new_message_count: int,
    char_count: int | None = None,
    session_id: str | None = None,
) -> bool:
    """
    Throttle gate: returns True only if enough new content exists AND
    enough time has passed since the last extraction run.

    For listening_record mode (char_count + session_id provided):
    uses character-count threshold per session.
    For other modes: uses message-count threshold per user.
    """
    if char_count is not None and session_id is not None:
        state = await cache_get_json(_extract_state_key_for_session(session_id))
        if not isinstance(state, dict):
            return char_count >= _LISTENING_MIN_CHARS
        chars_since = char_count - state.get("last_char_count", 0)
        last_run_at = state.get("last_run_at", 0.0)
        time_since = time() - last_run_at
        return (
            chars_since >= _LISTENING_MIN_CHARS
            and time_since >= _EXTRACT_MIN_INTERVAL_SECONDS
        )

    state = await cache_get_json(_extract_state_key(user_id))
    if not isinstance(state, dict):
        return new_message_count >= _EXTRACT_MIN_NEW_MESSAGES

    msgs_since = new_message_count - state.get("last_msg_count", 0)
    last_run_at = state.get("last_run_at", 0.0)
    time_since = time() - last_run_at

    return (
        msgs_since >= _EXTRACT_MIN_NEW_MESSAGES
        and time_since >= _EXTRACT_MIN_INTERVAL_SECONDS
    )


async def _mark_extraction_ran(
    user_id: int,
    current_msg_count: int,
    char_count: int | None = None,
    session_id: str | None = None,
) -> None:
    if char_count is not None and session_id is not None:
        state = {"last_char_count": char_count, "last_run_at": time()}
        await cache_set_json(
            _extract_state_key_for_session(session_id), state, _EXTRACT_STATE_TTL_SECONDS
        )
    else:
        state = {"last_msg_count": current_msg_count, "last_run_at": time()}
        await cache_set_json(_extract_state_key(user_id), state, _EXTRACT_STATE_TTL_SECONDS)


_EXTRACTION_SCHEMA: dict[str, Any] = {
    "type": "object",
    "properties": {
        "memories": {
            "type": "array",
            "maxItems": _EXTRACT_MAX_MEMORIES_PER_RUN,
            "items": {
                "type": "object",
                "properties": {
                    "name":        {"type": "string", "maxLength": 60},
                    "description": {"type": "string", "maxLength": 200},
                    "content":     {"type": "string", "maxLength": 600},
                    "memory_type": {
                        "type": "string",
                        "enum": [
                            MEMORY_TYPE_PREFERENCE,
                            MEMORY_TYPE_FEEDBACK,
                            MEMORY_TYPE_CONTEXT,
                            MEMORY_TYPE_REFERENCE,
                        ],
                    },
                    "confidence": {"type": "number", "minimum": 0.0, "maximum": 1.0},
                },
                "required": ["name", "description", "content", "memory_type", "confidence"],
            },
        }
    },
    "required": ["memories"],
}

_EXTRACTION_SYSTEM_PROMPT = """你是一个记忆提取专家。分析以下对话，提取值得长期记住的信息。

## 提取原则

1. **只存不可推导信息**:
   - ✅ 用户的沟通偏好、价值观、生活态度
   - ✅ 用户对AI建议的反馈（纠正和确认都要记）
   - ✅ 重要的生活事件或现状（换工作、压力大等）
   - ❌ 可从profile直接读取的信息（年龄、城市、职业）
   - ❌ 可从聊天记录直接查到的具体事实

2. **description必须包含搜索关键词**:
   - ✅ "讨厌查户口式提问，偏好故事分享式聊天"
   - ❌ "关于用户沟通风格的观察"（太泛，无法检索）

3. **memory_type分类**:
   - preference: 偏好/习惯/价值观
   - feedback: 对AI行为的纠正或确认
   - context: 生活事件/当前状态/重要决定（有保质期）
   - reference: 外部引用/地点/社交媒体

4. **confidence评分**:
   - 1.0: 用户明确说过
   - 0.8: 用户行为强烈暗示
   - 0.5: 初步观察，需要更多数据确认
   - 低于0.5: 不要提取

5. **不要重复**已有记忆索引中已经有的内容。

## 输出格式
返回JSON，memories数组，每条包含: name, description, content, memory_type, confidence
"""

# ── Relationship memory extraction schema / prompt ────────────────────────────

_REL_EXTRACTION_SCHEMA: dict[str, Any] = {
    "type": "object",
    "properties": {
        "shared_topics": {
            "type": "array",
            "maxItems": 5,
            "description": "Topics both parties discussed with genuine engagement",
            "items": {
                "type": "object",
                "properties": {
                    "topic":       {"type": "string", "maxLength": 60},
                    "description": {"type": "string", "maxLength": 200},
                    "confidence":  {"type": "number", "minimum": 0.5, "maximum": 1.0},
                },
                "required": ["topic", "description", "confidence"],
            },
        },
        "conflicts": {
            "type": "array",
            "maxItems": 3,
            "description": "Friction points, disagreements, or tension signals observed",
            "items": {
                "type": "object",
                "properties": {
                    "topic":       {"type": "string", "maxLength": 60},
                    "description": {"type": "string", "maxLength": 200},
                    "severity":    {
                        "type": "string",
                        "enum": ["minor", "moderate", "significant"],
                    },
                    "confidence":  {"type": "number", "minimum": 0.5, "maximum": 1.0},
                },
                "required": ["topic", "description", "severity", "confidence"],
            },
        },
    },
    "required": ["shared_topics", "conflicts"],
}

_REL_EXTRACTION_SYSTEM_PROMPT = """你是一个关系洞察分析师。分析以下对话，识别两个人之间的：

1. **共同话题**（shared_topics）：双方都有真实投入的话题、共同兴趣或价值观共鸣
   - ✅ 双方都主动提起、积极回应的内容
   - ❌ 只有一方提到或是礼貌性敷衍
   - confidence ≥ 0.8：双方明确表达共鸣
   - confidence 0.5-0.7：一方投入，另一方有正向回应

2. **分歧信号**（conflicts）：摩擦点、价值观差异或沟通张力
   - minor：轻微意见不同，仍能继续对话
   - moderate：明显分歧，双方有不适
   - significant：核心价值观冲突或强烈情绪反应
   - confidence < 0.5 的分歧不要报告

3. **不要提取**没有足够证据支撑的内容，宁缺勿滥。

返回JSON：{ shared_topics: [...], conflicts: [...] }
"""


async def _extract_relationship_memories(
    user_id: int,
    match_id: int,
    db: AsyncSession,
    convo_text: str,
) -> list[UserMemory]:
    """
    Extract relationship-scoped memories from a conversation between two people.
    Identifies shared topics and conflict signals; writes them as
    MEMORY_LAYER_RELATIONSHIP records tied to the given match_id.

    Called only when match_id is available (i.e. user is chatting in match context).
    This is a best-effort extraction — failures are logged and swallowed.
    """
    try:
        result = await llm_service.structured_output(
            prompt=f"## 对话内容\n{convo_text}",
            schema=_REL_EXTRACTION_SCHEMA,
            max_tokens=800,
            system_override=_REL_EXTRACTION_SYSTEM_PROMPT,
        )
    except Exception as exc:
        logger.warning(
            "memory.rel_extraction_llm_failed user_id=%s match_id=%s error=%s",
            user_id, match_id, exc,
        )
        return []

    written: list[UserMemory] = []

    for item in result.get("shared_topics", []):
        try:
            mem = await write_memory(
                db=db,
                user_id=user_id,
                match_id=match_id,
                layer=MEMORY_LAYER_RELATIONSHIP,
                memory_type=MEMORY_TYPE_CONTEXT,
                name=f"共同话题：{item['topic']}",
                description=item["description"],
                content=(
                    f"共同话题：{item['topic']}\n"
                    f"详情：{item['description']}\n"
                    f"记录时间：{datetime.now(UTC).strftime('%Y-%m-%d')}"
                ),
                source="chat_extraction",
                confidence=float(item["confidence"]),
            )
            if mem is not None:
                written.append(mem)
        except Exception as exc:
            logger.warning(
                "memory.rel_shared_topic_write_failed user_id=%s match_id=%s topic=%s error=%s",
                user_id, match_id, item.get("topic", "?"), exc,
            )

    for item in result.get("conflicts", []):
        try:
            mem = await write_memory(
                db=db,
                user_id=user_id,
                match_id=match_id,
                layer=MEMORY_LAYER_RELATIONSHIP,
                memory_type=MEMORY_TYPE_FEEDBACK,
                name=f"分歧信号：{item['topic']}",
                description=item["description"],
                content=(
                    f"分歧话题：{item['topic']}\n"
                    f"严重程度：{item['severity']}\n"
                    f"详情：{item['description']}\n"
                    f"记录时间：{datetime.now(UTC).strftime('%Y-%m-%d')}"
                ),
                source="chat_extraction",
                confidence=float(item["confidence"]),
            )
            if mem is not None:
                written.append(mem)
        except Exception as exc:
            logger.warning(
                "memory.rel_conflict_write_failed user_id=%s match_id=%s topic=%s error=%s",
                user_id, match_id, item.get("topic", "?"), exc,
            )

    return written


async def extract_memories_from_chat(
    user_id: int,
    db: AsyncSession,
    chat_history: list[dict[str, str]],
    current_msg_count: int,
    existing_index: str = "",
    match_id: int | None = None,
    current_char_count: int | None = None,
    session_id: str | None = None,
) -> list[UserMemory]:
    """
    Async extraction pipeline.  Designed to be called as a background task
    after a companion chat turn completes — never on the hot streaming path.

    Steps:
    1. Throttle check (returns [] fast if not time yet)
    2. LLM structured extraction for user-scoped memories
    3. If match_id provided: LLM extraction for relationship memories
       (shared topics + conflict signals)
    4. Validate + write each memory
    5. Update throttle state
    """
    if not await _should_run_extraction(
        user_id, current_msg_count,
        char_count=current_char_count,
        session_id=session_id,
    ):
        return []

    # Build a compact view of the recent conversation (last 20 messages)
    recent = chat_history[-20:] if len(chat_history) > 20 else chat_history
    convo_text = "\n".join(
        f"{'用户' if m['role'] == 'user' else 'AI'}：{m['content']}"
        for m in recent
    )

    prompt = (
        f"## 已有记忆索引（避免重复）\n{existing_index or '（暂无）'}\n\n"
        f"## 待分析对话\n{convo_text}"
    )

    written: list[UserMemory] = []

    # ── Pass 1: user-scoped memories ──────────────────────────────────────
    try:
        result = await llm_service.structured_output(
            prompt=prompt,
            schema=_EXTRACTION_SCHEMA,
            max_tokens=1200,
            system_override=_EXTRACTION_SYSTEM_PROMPT,
        )
    except Exception as exc:
        logger.warning("memory.extraction_llm_failed user_id=%s error=%s", user_id, exc)
        result = {}

    for item in result.get("memories", []):
        try:
            mem = await write_memory(
                db=db,
                user_id=user_id,
                layer=MEMORY_LAYER_USER,
                memory_type=item["memory_type"],
                name=item["name"],
                description=item["description"],
                content=item["content"],
                source="chat_extraction",
                confidence=float(item["confidence"]),
            )
            if mem is not None:
                written.append(mem)
        except Exception as exc:
            logger.warning(
                "memory.write_failed user_id=%s name=%s error=%s",
                user_id, item.get("name", "?"), exc,
            )

    # ── Pass 2: relationship memories (only when match context is provided) ──
    if match_id is not None:
        rel_written = await _extract_relationship_memories(
            user_id=user_id,
            match_id=match_id,
            db=db,
            convo_text=convo_text,
        )
        written.extend(rel_written)

    await _mark_extraction_ran(
        user_id, current_msg_count,
        char_count=current_char_count,
        session_id=session_id,
    )
    if written:
        logger.info(
            "memory.extracted user_id=%s match_id=%s count=%s",
            user_id, match_id, len(written),
        )
    return written


# ── Feedback memory (match outcomes) ─────────────────────────────────────────

async def write_match_feedback_memory(
    db: AsyncSession,
    user_id: int,
    match_id: int,
    feedback_text: str,
    feedback_tags: list[str] | None,
) -> UserMemory | None:
    """
    Convert a match feedback submission into a relationship-scoped memory.
    This closes the feedback loop: future matching and coaching can use it.

    Called from save_feedback() which already committed the matches row.
    We pass _commit=False so that we flush into the same transaction that
    save_feedback committed — the db.commit() in save_feedback is sufficient,
    and we do not double-commit the session.
    """
    tags_str = "、".join(feedback_tags) if feedback_tags else ""
    description = f"对合拍对象的反馈：{tags_str}；{feedback_text[:100]}" if feedback_text else f"对合拍对象的反馈标签：{tags_str}"
    content = (
        f"反馈标签：{tags_str}\n"
        f"详细反馈：{feedback_text or '（无）'}\n"
        f"记录时间：{datetime.now(UTC).strftime('%Y-%m-%d')}"
    )
    return await write_memory(
        db=db,
        user_id=user_id,
        match_id=match_id,
        layer=MEMORY_LAYER_RELATIONSHIP,
        memory_type=MEMORY_TYPE_FEEDBACK,
        name="对合拍对象的反馈",
        description=description,
        content=content,
        source="match_feedback",
        confidence=0.9,  # explicit user submission → high confidence
        _commit=False,   # caller (save_feedback) owns the commit
    )


# ── Public service class ──────────────────────────────────────────────────────

class MemoryService:
    """Thin facade over the module-level functions for DI / testability."""

    async def get_index(self, user_id: int, db: AsyncSession) -> str:
        return await get_memory_index(user_id, db)

    async def get_relevant(
        self,
        user_id: int,
        db: AsyncSession,
        limit: int = 5,
        match_id: int | None = None,
    ) -> list[UserMemory]:
        return await get_relevant_memories(user_id, db, limit=limit, match_id=match_id)

    def build_context_block(self, memories: list[UserMemory]) -> str:
        return build_memory_context(memories)

    async def extract_from_chat(
        self,
        user_id: int,
        db: AsyncSession,
        chat_history: list[dict[str, str]],
        current_msg_count: int,
        existing_index: str = "",
        match_id: int | None = None,
    ) -> list[UserMemory]:
        return await extract_memories_from_chat(
            user_id, db, chat_history, current_msg_count, existing_index,
            match_id=match_id,
        )

    async def write_feedback(
        self,
        db: AsyncSession,
        user_id: int,
        match_id: int,
        feedback_text: str,
        feedback_tags: list[str] | None,
    ) -> UserMemory | None:
        return await write_match_feedback_memory(
            db, user_id, match_id, feedback_text, feedback_tags
        )

    async def list_memories(
        self,
        user_id: int,
        db: AsyncSession,
        layer: str | None = None,
        memory_type: str | None = None,
    ) -> list[UserMemory]:
        """List all active memories for a user, optionally filtered."""
        filters = [
            UserMemory.user_id == user_id,
            UserMemory.is_deleted == 0,
            (UserMemory.expires_at.is_(None))
            | (UserMemory.expires_at > datetime.now(UTC)),
        ]
        if layer:
            filters.append(UserMemory.layer == layer)
        if memory_type:
            filters.append(UserMemory.memory_type == memory_type)

        rows = await db.scalars(
            select(UserMemory)
            .where(and_(*filters))
            .order_by(UserMemory.updated_at.desc())
        )
        return list(rows)


memory_service = MemoryService()
