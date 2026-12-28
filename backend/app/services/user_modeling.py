from datetime import datetime, UTC
from time import perf_counter

from sqlalchemy import delete, select, update
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.gateway import ai_gateway
from app.config import get_settings
from app.db.redis import cache_delete
from app.models.event import Event
from app.models.user import User, UserEmbedding, UserTrait
from app.schemas.user import TraitExtractionResult, UserTraitItem
from app.services.event_service import event_service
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

TRAIT_SCHEMA: dict[str, object] = {
    "type": "object",
    "properties": {
        "extroversion": {"type": "number", "minimum": 0, "maximum": 1},
        "attachment_style": {
            "type": "string",
            "enum": ["secure", "anxious", "avoidant", "disorganized"],
        },
        "communication_style": {
            "type": "string",
            "enum": ["direct", "indirect", "expressive", "reserved"],
        },
        "love_language": {
            "type": "string",
            "enum": ["words", "acts", "gifts", "time", "touch"],
        },
        "conflict_style": {
            "type": "string",
            "enum": ["collaborative", "avoidant", "competitive", "accommodating"],
        },
        "financial_attitude": {
            "type": "string",
            "enum": ["saver", "spender", "balanced", "risk_taker"],
        },
        "family_vision": {"type": "string"},
        "lifestyle": {
            "type": "string",
            "enum": ["adventurous", "homebody", "balanced", "social"],
        },
        "marriage_priority": {"type": "number", "minimum": 0, "maximum": 1},
        "values": {
            "type": "array",
            "items": {"type": "string"},
            "minItems": 1,
            "maxItems": 5,
        },
    },
    "required": [
        "extroversion",
        "attachment_style",
        "communication_style",
        "love_language",
        "conflict_style",
        "financial_attitude",
        "family_vision",
        "lifestyle",
        "marriage_priority",
        "values",
    ],
}


class UserModelingService:
    async def run_onboarding(
        self, db: AsyncSession, user_id: int, chat_history: str
    ) -> list[UserTraitItem]:
        started_at = perf_counter()
        try:
            traits_struct = await llm_service.structured_output(
                prompt=self._build_onboarding_prompt(chat_history),
                schema=TRAIT_SCHEMA,
                max_tokens=1000,
            )
            traits = TraitExtractionResult.model_validate(traits_struct)
        except Exception as exc:
            logger.error(
                "user_modeling.onboarding_llm_failed user_id=%s error=%s",
                user_id,
                exc,
            )
            raise ValueError("AI trait extraction failed. Please retry shortly.") from exc

        elapsed_ms = int((perf_counter() - started_at) * 1000)
        logger.info(
            "user_modeling.onboarding_llm_success user_id=%s latency_ms=%s",
            user_id,
            elapsed_ms,
        )

        await self._ensure_user_exists(db=db, user_id=user_id)
        # Invalidate stale caches BEFORE reading from cache in _upsert_embedding,
        # otherwise re-onboarding would reuse the old cached embedding.
        await cache_delete(
            f"traits:{user_id}",
            profile_embedding_cache_key(user_id, settings.doubao_embedding_model),
            f"matches:{user_id}",
        )
        trait_items = self._to_trait_items(traits)
        await self._replace_traits(db=db, user_id=user_id, traits=trait_items)
        try:
            await self._upsert_embedding(db=db, user_id=user_id, traits=trait_items)
        except Exception as exc:
            logger.warning(
                "user_modeling.embedding_upsert_failed user_id=%s error=%s",
                user_id,
                exc,
            )

        await db.execute(
            update(User)
            .where(User.id == user_id)
            .values(onboarding_stage="active", updated_at=datetime.now(UTC))
        )
        await event_service.log(
            db,
            "user.traits_extracted",
            user_id=user_id,
            meta={"trait_count": len(trait_items)},
        )
        await db.commit()
        return trait_items

    async def get_user_profile(
        self, db: AsyncSession, user_id: int
    ) -> tuple[User, list[UserTraitItem]]:
        user = await db.scalar(select(User).where(User.id == user_id))
        if user is None:
            raise ValueError("User not found")

        rows = await db.scalars(select(UserTrait).where(UserTrait.user_id == user_id))
        traits = [
            UserTraitItem(
                trait_key=row.trait_key,
                trait_value=row.trait_value,
                trait_text=row.trait_text,
                confidence=row.confidence,
                last_validated_at=row.last_validated_at,
            )
            for row in rows
        ]
        return user, traits

    async def patch_user_profile(
        self, db: AsyncSession, user_id: int, payload: dict[str, object]
    ) -> User:
        user = await db.scalar(select(User).where(User.id == user_id))
        if user is None:
            raise ValueError("User not found")

        allowed = {
            k: v
            for k, v in payload.items()
            if k in {"nickname", "gender", "age", "location", "occupation", "avatar_url", "onboarding_stage"}
        }
        if not allowed:
            return user

        if "onboarding_stage" in allowed:
            requested = allowed["onboarding_stage"]
            current = user.onboarding_stage or "init"
            # Only allow init → intro_seen from clients; other transitions stay server-side.
            if requested == "intro_seen" and current in ("init", "", "intro_seen"):
                if current == "intro_seen":
                    allowed.pop("onboarding_stage")
            else:
                raise ValueError(
                    f"Cannot set onboarding_stage to '{requested}' from '{current}'"
                )

        if not allowed:
            return user

        allowed["updated_at"] = datetime.now(UTC)
        await db.execute(update(User).where(User.id == user_id).values(**allowed))
        await db.commit()
        refreshed = await db.scalar(select(User).where(User.id == user_id))
        if refreshed is None:
            raise ValueError("User not found after update")
        return refreshed

    async def delete_user(self, db: AsyncSession, user_id: int) -> None:
        """Permanently delete a user and all associated data (account 注销).

        Most user-referencing tables use ON DELETE CASCADE, so deleting the user
        row removes traits, embeddings, relationship profile, match preferences,
        settings, memories, matches, heartbeat messages, documents, etc.

        The `events` table references users(id) WITHOUT cascade, so its rows must
        be removed explicitly first to avoid a foreign-key violation.
        """
        user = await db.scalar(select(User).where(User.id == user_id))
        if user is None:
            raise ValueError("User not found")

        await db.execute(delete(Event).where(Event.user_id == user_id))
        await db.execute(delete(User).where(User.id == user_id))
        await db.commit()

    async def _ensure_user_exists(self, db: AsyncSession, user_id: int) -> None:
        # Use INSERT ... ON CONFLICT DO NOTHING to handle concurrent calls safely.
        await db.execute(
            pg_insert(User)
            .values(id=user_id, onboarding_stage="init")
            .on_conflict_do_nothing(index_elements=["id"])
        )
        await db.flush()

    @staticmethod
    def _build_onboarding_prompt(chat_history: str) -> str:
        return (
            "You are a professional relationship psychologist. Analyze the onboarding dialogue "
            "and infer the user's relationship personality profile using only explicit signals "
            "from their answers. The dialogue may invite stories about life experience, what they "
            "need, and how they talk, and may also ask direct questions that fill the profile. "
            "Infer traits from both stories and direct answers.\n"
            "Rules:\n"
            "1) Do not guess from stereotypes; infer conservatively from stories, direct answers, and concrete episodes.\n"
            "2) Prefer mid-range values when evidence is weak or mixed.\n"
            "3) Keep family_vision factual and concise (1-2 Chinese sentences). It is an explanation, not a score.\n"
            "4) values must be 1-5 short Chinese nouns/phrases.\n"
            "5) Output must strictly match the schema field names and enums.\n"
            "6) Extract traits and short explanations only. Do not output match scores, rankings, "
            "compatibility percentages, or any match state (pending, mutual, heartbeat, closed). "
            "Scoring and state transitions are deterministic and happen outside this call.\n\n"
            f"Onboarding chat:\n{chat_history}"
        )

    @staticmethod
    def _to_trait_items(traits: TraitExtractionResult) -> list[UserTraitItem]:
        return [
            UserTraitItem(
                trait_key="extroversion",
                trait_value=traits.extroversion,
                confidence=0.85,
            ),
            UserTraitItem(
                trait_key="attachment_style",
                trait_text=traits.attachment_style,
                confidence=0.82,
            ),
            UserTraitItem(
                trait_key="communication_style",
                trait_text=traits.communication_style,
                confidence=0.82,
            ),
            UserTraitItem(
                trait_key="love_language",
                trait_text=traits.love_language,
                confidence=0.8,
            ),
            UserTraitItem(
                trait_key="conflict_style",
                trait_text=traits.conflict_style,
                confidence=0.8,
            ),
            UserTraitItem(
                trait_key="financial_attitude",
                trait_text=traits.financial_attitude,
                confidence=0.79,
            ),
            UserTraitItem(
                trait_key="family_vision",
                trait_text=traits.family_vision,
                confidence=0.77,
            ),
            UserTraitItem(
                trait_key="lifestyle", trait_text=traits.lifestyle, confidence=0.79
            ),
            UserTraitItem(
                trait_key="marriage_priority",
                trait_value=traits.marriage_priority,
                confidence=0.84,
            ),
            UserTraitItem(
                trait_key="values", trait_text=", ".join(traits.values), confidence=0.75
            ),
        ]

    async def _replace_traits(
        self, db: AsyncSession, user_id: int, traits: list[UserTraitItem]
    ) -> None:
        await db.execute(delete(UserTrait).where(UserTrait.user_id == user_id))
        now = datetime.now(UTC)
        for item in traits:
            db.add(
                UserTrait(
                    user_id=user_id,
                    trait_key=item.trait_key,
                    trait_value=item.trait_value,
                    trait_text=item.trait_text,
                    confidence=item.confidence,
                    updated_at=now,
                    last_validated_at=now,  # freshness: mark as just-validated on extraction
                )
            )
        await db.flush()

    async def _upsert_embedding(
        self, db: AsyncSession, user_id: int, traits: list[UserTraitItem]
    ) -> None:
        content = build_profile_embedding_text(traits)
        content_hash = profile_embedding_content_hash(content)
        vector = await ai_gateway.embed_text(
            purpose="embedding.profile",
            text=content,
            cache_key=profile_embedding_cache_key(user_id, settings.doubao_embedding_model),
        )

        now = datetime.now(UTC)
        # R-C5: Use INSERT ... ON CONFLICT DO UPDATE to avoid a unique-constraint
        # violation when two concurrent requests both reach the INSERT branch.
        await db.execute(
            pg_insert(UserEmbedding)
            .values(
                user_id=user_id,
                embedding=vector,
                model_name=settings.doubao_embedding_model,
                embedding_dim=len(vector),
                content_hash=content_hash,
                schema_version=EMBEDDING_SCHEMA_VERSION,
                updated_at=now,
            )
            .on_conflict_do_update(
                index_elements=["user_id"],
                set_={
                    "embedding": vector,
                    "model_name": settings.doubao_embedding_model,
                    "embedding_dim": len(vector),
                    "content_hash": content_hash,
                    "schema_version": EMBEDDING_SCHEMA_VERSION,
                    "updated_at": now,
                },
            )
        )


user_modeling_service = UserModelingService()
