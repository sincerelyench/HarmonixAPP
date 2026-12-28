from __future__ import annotations

from datetime import UTC, datetime
from time import time
from typing import Any

from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy import and_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.gateway import ai_gateway
from app.config import get_settings
from app.db.redis import cache_delete, cache_get_json, cache_set_json
from app.models.user import (
    TRAIT_REFRESH_STATUS_APPLIED,
    TRAIT_REFRESH_STATUS_CONFIRMED,
    TRAIT_REFRESH_STATUS_PENDING,
    TRAIT_REFRESH_STATUS_REJECTED,
    UserEmbedding,
    UserTrait,
    UserTraitRefreshCandidate,
)
from app.services.llm_service import llm_service
from app.utils.logging import get_logger
from app.utils.profile_embedding import (
    EMBEDDING_SCHEMA_VERSION,
    build_profile_embedding_text,
    profile_embedding_cache_key,
    profile_embedding_content_hash,
)

logger = get_logger(__name__)
settings = get_settings()

_EXTRACT_STATE_PREFIX = "trait_refresh_extract_state"
_EXTRACT_STATE_TTL_SECONDS = 86_400 * 7
_EXTRACT_MIN_NEW_MESSAGES = 6
_EXTRACT_MIN_INTERVAL_SECONDS = 60
_MIN_CONFIDENCE = 0.72

_EXTRACTION_SCHEMA: dict[str, Any] = {
    "type": "object",
    "properties": {
        "candidates": {
            "type": "array",
            "maxItems": 5,
            "items": {
                "type": "object",
                "properties": {
                    "trait_key": {
                        "type": "string",
                        "enum": [
                            "communication_style",
                            "lifestyle",
                            "values",
                            "conflict_style",
                            "attachment_style",
                            "marriage_priority",
                            "extroversion",
                        ],
                    },
                    "proposed_value_text": {"type": "string", "maxLength": 200},
                    "proposed_value_number": {"type": "number", "minimum": 0.0, "maximum": 1.0},
                    "confidence": {"type": "number", "minimum": 0.0, "maximum": 1.0},
                    "evidence_snippet": {"type": "string", "maxLength": 400},
                },
                "required": ["trait_key", "confidence", "evidence_snippet"],
            },
        }
    },
    "required": ["candidates"],
}

_EXTRACTION_PROMPT = """你是用户画像增量更新分析器。基于最近对话，提取“可候选更新”的特质线索。

规则：
1) 仅提取有明确证据的线索，宁缺勿滥。
2) 仅返回候选，不做最终定论。
3) 优先：communication_style / lifestyle / values / conflict_style。
4) 对 attachment_style / marriage_priority / extroversion 必须有更强证据，否则不提。
5) confidence < 0.72 不要输出。
6) evidence_snippet 必须是对话中的具体依据，尽量保留原话语气。
7) values 用 proposed_value_text（短词或逗号分隔短语）。
8) marriage_priority / extroversion 可用 proposed_value_number（0~1）。

只输出 JSON。"""


def _state_key(user_id: int) -> str:
    return f"{_EXTRACT_STATE_PREFIX}:{user_id}"


async def _should_run(user_id: int, current_msg_count: int) -> bool:
    state = await cache_get_json(_state_key(user_id))
    if not isinstance(state, dict):
        return current_msg_count >= _EXTRACT_MIN_NEW_MESSAGES

    msgs_since = current_msg_count - int(state.get("last_msg_count", 0))
    time_since = time() - float(state.get("last_run_at", 0.0))
    return msgs_since >= _EXTRACT_MIN_NEW_MESSAGES and time_since >= _EXTRACT_MIN_INTERVAL_SECONDS


async def _mark_ran(user_id: int, current_msg_count: int) -> None:
    await cache_set_json(
        _state_key(user_id),
        {"last_msg_count": current_msg_count, "last_run_at": time()},
        _EXTRACT_STATE_TTL_SECONDS,
    )


async def _upsert_candidate(
    *,
    db: AsyncSession,
    user_id: int,
    session_id: str,
    source_mode: str,
    trait_key: str,
    proposed_value_text: str | None,
    proposed_value_number: float | None,
    confidence: float,
    evidence_snippet: str,
) -> UserTraitRefreshCandidate:
    now = datetime.now(UTC)
    existing = await db.scalar(
        select(UserTraitRefreshCandidate).where(
            and_(
                UserTraitRefreshCandidate.user_id == user_id,
                UserTraitRefreshCandidate.status == TRAIT_REFRESH_STATUS_PENDING,
                UserTraitRefreshCandidate.trait_key == trait_key,
                UserTraitRefreshCandidate.proposed_value_text == proposed_value_text,
                UserTraitRefreshCandidate.proposed_value_number == proposed_value_number,
            )
        )
    )
    if existing is not None:
        existing.confidence = max(existing.confidence, confidence)
        existing.evidence_snippet = evidence_snippet
        existing.last_seen_at = now
        existing.updated_at = now
        await db.flush()
        return existing

    row = UserTraitRefreshCandidate(
        user_id=user_id,
        session_id=session_id,
        source_mode=source_mode,
        trait_key=trait_key,
        proposed_value_text=proposed_value_text,
        proposed_value_number=proposed_value_number,
        confidence=confidence,
        evidence_snippet=evidence_snippet,
        evidence_turn_ids=None,
        status=TRAIT_REFRESH_STATUS_PENDING,
        first_seen_at=now,
        last_seen_at=now,
        created_at=now,
        updated_at=now,
    )
    db.add(row)
    await db.flush()
    return row


async def extract_trait_candidates_from_chat(
    *,
    user_id: int,
    session_id: str,
    source_mode: str,
    chat_history: list[dict[str, str]],
    current_msg_count: int,
    db: AsyncSession,
) -> list[UserTraitRefreshCandidate]:
    if source_mode == "onboarding":
        return []
    if not await _should_run(user_id, current_msg_count):
        return []

    recent = chat_history[-20:] if len(chat_history) > 20 else chat_history
    convo_text = "\n".join(
        f"{'用户' if m.get('role') == 'user' else 'AI'}：{m.get('content', '')}"
        for m in recent
    )

    try:
        result = await llm_service.structured_output(
            prompt=f"## 最近对话\n{convo_text}",
            schema=_EXTRACTION_SCHEMA,
            max_tokens=1000,
            system_override=_EXTRACTION_PROMPT,
        )
    except Exception as exc:
        logger.warning("trait_refresh.extract_llm_failed user_id=%s mode=%s error=%s", user_id, source_mode, exc)
        return []

    written: list[UserTraitRefreshCandidate] = []
    for item in result.get("candidates", []):
        confidence = float(item.get("confidence") or 0.0)
        if confidence < _MIN_CONFIDENCE:
            continue

        trait_key = str(item.get("trait_key") or "").strip()
        if not trait_key:
            continue

        proposed_text = item.get("proposed_value_text")
        if proposed_text is not None:
            proposed_text = str(proposed_text).strip() or None

        proposed_number = item.get("proposed_value_number")
        if proposed_number is not None:
            try:
                proposed_number = float(proposed_number)
            except Exception:
                proposed_number = None

        if proposed_text is None and proposed_number is None:
            continue

        evidence = str(item.get("evidence_snippet") or "").strip()
        if not evidence:
            continue

        try:
            row = await _upsert_candidate(
                db=db,
                user_id=user_id,
                session_id=session_id,
                source_mode=source_mode,
                trait_key=trait_key,
                proposed_value_text=proposed_text,
                proposed_value_number=proposed_number,
                confidence=confidence,
                evidence_snippet=evidence,
            )
            written.append(row)
        except Exception as exc:
            logger.warning("trait_refresh.upsert_failed user_id=%s trait=%s error=%s", user_id, trait_key, exc)

    await _mark_ran(user_id, current_msg_count)
    if written:
        await db.commit()
        logger.info("trait_refresh.extracted user_id=%s mode=%s count=%s", user_id, source_mode, len(written))
    return written


class TraitRefreshService:
    async def extract_from_chat(
        self,
        *,
        user_id: int,
        session_id: str,
        source_mode: str,
        chat_history: list[dict[str, str]],
        current_msg_count: int,
        db: AsyncSession,
    ) -> list[UserTraitRefreshCandidate]:
        return await extract_trait_candidates_from_chat(
            user_id=user_id,
            session_id=session_id,
            source_mode=source_mode,
            chat_history=chat_history,
            current_msg_count=current_msg_count,
            db=db,
        )

    async def list_candidates(
        self,
        *,
        user_id: int,
        db: AsyncSession,
        status: str | None = None,
        trait_key: str | None = None,
        limit: int = 100,
    ) -> list[UserTraitRefreshCandidate]:
        filters = [UserTraitRefreshCandidate.user_id == user_id]
        if status:
            filters.append(UserTraitRefreshCandidate.status == status)
        if trait_key:
            filters.append(UserTraitRefreshCandidate.trait_key == trait_key)

        rows = await db.scalars(
            select(UserTraitRefreshCandidate)
            .where(and_(*filters))
            .order_by(UserTraitRefreshCandidate.updated_at.desc())
            .limit(limit)
        )
        return list(rows)

    async def summarize_candidates(
        self,
        *,
        user_id: int,
        db: AsyncSession,
        statuses: tuple[str, ...] = (
            TRAIT_REFRESH_STATUS_PENDING,
            TRAIT_REFRESH_STATUS_CONFIRMED,
        ),
        limit: int = 300,
    ) -> list[dict[str, Any]]:
        rows = await db.scalars(
            select(UserTraitRefreshCandidate)
            .where(
                UserTraitRefreshCandidate.user_id == user_id,
                UserTraitRefreshCandidate.status.in_(statuses),
            )
            .order_by(UserTraitRefreshCandidate.updated_at.desc())
            .limit(limit)
        )
        items = list(rows)

        grouped: dict[str, dict[str, Any]] = {}
        for row in items:
            bucket = grouped.get(row.trait_key)
            if bucket is None:
                bucket = {
                    "trait_key": row.trait_key,
                    "pending_count": 0,
                    "confirmed_count": 0,
                    "latest_candidate": row,
                }
                grouped[row.trait_key] = bucket

            if row.status == TRAIT_REFRESH_STATUS_PENDING:
                bucket["pending_count"] += 1
            elif row.status == TRAIT_REFRESH_STATUS_CONFIRMED:
                bucket["confirmed_count"] += 1

            if row.updated_at > bucket["latest_candidate"].updated_at:
                bucket["latest_candidate"] = row

        return sorted(grouped.values(), key=lambda x: x["latest_candidate"].updated_at, reverse=True)

    async def confirm_candidate(self, *, user_id: int, candidate_id: int, db: AsyncSession) -> UserTraitRefreshCandidate | None:
        row = await db.scalar(
            select(UserTraitRefreshCandidate).where(
                UserTraitRefreshCandidate.id == candidate_id,
                UserTraitRefreshCandidate.user_id == user_id,
            )
        )
        if row is None:
            return None
        row.status = TRAIT_REFRESH_STATUS_CONFIRMED
        row.updated_at = datetime.now(UTC)
        await db.commit()
        return row

    async def reject_candidate(self, *, user_id: int, candidate_id: int, db: AsyncSession) -> UserTraitRefreshCandidate | None:
        row = await db.scalar(
            select(UserTraitRefreshCandidate).where(
                UserTraitRefreshCandidate.id == candidate_id,
                UserTraitRefreshCandidate.user_id == user_id,
            )
        )
        if row is None:
            return None
        row.status = TRAIT_REFRESH_STATUS_REJECTED
        row.updated_at = datetime.now(UTC)
        await db.commit()
        return row

    async def apply_candidate(self, *, user_id: int, candidate_id: int, db: AsyncSession) -> UserTraitRefreshCandidate | None:
        row = await db.scalar(
            select(UserTraitRefreshCandidate).where(
                UserTraitRefreshCandidate.id == candidate_id,
                UserTraitRefreshCandidate.user_id == user_id,
            )
        )
        if row is None:
            return None
        if row.status != TRAIT_REFRESH_STATUS_CONFIRMED:
            raise ValueError("CANDIDATE_NOT_CONFIRMED")

        now = datetime.now(UTC)
        trait = await db.scalar(
            select(UserTrait).where(
                UserTrait.user_id == user_id,
                UserTrait.trait_key == row.trait_key,
            )
        )
        if trait is None:
            trait = UserTrait(
                user_id=user_id,
                trait_key=row.trait_key,
                trait_value=row.proposed_value_number,
                trait_text=row.proposed_value_text,
                confidence=row.confidence,
                updated_at=now,
                last_validated_at=now,
            )
            db.add(trait)
        else:
            trait.trait_value = row.proposed_value_number
            trait.trait_text = row.proposed_value_text
            trait.confidence = row.confidence
            trait.updated_at = now
            trait.last_validated_at = now

        row.status = TRAIT_REFRESH_STATUS_APPLIED
        row.updated_at = now
        row.last_seen_at = now

        await db.flush()

        trait_rows = await db.scalars(select(UserTrait).where(UserTrait.user_id == user_id))
        traits = list(trait_rows)
        try:
            content = build_profile_embedding_text(traits)
            content_hash = profile_embedding_content_hash(content)
            embedding = await ai_gateway.embed_text(
                purpose="embedding.profile",
                text=content,
                cache_key=None,
            )
            await db.execute(
                pg_insert(UserEmbedding)
                .values(
                    user_id=user_id,
                    embedding=embedding,
                    model_name=settings.doubao_embedding_model,
                    embedding_dim=len(embedding),
                    content_hash=content_hash,
                    schema_version=EMBEDDING_SCHEMA_VERSION,
                    updated_at=now,
                )
                .on_conflict_do_update(
                    index_elements=["user_id"],
                    set_={
                        "embedding": embedding,
                        "model_name": settings.doubao_embedding_model,
                        "embedding_dim": len(embedding),
                        "content_hash": content_hash,
                        "schema_version": EMBEDDING_SCHEMA_VERSION,
                        "updated_at": now,
                    },
                )
            )
        except Exception as exc:
            logger.warning("trait_refresh.embedding_rebuild_failed user_id=%s error=%s", user_id, exc)

        await db.commit()
        await cache_delete(
            f"traits:{user_id}",
            profile_embedding_cache_key(user_id, settings.doubao_embedding_model),
            f"matches:{user_id}",
        )
        logger.info("trait_refresh.applied user_id=%s candidate_id=%s trait=%s", user_id, candidate_id, row.trait_key)
        return row


trait_refresh_service = TraitRefreshService()
