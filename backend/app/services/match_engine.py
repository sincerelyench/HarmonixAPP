from datetime import UTC, datetime

from sqlalchemy import and_, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.redis import cache_delete, cache_get_json, cache_set_json
from app.config import get_settings
from app.models.match import Match
from app.models.user import User, UserEmbedding, UserTrait
from app.schemas.match import MatchItem, ReceivedInterestItem
from app.schemas.user import UserTraitItem
from app.services.event_service import event_service
from app.utils.logging import get_logger
from app.utils.scoring import compute_score

logger = get_logger(__name__)
settings = get_settings()

# Statuses that are considered "settled" — score/reason must not be overwritten.
_FROZEN_STATUSES = {"heartbeat", "closed"}


class MatchEngineService:
    async def get_matches(self, db: AsyncSession, user_id: int) -> list[MatchItem]:
        cache_key = f"matches:{user_id}"
        cached = await cache_get_json(cache_key)
        if isinstance(cached, list):
            return [MatchItem.model_validate(item) for item in cached]

        user = await db.scalar(select(User).where(User.id == user_id))
        if user is None:
            raise ValueError("User not found")

        my_traits = await self._load_traits(db=db, user_id=user_id)
        candidate_ids = await self._recall_candidates(db=db, user_id=user_id, limit=50)

        # M12: batch-load all candidate traits in one query instead of N+1.
        all_trait_rows = await self._load_traits_batch(db=db, user_ids=candidate_ids)

        ranked: list[tuple[int, float, dict[str, float]]] = []
        for candidate_id in candidate_ids:
            candidate_traits = all_trait_rows.get(candidate_id, [])
            score, breakdown = compute_score(my_traits, candidate_traits)
            ranked.append((candidate_id, score, breakdown))

        ranked.sort(key=lambda x: x[1], reverse=True)
        top = ranked[:10]

        # R-M2: Batch-load all existing matches for this user before the upsert loop
        # to avoid N+1 SELECT queries (one per candidate).
        top_ids = [cid for cid, _, _ in top]
        existing_matches: dict[tuple[int, int], Match] = {}
        if top_ids:
            rows = await db.scalars(
                select(Match).where(
                    # R-M2: Load ALL statuses (including frozen heartbeat/closed) so that
                    # _upsert_match can find them in the pre-loaded map and short-circuit
                    # without an extra per-row DB fallback query.
                    (Match.user_low == user_id) & (Match.user_high.in_(top_ids))
                    | (Match.user_high == user_id) & (Match.user_low.in_(top_ids))
                )
            )
            for row in rows:
                key = (row.user_low, row.user_high)
                existing_matches[key] = row

        results: list[MatchItem] = []
        for candidate_id, score, breakdown in top:
            candidate_traits = all_trait_rows.get(candidate_id, [])
            match = await self._upsert_match(
                db=db,
                user_a=user_id,
                user_b=candidate_id,
                score=score,
                breakdown=breakdown,
                a_traits=my_traits,
                b_traits=candidate_traits,
                existing_matches=existing_matches,
            )
            results.append(
                MatchItem(
                    id=match.id,
                    candidate_user_id=candidate_id,
                    score=score,
                    status=match.status,
                    score_breakdown=breakdown,
                    ai_reason_text=match.ai_reason_text,
                    interest_priority=match.interest_priority,
                    wait_deadline=match.wait_deadline,
                )
            )

        await db.commit()
        await cache_set_json(
            cache_key,
            [item.model_dump() for item in results],
            ttl_seconds=15 * 60,
        )
        return results

    async def confirm_interest(
        self, db: AsyncSession, match_id: int, user_id: int
    ) -> str:
        """Record one side's interest. Transition to 'mutual' only when both sides confirm.

        R-C2: Confirmation state is tracked in dedicated boolean columns
        (confirmed_by_low / confirmed_by_high) instead of inside score_breakdown,
        which is typed dict[str, float] and would break sorting and Pydantic validation.
        """
        match = await db.scalar(select(Match).where(Match.id == match_id))
        if match is None:
            raise ValueError("Match not found")
        if user_id not in {match.user_low, match.user_high}:
            raise ValueError("User is not part of this match")

        if match.status in _FROZEN_STATUSES:
            return match.status

        # Set the appropriate confirmation flag.
        if user_id == match.user_low:
            match.confirmed_by_low = True
        else:
            match.confirmed_by_high = True

        both = match.confirmed_by_low and match.confirmed_by_high
        new_status = "mutual" if both else match.status
        match.status = new_status
        match.updated_at = datetime.now(UTC)
        await event_service.log(
            db,
            "match.interest_confirmed",
            user_id=user_id,
            meta={"match_id": match_id, "new_status": new_status},
        )
        await db.commit()
        await cache_delete(f"matches:{match.user_low}", f"matches:{match.user_high}")
        return match.status

    async def _recall_candidates(
        self, db: AsyncSession, user_id: int, limit: int
    ) -> list[int]:
        # Load the requesting user's embedding vector.
        emb_row = await db.scalar(
            select(UserEmbedding).where(UserEmbedding.user_id == user_id)
        )
        if emb_row is None:
            # No embedding yet — fall back to plain query (no ANN ordering).
            return await self._recall_candidates_plain(db=db, user_id=user_id, limit=limit)

        emb = emb_row.embedding
        if len(emb) != settings.embedding_vector_dim:
            logger.warning(
                "match_engine.embedding_dim_mismatch_fallback user_id=%s got=%s expected=%s",
                user_id,
                len(emb),
                settings.embedding_vector_dim,
            )
            return await self._recall_candidates_plain(db=db, user_id=user_id, limit=limit)

        # pgvector cosine ANN: order by cosine distance ascending (closer = more similar).
        try:
            rows = await db.scalars(
                select(UserEmbedding.user_id)
                .join(User, User.id == UserEmbedding.user_id)
                .where(UserEmbedding.user_id != user_id)
                .where(
                    User.onboarding_stage.in_(
                        ["traits_extracted", "active", "confirmed"]
                    )
                )
                .order_by(UserEmbedding.embedding.cosine_distance(emb))
                .limit(limit)
            )
            return list(rows)
        except SQLAlchemyError as exc:
            logger.warning(
                "match_engine.ann_recall_failed_fallback user_id=%s error=%s",
                user_id,
                exc,
            )
            return await self._recall_candidates_plain(db=db, user_id=user_id, limit=limit)

    async def _recall_candidates_plain(
        self, db: AsyncSession, user_id: int, limit: int
    ) -> list[int]:
        rows = await db.scalars(
            select(User.id)
            .where(User.id != user_id)
            .where(User.onboarding_stage.in_(["traits_extracted", "active", "confirmed"]))
            .limit(limit)
        )
        return list(rows)

    async def _load_traits(self, db: AsyncSession, user_id: int) -> list[UserTraitItem]:
        rows = await db.scalars(select(UserTrait).where(UserTrait.user_id == user_id))
        return [
            UserTraitItem(
                trait_key=row.trait_key,
                trait_value=row.trait_value,
                trait_text=row.trait_text,
                confidence=row.confidence,
            )
            for row in rows
        ]

    async def _load_traits_batch(
        self, db: AsyncSession, user_ids: list[int]
    ) -> dict[int, list[UserTraitItem]]:
        """Batch-load traits for multiple users in a single SQL query (avoids N+1)."""
        if not user_ids:
            return {}
        rows = await db.scalars(
            select(UserTrait).where(UserTrait.user_id.in_(user_ids))
        )
        result: dict[int, list[UserTraitItem]] = {uid: [] for uid in user_ids}
        for row in rows:
            result[row.user_id].append(
                UserTraitItem(
                    trait_key=row.trait_key,
                    trait_value=row.trait_value,
                    trait_text=row.trait_text,
                    confidence=row.confidence,
                )
            )
        return result

    async def _upsert_match(
        self,
        db: AsyncSession,
        user_a: int,
        user_b: int,
        score: float,
        breakdown: dict[str, float],
        a_traits: list[UserTraitItem],
        b_traits: list[UserTraitItem],
        existing_matches: dict[tuple[int, int], Match] | None = None,
    ) -> Match:
        # R-L2: Guard against accidental self-match.
        assert user_a != user_b, f"Self-match attempted for user_id={user_a}"

        user_low, user_high = (user_a, user_b) if user_a < user_b else (user_b, user_a)
        # R-M2: Use pre-loaded map when available; fall back to DB query only when not.
        existing: Match | None = None
        if existing_matches is not None:
            existing = existing_matches.get((user_low, user_high))
        if existing is None:
            existing = await db.scalar(
                select(Match).where(
                    and_(Match.user_low == user_low, Match.user_high == user_high)
                )
            )
        now = datetime.now(UTC)

        if existing is None:
            # C4/M15: reason generation is deferred — it runs async outside the
            # hot path via a background job or on the decision endpoint, not here.
            reason = _build_deterministic_reason(score=score, breakdown=breakdown)
            match = Match(
                user_low=user_low,
                user_high=user_high,
                score=score,
                status="pending",
                score_breakdown=breakdown,
                ai_reason_text=reason,
                confirmed_by_low=False,
                confirmed_by_high=False,
                created_at=now,
                updated_at=now,
            )
            db.add(match)
            await db.flush()
            await event_service.log(
                db,
                "match.created",
                user_id=user_low,
                target_user_id=user_high,
                meta={"score": round(score, 4)},
            )
            return match

        # H10: never overwrite score/reason for frozen (heartbeat/closed) matches.
        if existing.status in _FROZEN_STATUSES:
            return existing

        existing.score = score
        existing.score_breakdown = breakdown
        existing.ai_reason_text = _build_deterministic_reason(
            score=score, breakdown=breakdown
        )
        existing.updated_at = now
        await db.flush()
        return existing


def _build_deterministic_reason(score: float, breakdown: dict[str, float]) -> str:
    """Build a match reason string without calling the LLM (keeps hot path fast)."""
    top = sorted(
        ((k, v) for k, v in breakdown.items() if not k.startswith("_")),
        key=lambda kv: kv[1],
        reverse=True,
    )[:3]
    factors = ", ".join(f"{name} ({val:.2f})" for name, val in top)
    return f"Overall compatibility {score:.2f}; strongest alignment in {factors}."


    async def get_received_interests(
        self, db: AsyncSession, user_id: int
    ) -> list[ReceivedInterestItem]:
        """Return matches where the OTHER side has confirmed interest but the
        current user has not yet confirmed, or both have (mutual/heartbeat).

        This is the 'received interests' feed: the current user can see who
        expressed interest in them, so they can decide whether to reciprocate.
        """
        # Load all matches involving this user where at least the other side confirmed.
        rows = await db.scalars(
            select(Match).where(
                # user is user_low and other side (high) confirmed
                (
                    (Match.user_low == user_id)
                    & (Match.confirmed_by_high == True)  # noqa: E712
                )
                # OR user is user_high and other side (low) confirmed
                | (
                    (Match.user_high == user_id)
                    & (Match.confirmed_by_low == True)  # noqa: E712
                )
            )
        )
        items: list[ReceivedInterestItem] = []
        for row in rows:
            # Determine who the "requester" is (the one who expressed interest)
            if row.user_low == user_id:
                requester_id = row.user_high
            else:
                requester_id = row.user_low
            items.append(
                ReceivedInterestItem(
                    match_id=row.id,
                    requester_user_id=requester_id,
                    score=row.score,
                    ai_reason_text=row.ai_reason_text,
                    status=row.status,
                    wait_deadline=row.wait_deadline,
                )
            )
        return items


match_engine_service = MatchEngineService()
