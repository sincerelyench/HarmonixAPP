from datetime import UTC, datetime, timedelta
from typing import Any, Literal, cast
from time import perf_counter

from sqlalchemy import and_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.redis import cache_delete, cache_get_json, cache_set_json
from app.config import get_settings
from app.models.event import Event
from app.models.match import Match
from app.models.user import MatchPreferences, User, UserEmbedding, UserTrait
from app.schemas.match import (
    CandidateProfile,
    ExpressedInterestItem,
    MatchEmptyGapReason,
    MatchEmptyInsightResponse,
    MatchItem,
    ReceivedInterestItem,
)
from app.schemas.user import UserTraitItem
from app.services.event_service import event_service
from app.services.harmony_rules import present_match_photo
from app.utils.logging import get_logger
from app.utils.profile_embedding import EMBEDDING_SCHEMA_VERSION
from app.utils.scoring import compute_score

logger = get_logger(__name__)
settings = get_settings()

# Statuses that are considered "settled" — score/reason must not be overwritten.
_FROZEN_STATUSES = {"heartbeat", "closed"}

# Marker prefixes used by _build_deterministic_reason; used to detect stale stubs.
# Seed/LLM reasons must NOT start with these (see seed_demo.build_reason).
_DETERMINISTIC_PREFIX = "规则估算："
_DETERMINISTIC_PREFIX_LEGACY = "Overall compatibility"

_REASON_TTL_SECONDS = 3600  # 1 hour

_SCORE_DIM_LABELS_ZH: dict[str, str] = {
    "attachment": "依恋风格",
    "extroversion": "外向度",
    "communication": "沟通方式",
    "love_language": "爱的语言",
    "conflict": "冲突处理",
    "financial": "金钱观",
    "marriage_priority": "婚恋优先级",
    "lifestyle": "生活方式",
    "values": "价值观",
    "family_vision": "家庭愿景",
}


def _is_deterministic_reason(text: str | None) -> bool:
    if text is None:
        return True
    return text.startswith(_DETERMINISTIC_PREFIX) or text.startswith(
        _DETERMINISTIC_PREFIX_LEGACY
    )


# Deterministic preference recall/ranking knobs. Kept module-level and free of
# any LLM call so the candidate recall + ordering stays fully auditable.
_LOCATION_RANK_BONUS = 0.05
_PRIORITY_TAG_RANK_BONUS = 0.03
_MAX_PRIORITY_TAG_HITS = 3


def _log_recall_meta(
    *,
    user_id: int,
    path: str,
    reason: str,
    started_at: float,
) -> None:
    latency_ms = int((perf_counter() - started_at) * 1000)
    logger.info(
        "match_engine.recall_meta user_id=%s path=%s reason=%s latency_ms=%s",
        user_id,
        path,
        reason,
        latency_ms,
    )
    if reason in {"dim_mismatch", "model_mismatch"}:
        logger.info(
            "match_engine.embedding_rebuild_candidate user_id=%s reason=%s",
            user_id,
            reason,
        )


def _opposite_gender(gender: str | None) -> str | None:
    """Heterosexual default: the gender a viewer should be matched against.

    Returns None when the viewer's gender is unknown or non-binary, in which
    case no gender filtering is applied (recall everyone).
    """
    if gender == "male":
        return "female"
    if gender == "female":
        return "male"
    return None


def _resolve_target_gender(
    viewer_gender: str | None, preferred_gender: str | None
) -> str | None:
    """Resolve which gender to recall candidates for.

    - Explicit `preferred_gender` of 'male'/'female' wins (any orientation).
    - 'any' disables gender filtering entirely.
    - Unset (None) falls back to the heterosexual opposite-gender default.
    """
    if preferred_gender in {"male", "female"}:
        return preferred_gender
    if preferred_gender == "any":
        return None
    return _opposite_gender(viewer_gender)


def _candidate_trait_blob(traits: list[UserTraitItem]) -> str:
    tokens: list[str] = []
    for trait in traits:
        if trait.trait_key:
            tokens.append(trait.trait_key)
        if trait.trait_text:
            tokens.append(trait.trait_text)
    return " ".join(tokens)


def _passes_age_band(prefs: MatchPreferences | None, age: int | None) -> bool:
    """Hard age filter. Unknown candidate age is treated as acceptable, mirroring
    _build_candidate_profile which only flags ages it actually knows."""
    if prefs is None or age is None:
        return True
    if prefs.min_age is not None and age < prefs.min_age:
        return False
    if prefs.max_age is not None and age > prefs.max_age:
        return False
    return True


def _violates_dealbreakers(
    prefs: MatchPreferences | None, traits: list[UserTraitItem]
) -> bool:
    """Hard dealbreaker filter: exclude when any dealbreaker token appears in the
    candidate's trait blob (same substring rule as the profile builder)."""
    if prefs is None or not prefs.dealbreakers:
        return False
    blob = _candidate_trait_blob(traits)
    return any(tag and tag in blob for tag in prefs.dealbreakers)


def _preference_rank_bonus(
    prefs: MatchPreferences | None,
    candidate: User | None,
    traits: list[UserTraitItem],
) -> float:
    """Deterministic soft bonus used ONLY for ranking order (never surfaced as the
    compatibility score). Rewards preferred-location and priority-tag matches so
    the viewer's preferences influence ordering without altering the audited score.
    """
    if prefs is None:
        return 0.0
    bonus = 0.0
    if (
        candidate is not None
        and candidate.location
        and prefs.preferred_locations
        and candidate.location in prefs.preferred_locations
    ):
        bonus += _LOCATION_RANK_BONUS
    if prefs.priority_tags:
        blob = _candidate_trait_blob(traits)
        hits = sum(1 for tag in prefs.priority_tags if tag and tag in blob)
        bonus += min(hits, _MAX_PRIORITY_TAG_HITS) * _PRIORITY_TAG_RANK_BONUS
    return bonus


def _build_candidate_profile(
    *,
    viewer_location: str | None,
    prefs: MatchPreferences | None,
    candidate: User | None,
    candidate_traits: list[UserTraitItem],
) -> CandidateProfile:
    """Build the B1 match-card profile for a candidate/requester.

    Purely deterministic (no LLM): `matched_preferences` and `risk_flags` are
    derived by rule from the viewer's MatchPreferences and the candidate's
    stored attributes, so the deterministic ranking boundary is preserved.
    Missing source data stays null/empty rather than fabricated.
    """
    if candidate is None:
        return CandidateProfile()

    matched: list[str] = []
    risks: list[str] = []

    preferred = list(prefs.preferred_locations) if prefs else []
    priority_tags = list(prefs.priority_tags) if prefs else []
    dealbreakers = list(prefs.dealbreakers) if prefs else []
    min_age = prefs.min_age if prefs else None
    max_age = prefs.max_age if prefs else None

    # Age vs preference band.
    if candidate.age is not None and (min_age is not None or max_age is not None):
        if min_age is not None and candidate.age < min_age:
            risks.append(f"年龄低于你的偏好（{min_age}+）")
        elif max_age is not None and candidate.age > max_age:
            risks.append(f"年龄高于你的偏好（≤{max_age}）")
        else:
            matched.append("年龄符合预期")

    # Location vs preferred locations.
    if candidate.location and preferred:
        if candidate.location in preferred:
            matched.append(f"地点符合偏好（{candidate.location}）")
        else:
            risks.append("所在地不在你的偏好范围")

    # Priority tags / dealbreakers vs candidate traits.
    trait_tokens: list[str] = []
    for trait in candidate_traits:
        if trait.trait_key:
            trait_tokens.append(trait.trait_key)
        if trait.trait_text:
            trait_tokens.append(trait.trait_text)
    trait_blob = " ".join(trait_tokens)
    for tag in priority_tags:
        if tag and tag in trait_blob:
            matched.append(f"命中你看重的「{tag}」")
    for tag in dealbreakers:
        if tag and tag in trait_blob:
            risks.append(f"触及你的排雷项「{tag}」")

    # Verification.
    verification_status = candidate.verification_status or "unverified"
    if verification_status != "verified":
        risks.append("对方资料未完成认证")

    # Distance: deterministic, city-based only.
    distance_label: str | None = None
    if viewer_location and candidate.location:
        distance_label = "同城" if viewer_location == candidate.location else "异地"

    return CandidateProfile(
        nickname=candidate.nickname,
        age=candidate.age,
        occupation=candidate.occupation,
        location=candidate.location,
        photo_url=candidate.avatar_url,
        distance_label=distance_label,
        verification_status=verification_status,
        matched_preferences=matched,
        risk_flags=risks,
    )



async def _generate_ai_reason(
    match_id: int,
    score: float,
    breakdown: dict[str, float],
    a_traits: list[UserTraitItem],
    b_traits: list[UserTraitItem],
) -> str:
    """Generate a Chinese LLM explanation for a match. Falls back to deterministic if LLM fails."""
    cache_key = f"reason:{match_id}"
    cached = await cache_get_json(cache_key)
    if isinstance(cached, str):
        return cached

    try:
        from app.services.llm_service import llm_service  # lazy import to avoid circular

        def _trait_summary(traits: list[UserTraitItem]) -> str:
            parts = []
            for t in traits:
                if t.trait_text:
                    parts.append(f"{t.trait_key}={t.trait_text}")
                elif t.trait_value is not None:
                    parts.append(f"{t.trait_key}={t.trait_value:.2f}")
            return "; ".join(parts) if parts else "unknown"

        top_dims = sorted(
            ((k, v) for k, v in breakdown.items() if not k.startswith("_")),
            key=lambda kv: kv[1],
            reverse=True,
        )[:3]
        top_str = ", ".join(f"{k}({v:.2f})" for k, v in top_dims)

        prompt = (
            f"请用两到三句中文解释为什么这两位用户非常合拍（契合度得分 {score:.2f}/1.0）。"
            f"主要契合维度：{top_str}。"
            f"用户A特质：{_trait_summary(a_traits)}。"
            f"用户B特质：{_trait_summary(b_traits)}。"
            "语气真诚自然，不要用列举词，不要提及具体数字。"
            "安全边界：不得引用或复述任何原始私人故事、对话原文、收入/家庭/婚育等私密字段；"
            "未知的信息不等于冲突，不要对未知做负面推断或当作不合拍理由。"
        )

        text = await llm_service.generate(prompt, max_tokens=120)
        await cache_set_json(cache_key, text, ttl_seconds=_REASON_TTL_SECONDS)
        return text
    except Exception as exc:
        logger.warning("match_engine.ai_reason_failed match_id=%s error=%s", match_id, exc)
        return _build_deterministic_reason(score=score, breakdown=breakdown)


class MatchEngineService:
    async def get_matches(self, db: AsyncSession, user_id: int) -> list[MatchItem]:
        cache_key = f"matches:{user_id}"
        cached = await cache_get_json(cache_key)
        if isinstance(cached, list):
            items = [MatchItem.model_validate(item) for item in cached]
            return await self._apply_photo_gate(db, user_id, items)

        user = await db.scalar(select(User).where(User.id == user_id))
        if user is None:
            raise ValueError("User not found")

        # Preferences now drive recall + ranking (deterministic, no LLM). Load them
        # up-front so they can gate candidates before scoring.
        prefs = await db.scalar(
            select(MatchPreferences).where(MatchPreferences.user_id == user_id)
        )

        my_traits = await self._load_traits(db=db, user_id=user_id)
        # Gender recall target: explicit preferred_gender overrides the
        # heterosexual opposite-gender default; 'any' disables the filter.
        target_gender = _resolve_target_gender(
            user.gender, prefs.preferred_gender if prefs else None
        )
        candidate_ids = await self._recall_candidates(
            db=db, user_id=user_id, limit=50, target_gender=target_gender
        )

        # M12: batch-load all candidate traits in one query instead of N+1.
        all_trait_rows = await self._load_traits_batch(db=db, user_ids=candidate_ids)
        # Load candidate User rows for the FULL recall set so the hard age /
        # dealbreaker filters and the soft location/priority ranking bonus can be
        # applied before truncating to the top 10.
        recall_users = await self._load_users_batch(db=db, user_ids=candidate_ids)

        ranked: list[tuple[int, float, dict[str, float], float]] = []
        for candidate_id in candidate_ids:
            candidate = recall_users.get(candidate_id)
            candidate_traits = all_trait_rows.get(candidate_id, [])
            # Hard filters: opposite gender is already enforced in recall SQL; here
            # we drop out-of-age-band and dealbreaker-violating candidates.
            if not _passes_age_band(prefs, candidate.age if candidate else None):
                continue
            if _violates_dealbreakers(prefs, candidate_traits):
                continue
            score, breakdown = compute_score(
                my_traits,
                candidate_traits,
                user.location,
                candidate.location if candidate else None,
            )
            rank_bonus = _preference_rank_bonus(prefs, candidate, candidate_traits)
            ranked.append((candidate_id, score, breakdown, rank_bonus))

        # Rank by the deterministic score. Location is already the heaviest
        # factor inside that score. The preference bonus only nudges preferred
        # cities and priority tags; it is not a second score and the LLM does
        # not set either number.
        ranked.sort(key=lambda x: x[1] + x[3], reverse=True)
        top = ranked[:10]

        # R-M2: Batch-load all existing matches for this user before the upsert loop
        # to avoid N+1 SELECT queries (one per candidate).
        top_ids = [cid for cid, *_ in top]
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

        # B1: candidate profile rows are reused from the full recall load above so
        # the match-card profile fields can be built deterministically. Preferences
        # (`prefs`) were already loaded before recall.
        candidate_users = recall_users

        results: list[MatchItem] = []
        for candidate_id, score, breakdown, _ in top:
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

            # B3: Generate LLM reason if the stored text is null or still deterministic.
            ai_reason = match.ai_reason_text
            if _is_deterministic_reason(ai_reason) and match.status not in _FROZEN_STATUSES:
                ai_reason = await _generate_ai_reason(
                    match_id=match.id,
                    score=score,
                    breakdown=breakdown,
                    a_traits=my_traits,
                    b_traits=candidate_traits,
                )
                # Persist back to DB so future loads serve it directly.
                if not _is_deterministic_reason(ai_reason):
                    match.ai_reason_text = ai_reason
                    await db.flush()

            profile = _build_candidate_profile(
                viewer_location=user.location,
                prefs=prefs,
                candidate=candidate_users.get(candidate_id),
                candidate_traits=candidate_traits,
            )

            # EI: expose whether the CURRENT user already acted on this match so the
            # client can filter it out of the fresh-candidate list.
            if user_id == match.user_low:
                confirmed_by_me = match.confirmed_by_low
                declined_by_me = match.declined_by_low
                chat_requested_by_me = bool(match.chat_requested_by_low)
            else:
                confirmed_by_me = match.confirmed_by_high
                declined_by_me = match.declined_by_high
                chat_requested_by_me = bool(match.chat_requested_by_high)

            results.append(
                MatchItem(
                    id=match.id,
                    candidate_user_id=candidate_id,
                    score=score,
                    status=match.status,
                    score_breakdown=breakdown,
                    ai_reason_text=ai_reason,
                    interest_priority=match.interest_priority,
                    wait_deadline=match.wait_deadline,
                    confirmed_by_me=confirmed_by_me,
                    declined_by_me=declined_by_me,
                    chat_requested_by_me=chat_requested_by_me,
                    profile=profile,
                )
            )

        await db.commit()
        await cache_set_json(
            cache_key,
            [item.model_dump() for item in results],
            ttl_seconds=15 * 60,
        )
        return await self._apply_photo_gate(db, user_id, results)

    async def get_empty_insight(
        self, db: AsyncSession, user_id: int
    ) -> MatchEmptyInsightResponse:
        """合拍空状态：符合你要求的人数 + 你不符合对方的维度汇总。

        Deterministic preference filters only. Does not return names/ids of the
        fits-you set (paywalled). LLM must not score/rank/transition.
        """
        user = await db.scalar(select(User).where(User.id == user_id))
        if user is None:
            raise ValueError("User not found")

        prefs = await db.scalar(
            select(MatchPreferences).where(MatchPreferences.user_id == user_id)
        )
        my_traits = await self._load_traits(db=db, user_id=user_id)
        my_blob = _candidate_trait_blob(my_traits)

        prefs_ready = bool(
            prefs is not None
            and (
                prefs.min_age is not None
                or prefs.max_age is not None
                or prefs.preferred_gender is not None
                or (prefs.preferred_locations or [])
                or (prefs.dealbreakers or [])
                or (prefs.priority_tags or [])
            )
        )

        target_gender = _resolve_target_gender(
            user.gender, prefs.preferred_gender if prefs else None
        )
        candidate_ids = await self._recall_candidates(
            db=db, user_id=user_id, limit=80, target_gender=target_gender
        )
        recall_users = await self._load_users_batch(db=db, user_ids=candidate_ids)
        all_trait_rows = await self._load_traits_batch(db=db, user_ids=candidate_ids)

        peer_prefs_rows: list[MatchPreferences] = []
        if candidate_ids:
            peer_prefs_rows = list(
                await db.scalars(
                    select(MatchPreferences).where(
                        MatchPreferences.user_id.in_(candidate_ids)
                    )
                )
            )
        peer_prefs: dict[int, MatchPreferences] = {
            row.user_id: row for row in peer_prefs_rows
        }

        fits_ids: list[int] = []
        for cid in candidate_ids:
            cand = recall_users.get(cid)
            traits = all_trait_rows.get(cid, [])
            if prefs_ready:
                if not _passes_age_band(prefs, cand.age if cand else None):
                    continue
                if _violates_dealbreakers(prefs, traits):
                    continue
                if prefs and prefs.preferred_locations and cand and cand.location:
                    if cand.location not in prefs.preferred_locations:
                        continue
                elif prefs and prefs.preferred_locations and (not cand or not cand.location):
                    continue
            fits_ids.append(cid)

        gap_counter: dict[str, int] = {}
        any_peer_prefs = False
        for cid in fits_ids:
            their = peer_prefs.get(cid)
            if their is None:
                continue
            any_peer_prefs = True
            cand = recall_users.get(cid)
            gaps: list[str] = []
            if their.min_age is not None and user.age is not None and user.age < their.min_age:
                gaps.append("年龄")
            if their.max_age is not None and user.age is not None and user.age > their.max_age:
                gaps.append("年龄")
            if their.preferred_gender in {"male", "female"} and user.gender != their.preferred_gender:
                gaps.append("性别偏好")
            if their.preferred_locations:
                if not user.location or user.location not in their.preferred_locations:
                    gaps.append("常住城市")
            if their.dealbreakers and any(
                tag and tag in my_blob for tag in their.dealbreakers
            ):
                gaps.append("生活方式 / 排雷项")
            if their.priority_tags:
                hits = [tag for tag in their.priority_tags if tag and tag in my_blob]
                if not hits:
                    gaps.append("对方看重的优先级")
            for dim in dict.fromkeys(gaps):
                gap_counter[dim] = gap_counter.get(dim, 0) + 1

        archive_complete = user.onboarding_stage in {
            "traits_extracted",
            "active",
            "completed",
            "confirmed",
        }
        understanding_shallow = not archive_complete

        placeholder_gaps = [
            MatchEmptyGapReason(
                dimension="了解深度",
                summary="档案与日常信号还不够，暂无法对照对方条件（占位）。",
                from_data=False,
            ),
            MatchEmptyGapReason(
                dimension="对方偏好",
                summary="对方侧偏好数据暂不足；达标后可汇总你不符合的维度（占位）。",
                from_data=False,
            ),
        ]

        if not candidate_ids:
            gap_reasons = placeholder_gaps
            source: Literal["preferences+candidates", "placeholder"] = "placeholder"
            source_note = "暂无可用候选池；人数与原因均为诚实占位，不编造名单。"
            fits_count = 0
        elif any_peer_prefs and gap_counter:
            gap_reasons = [
                MatchEmptyGapReason(
                    dimension=dim,
                    summary=f"约 {n} 人侧更看重「{dim}」，你目前尚未对齐。",
                    from_data=True,
                )
                for dim, n in sorted(gap_counter.items(), key=lambda x: x[1], reverse=True)[:4]
            ]
            source = "preferences+candidates"
            source_note = (
                "人数按你的匹配偏好过滤候选；原因由对方偏好反推。"
                if prefs_ready
                else "未设匹配偏好时，人数按召回池计；原因由对方偏好反推。"
            )
            fits_count = len(fits_ids)
        elif prefs_ready and fits_ids:
            gap_reasons = [
                MatchEmptyGapReason(
                    dimension="双向门槛",
                    summary=(
                        f"有 {len(fits_ids)} 人符合你的条件，"
                        "但尚未确认你也符合对方（对方偏好未齐）。"
                    ),
                    from_data=True,
                ),
                placeholder_gaps[0],
            ]
            source = "preferences+candidates"
            source_note = (
                "人数来自偏好过滤；「你不符合对方」细节暂缺对方偏好，已标明占位。"
            )
            fits_count = len(fits_ids)
        else:
            gap_reasons = placeholder_gaps
            source = "placeholder"
            source_note = (
                "暂无足够偏好/对方条件数据，人数与原因均为诚实占位，不编造假名单。"
            )
            fits_count = 0 if not prefs_ready else len(fits_ids)

        label = (
            "暂无法统计（占位）"
            if source == "placeholder" and fits_count == 0
            else f"有 {fits_count} 个"
        )

        return MatchEmptyInsightResponse(
            user_id=user_id,
            fits_you_count=fits_count,
            fits_you_count_label=label,
            gap_reasons=gap_reasons,
            understanding_shallow=understanding_shallow,
            source=source,
            source_note=source_note,
            pool_size=len(candidate_ids),
        )

    async def _photo_access(
        self, db: AsyncSession, user_id: int
    ) -> tuple[bool, set[int]]:
        """(membership covers every photo, otherwise the per-candidate unlock set)."""
        from app.services.match_billing_service import match_billing_service

        membership = await match_billing_service.get_active_membership(db, user_id)
        if membership is not None:
            return True, set()
        unlocked = set(await match_billing_service.list_unlocked_candidate_ids(db, user_id))
        return False, unlocked

    async def _apply_photo_gate(
        self, db: AsyncSession, user_id: int, items: list[MatchItem]
    ) -> list[MatchItem]:
        """Overlay monetization photo gate without affecting deterministic scores."""
        from app.services.match_billing_service import match_billing_service

        membership = await match_billing_service.get_active_membership(db, user_id)
        unlocked_ids: set[int] = set()
        if membership is None:
            unlocked_ids = set(
                await match_billing_service.list_unlocked_candidate_ids(db, user_id)
            )
        gated: list[MatchItem] = []
        for item in items:
            unlocked = membership is not None or item.candidate_user_id in unlocked_ids
            profile = present_match_photo(item.profile, unlocked=unlocked)
            gated.append(
                item.model_copy(update={"photo_unlocked": unlocked, "profile": profile})
            )
        return gated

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
        # B2: set wait_deadline to 7 days from now on first mutual confirmation.
        if new_status == "mutual" and match.wait_deadline is None:
            match.wait_deadline = datetime.now(UTC) + timedelta(days=7)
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
        self,
        db: AsyncSession,
        user_id: int,
        limit: int,
        target_gender: str | None = None,
    ) -> list[int]:
        started_at = perf_counter()
        # Load the requesting user's embedding vector.
        emb_row = await db.scalar(
            select(UserEmbedding).where(UserEmbedding.user_id == user_id)
        )
        if emb_row is None:
            # No embedding yet — fall back to plain query (no ANN ordering).
            plain_rows = await self._recall_candidates_plain(
                db=db, user_id=user_id, limit=limit, target_gender=target_gender
            )
            _log_recall_meta(
                user_id=user_id,
                path="plain",
                reason="no_embedding",
                started_at=started_at,
            )
            return plain_rows

        emb = emb_row.embedding
        stored_dim = getattr(emb_row, "embedding_dim", len(emb))
        if stored_dim != settings.doubao_embedding_dim or len(emb) != settings.doubao_embedding_dim:
            logger.warning(
                "match_engine.embedding_dim_mismatch_fallback user_id=%s stored=%s got=%s expected=%s",
                user_id,
                stored_dim,
                len(emb),
                settings.doubao_embedding_dim,
            )
            plain_rows = await self._recall_candidates_plain(
                db=db, user_id=user_id, limit=limit, target_gender=target_gender
            )
            _log_recall_meta(
                user_id=user_id,
                path="plain",
                reason="dim_mismatch",
                started_at=started_at,
            )
            return plain_rows

        model_name = getattr(emb_row, "model_name", settings.doubao_embedding_model)
        schema_version = getattr(
            emb_row,
            "schema_version",
            EMBEDDING_SCHEMA_VERSION,
        )
        if (
            model_name != settings.doubao_embedding_model
            or schema_version != EMBEDDING_SCHEMA_VERSION
        ):
            logger.warning(
                "match_engine.embedding_model_mismatch_fallback user_id=%s model=%s schema=%s expected_model=%s expected_schema=%s",
                user_id,
                model_name,
                schema_version,
                settings.doubao_embedding_model,
                EMBEDDING_SCHEMA_VERSION,
            )
            plain_rows = await self._recall_candidates_plain(
                db=db,
                user_id=user_id,
                limit=limit,
                target_gender=target_gender,
            )
            _log_recall_meta(
                user_id=user_id,
                path="plain",
                reason="model_mismatch",
                started_at=started_at,
            )
            return plain_rows

        # pgvector cosine ANN: order by cosine distance ascending (closer = more similar).
        try:
            stmt = (
                select(UserEmbedding.user_id)
                .join(User, User.id == UserEmbedding.user_id)
                .where(UserEmbedding.user_id != user_id)
                .where(UserEmbedding.model_name == settings.doubao_embedding_model)
                .where(UserEmbedding.embedding_dim == settings.doubao_embedding_dim)
                .where(UserEmbedding.schema_version == EMBEDDING_SCHEMA_VERSION)
                .where(
                    User.onboarding_stage.in_(
                        ["traits_extracted", "active", "confirmed"]
                    )
                )
            )
            # Only recall the resolved target gender when one is set, so no
            # unwanted-gender candidates leak in.
            if target_gender is not None:
                stmt = stmt.where(User.gender == target_gender)
            stmt = stmt.order_by(
                UserEmbedding.embedding.cosine_distance(emb)
            ).limit(limit)
            ann_rows = await db.scalars(stmt)
            result = list(ann_rows)
            _log_recall_meta(
                user_id=user_id,
                path="ann",
                reason="ok",
                started_at=started_at,
            )
            return result
        except Exception as exc:
            logger.warning(
                "match_engine.ann_recall_failed_fallback user_id=%s error=%s",
                user_id,
                exc,
            )
            plain_rows = await self._recall_candidates_plain(
                db=db, user_id=user_id, limit=limit, target_gender=target_gender
            )
            _log_recall_meta(
                user_id=user_id,
                path="plain",
                reason="ann_error",
                started_at=started_at,
            )
            return plain_rows

    async def _recall_candidates_plain(
        self,
        db: AsyncSession,
        user_id: int,
        limit: int,
        target_gender: str | None = None,
    ) -> list[int]:
        stmt = (
            select(User.id)
            .where(User.id != user_id)
            .where(User.onboarding_stage.in_(["traits_extracted", "active", "confirmed"]))
        )
        if target_gender is not None:
            stmt = stmt.where(User.gender == target_gender)
        rows = await db.scalars(stmt.limit(limit))
        return list(rows)

    async def _load_traits(self, db: AsyncSession, user_id: int) -> list[UserTraitItem]:
        rows = await db.scalars(select(UserTrait).where(UserTrait.user_id == user_id))
        return [
            UserTraitItem(
                trait_key=row.trait_key,
                trait_value=row.trait_value,
                trait_text=row.trait_text,
                confidence=row.confidence,
                last_validated_at=row.last_validated_at,
            )
            for row in rows
        ]

    async def _load_users_batch(
        self, db: AsyncSession, user_ids: list[int]
    ) -> dict[int, User]:
        """Batch-load User rows for multiple ids in a single SQL query (avoids N+1)."""
        if not user_ids:
            return {}
        rows = await db.scalars(select(User).where(User.id.in_(user_ids)))
        return {row.id: row for row in rows}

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
                    last_validated_at=row.last_validated_at,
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
            try:
                await db.flush()
            except IntegrityError:
                # Another concurrent request already inserted this pair.
                # Roll back the failed insert and fetch the existing row.
                await db.rollback()
                existing = await db.scalar(
                    select(Match).where(
                        and_(Match.user_low == user_low, Match.user_high == user_high)
                    )
                )
                if existing is None:
                    raise  # unexpected — re-raise if we still can't find it
                return existing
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
        # Keep LLM / seed Chinese reasons. Replacing them with the English
        # deterministic stub on every GET /match forces _generate_ai_reason for
        # each candidate and can stall the list behind Doubao latency.
        if _is_deterministic_reason(existing.ai_reason_text):
            existing.ai_reason_text = _build_deterministic_reason(
                score=score, breakdown=breakdown
            )
        existing.updated_at = now
        await db.flush()
        return existing

    async def update_priority(
        self, db: AsyncSession, match_id: int, user_id: int, priority: int
    ) -> int:
        """Persist interest_priority for a match. Only the match participant may call this."""
        match = await db.scalar(select(Match).where(Match.id == match_id))
        if match is None:
            raise ValueError("Match not found")
        if user_id not in {match.user_low, match.user_high}:
            raise ValueError("User is not part of this match")

        match.interest_priority = priority
        match.updated_at = datetime.now(UTC)
        await db.commit()
        # Invalidate the cached match list for this user so priority is reflected.
        await cache_delete(f"matches:{user_id}")
        return priority

    async def save_feedback(
        self,
        db: AsyncSession,
        match_id: int,
        user_id: int,
        feedback_text: str | None,
        feedback_tags: list[str] | None,
    ) -> None:
        """Store user-submitted feedback (text + tags) on a match and persist it
        as a relationship-scoped memory so future AI coaching can reference it.

        Both the matches row update and the memory write are flushed together
        before a single commit, so they either both land or both roll back.
        """
        match = await db.scalar(select(Match).where(Match.id == match_id))
        if match is None:
            raise ValueError("Match not found")
        if user_id not in {match.user_low, match.user_high}:
            raise ValueError("User is not part of this match")

        match.feedback_text = cast(Any, feedback_text)
        match.feedback_tags = cast(Any, feedback_tags)
        match.updated_at = datetime.now(UTC)
        await db.flush()  # stage the matches update without committing yet

        # Write feedback into the memory system before committing.
        # write_match_feedback_memory uses _commit=False so we control the commit.
        if feedback_text or feedback_tags:
            try:
                from app.services.memory_service import write_match_feedback_memory
                await write_match_feedback_memory(
                    db=db,
                    user_id=user_id,
                    match_id=match_id,
                    feedback_text=feedback_text or "",
                    feedback_tags=feedback_tags,
                )
            except Exception as exc:
                # Non-critical: log and continue — the matches row will still commit.
                logger.warning(
                    "match.feedback_memory_write_failed match_id=%s user_id=%s error=%s",
                    match_id, user_id, exc,
                )

        await db.commit()
        logger.info("match.feedback_saved match_id=%s user_id=%s", match_id, user_id)

    async def get_received_interests(
        self, db: AsyncSession, user_id: int
    ) -> list[ReceivedInterestItem]:
        """Return matches where the OTHER side has confirmed interest but the
        current user has not yet confirmed, or both have (mutual/heartbeat).

        This is the 'received interests' feed: the current user can see who
        expressed interest in them, so they can decide whether to reciprocate.
        """
        # Load all matches involving this user where at least the other side confirmed.
        # Exclude ones the current user has already declined (they've been passed on).
        rows = await db.scalars(
            select(Match).where(
                # user is user_low and other side (high) confirmed
                (
                    (Match.user_low == user_id)
                    & (Match.confirmed_by_high == True)  # noqa: E712
                    & (Match.declined_by_low == False)  # noqa: E712
                )
                # OR user is user_high and other side (low) confirmed
                | (
                    (Match.user_high == user_id)
                    & (Match.confirmed_by_low == True)  # noqa: E712
                    & (Match.declined_by_high == False)  # noqa: E712
                )
            )
        )
        match_rows = list(rows)

        # EI: mark these incoming interests as seen by the viewer (read receipt),
        # so the requester's "已表达" card can show "对方已查看".
        seen_at = datetime.now(UTC)
        for row in match_rows:
            if row.user_low == user_id:
                row.seen_by_low_at = seen_at
            else:
                row.seen_by_high_at = seen_at

        # B1: load the viewer, their preferences, and requester profiles/traits so
        # the received-interest cards carry the same deterministic profile fields.
        viewer = await db.scalar(select(User).where(User.id == user_id))
        prefs = await db.scalar(
            select(MatchPreferences).where(MatchPreferences.user_id == user_id)
        )
        requester_ids = [
            (row.user_high if row.user_low == user_id else row.user_low)
            for row in match_rows
        ]
        requester_users = await self._load_users_batch(db=db, user_ids=requester_ids)
        requester_traits = await self._load_traits_batch(db=db, user_ids=requester_ids)
        cover_all, unlocked_ids = await self._photo_access(db, user_id)

        items: list[ReceivedInterestItem] = []
        for row in match_rows:
            # Determine who the "requester" is (the one who expressed interest)
            if row.user_low == user_id:
                requester_id = row.user_high
            else:
                requester_id = row.user_low
            profile = present_match_photo(
                _build_candidate_profile(
                    viewer_location=viewer.location if viewer else None,
                    prefs=prefs,
                    candidate=requester_users.get(requester_id),
                    candidate_traits=requester_traits.get(requester_id, []),
                ),
                unlocked=cover_all or requester_id in unlocked_ids,
            )
            items.append(
                ReceivedInterestItem(
                    match_id=row.id,
                    requester_user_id=requester_id,
                    score=row.score,
                    ai_reason_text=row.ai_reason_text,
                    status=row.status,
                    wait_deadline=row.wait_deadline,
                    profile=profile,
                )
            )
        # Persist the read receipts recorded above.
        if match_rows:
            await db.commit()
        return items

    async def get_expressed_interests(
        self, db: AsyncSession, user_id: int
    ) -> list[ExpressedInterestItem]:
        """Return matches where the CURRENT user has expressed interest, along with
        how the other side has responded (waiting / mutual / declined) and whether
        the other side has yet seen the interest.

        This backs the '已表达' feed so the user can track outgoing interests
        separately from fresh candidates and incoming interests.
        """
        rows = await db.scalars(
            select(Match).where(
                (
                    (Match.user_low == user_id)
                    & (Match.confirmed_by_low == True)  # noqa: E712
                )
                | (
                    (Match.user_high == user_id)
                    & (Match.confirmed_by_high == True)  # noqa: E712
                )
            )
        )
        match_rows = list(rows)

        viewer = await db.scalar(select(User).where(User.id == user_id))
        prefs = await db.scalar(
            select(MatchPreferences).where(MatchPreferences.user_id == user_id)
        )
        target_ids = [
            (row.user_high if row.user_low == user_id else row.user_low)
            for row in match_rows
        ]
        target_users = await self._load_users_batch(db=db, user_ids=target_ids)
        target_traits = await self._load_traits_batch(db=db, user_ids=target_ids)
        decline_reasons = await self._load_decline_reasons(
            db, [row.id for row in match_rows]
        )
        cover_all, unlocked_ids = await self._photo_access(db, user_id)

        items: list[ExpressedInterestItem] = []
        for row in match_rows:
            if row.user_low == user_id:
                target_id = row.user_high
                other_confirmed = row.confirmed_by_high
                other_declined = row.declined_by_high
                seen_by_other = row.seen_by_high_at is not None
            else:
                target_id = row.user_low
                other_confirmed = row.confirmed_by_low
                other_declined = row.declined_by_low
                seen_by_other = row.seen_by_low_at is not None
            profile = present_match_photo(
                _build_candidate_profile(
                    viewer_location=viewer.location if viewer else None,
                    prefs=prefs,
                    candidate=target_users.get(target_id),
                    candidate_traits=target_traits.get(target_id, []),
                ),
                unlocked=cover_all or target_id in unlocked_ids,
            )
            rejection_reason = None
            if other_declined:
                noted = decline_reasons.get(row.id)
                if noted and noted[0] == target_id:
                    rejection_reason = noted[1]
            items.append(
                ExpressedInterestItem(
                    match_id=row.id,
                    target_user_id=target_id,
                    score=row.score,
                    ai_reason_text=row.ai_reason_text,
                    status=row.status,
                    wait_deadline=row.wait_deadline,
                    other_confirmed=other_confirmed,
                    other_declined=other_declined,
                    seen_by_other=seen_by_other,
                    rejection_reason=rejection_reason,
                    profile=profile,
                )
            )
        return items

    async def _load_decline_reasons(
        self, db: AsyncSession, match_ids: list[int]
    ) -> dict[int, tuple[int, str]]:
        """Latest decline reason per match: (decliner user id, text).

        Read-only. Does not score or change match status.
        """
        if not match_ids:
            return {}
        wanted = {int(i) for i in match_ids}
        try:
            rows = await db.scalars(
                select(Event)
                .where(Event.event_type == "match.interest_declined")
                .order_by(Event.id.desc())
                .limit(400)
            )
        except Exception as exc:
            logger.warning("match.decline_reason_lookup_failed error=%s", exc)
            return {}
        found: dict[int, tuple[int, str]] = {}
        for event in rows:
            meta = event.event_meta or {}
            raw_match_id = meta.get("match_id")
            if isinstance(raw_match_id, bool) or not isinstance(raw_match_id, int | str):
                continue
            try:
                match_id = int(raw_match_id)
            except (TypeError, ValueError):
                continue
            if match_id not in wanted or match_id in found:
                continue
            reason = meta.get("reason")
            if not isinstance(reason, str) or not reason.strip():
                continue
            if event.user_id is None:
                continue
            found[match_id] = (int(event.user_id), reason.strip()[:200])
        return found

    async def decline_interest(
        self, db: AsyncSession, match_id: int, user_id: int, reason: str | None = None
    ) -> str:
        """Record that the current user declines (passes on) a match. Used from the
        received-interests feed so the other side sees '已婉拒'.

        Sets the decliner's decline flag. Frozen matches (heartbeat/closed) are
        immutable and returned unchanged.
        """
        match = await db.scalar(select(Match).where(Match.id == match_id))
        if match is None:
            raise ValueError("Match not found")
        if user_id not in {match.user_low, match.user_high}:
            raise ValueError("User is not part of this match")
        if match.status in _FROZEN_STATUSES:
            return match.status

        if user_id == match.user_low:
            match.declined_by_low = True
        else:
            match.declined_by_high = True
        match.updated_at = datetime.now(UTC)
        meta: dict[str, Any] = {"match_id": match_id}
        cleaned_reason = (reason or "").strip()[:200]
        if cleaned_reason:
            meta["reason"] = cleaned_reason
        await event_service.log(
            db,
            "match.interest_declined",
            user_id=user_id,
            target_user_id=match.user_high if user_id == match.user_low else match.user_low,
            meta=meta,
        )
        await db.commit()
        await cache_delete(f"matches:{match.user_low}", f"matches:{match.user_high}")
        return match.status

    async def request_verification(
        self, db: AsyncSession, match_id: int, user_id: int
    ) -> dict[str, int]:
        """Ask the other party in a match to complete authenticity verification.

        Does not change match status / scoring. Logs an audit event so product
        can later wire push / in-app inbox.
        """
        match = await db.scalar(select(Match).where(Match.id == match_id))
        if match is None:
            raise ValueError("Match not found")
        if user_id not in {match.user_low, match.user_high}:
            raise ValueError("User is not part of this match")

        target_user_id = (
            match.user_high if user_id == match.user_low else match.user_low
        )
        await event_service.log(
            db,
            event_type="match.request_verification",
            user_id=user_id,
            target_user_id=target_user_id,
            meta={"match_id": match_id},
        )
        await db.commit()
        return {
            "match_id": match_id,
            "requested_by": user_id,
            "target_user_id": target_user_id,
        }


def _build_deterministic_reason(score: float, breakdown: dict[str, float]) -> str:
    """Build a Chinese match reason without calling the LLM (keeps hot path fast).

    Prefix must stay distinct from seed/LLM copy so upsert can refresh stubs only.
    """
    top = sorted(
        ((k, v) for k, v in breakdown.items() if not k.startswith("_")),
        key=lambda kv: kv[1],
        reverse=True,
    )[:3]
    factors = "、".join(
        f"{_SCORE_DIM_LABELS_ZH.get(name, name)} {val:.0%}" for name, val in top
    )
    pct = int(round(max(0.0, min(float(score), 1.0)) * 100))
    if factors:
        return f"{_DETERMINISTIC_PREFIX}契合度约 {pct}%，较强维度为{factors}。"
    return f"{_DETERMINISTIC_PREFIX}契合度约 {pct}%。"


match_engine_service = MatchEngineService()
