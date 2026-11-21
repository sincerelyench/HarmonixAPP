from datetime import UTC, datetime

from sqlalchemy import and_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.redis import cache_delete, cache_get_json, cache_set_json
from app.models.match import Match
from app.models.user import User, UserTrait
from app.schemas.decision import (
    DecisionAnalysisResponse,
    DecisionExplanation,
    HeartbeatConfirmResponse,
)
from app.services.event_service import event_service
from app.services.harmony_rules import apply_heartbeat_end
from app.services.llm_service import llm_service
from app.utils.logging import get_logger

logger = get_logger(__name__)

_EXPLANATION_SCHEMA = {
    "type": "object",
    "properties": {
        "why_compatible": {"type": "string"},
        "growth_areas": {"type": "array", "items": {"type": "string"}},
        "risk_flags": {"type": "array", "items": {"type": "string"}},
    },
    "required": ["why_compatible", "growth_areas", "risk_flags"],
}

# M2: only 'active' and 'confirmed' are eligible; 'traits_extracted' is pre-active.
_HEARTBEAT_ELIGIBLE_STAGES = {"active", "confirmed"}

# Product rule: a user may have at most one active 心动 (heartbeat) partner.
_SINGLE_HEARTBEAT_MSG = "只能有一个心动对象。结束当前心动后，才能与其他人进入心动。"


class DecisionEngineService:
    async def _active_heartbeat_match_id(
        self, db: AsyncSession, user_id: int
    ) -> int | None:
        """Return the user's active heartbeat match id, if any."""
        user = await db.scalar(select(User).where(User.id == user_id))
        if user is not None and user.heartbeat_match_id is not None:
            pinned = await db.scalar(
                select(Match).where(
                    Match.id == user.heartbeat_match_id,
                    Match.status == "heartbeat",
                )
            )
            if pinned is not None:
                return pinned.id
        row = await db.scalar(
            select(Match)
            .where(Match.status == "heartbeat")
            .where((Match.user_low == user_id) | (Match.user_high == user_id))
            .order_by(Match.updated_at.desc())
            .limit(1)
        )
        return row.id if row is not None else None

    async def analyze_match(
        self,
        db: AsyncSession,
        match_id: int,
        requesting_user_id: int | None = None,
    ) -> DecisionAnalysisResponse:
        match = await db.scalar(select(Match).where(Match.id == match_id))
        if match is None:
            raise ValueError("Match not found")
        # A1: enforce match membership so non-members cannot read decision data.
        if (
            requesting_user_id is not None
            and requesting_user_id not in {match.user_low, match.user_high}
        ):
            raise PermissionError("User is not part of this match")

        user_low = await db.scalar(select(User).where(User.id == match.user_low))
        user_high = await db.scalar(select(User).where(User.id == match.user_high))
        if user_low is None or user_high is None:
            raise ValueError("Match users not found")

        score_ok = (match.score or 0.0) > 0.8
        # M2: require 'active' or 'confirmed', not the broader 'traits_extracted'.
        users_active = (
            user_low.onboarding_stage in _HEARTBEAT_ELIGIBLE_STAGES
            and user_high.onboarding_stage in _HEARTBEAT_ELIGIBLE_STAGES
        )
        status_ok = match.status in {"mutual", "heartbeat"}
        # Single-heartbeat: either party already in another heartbeat blocks eligibility.
        low_hb = await self._active_heartbeat_match_id(db, match.user_low)
        high_hb = await self._active_heartbeat_match_id(db, match.user_high)
        single_ok = (low_hb is None or low_hb == match.id) and (
            high_hb is None or high_hb == match.id
        )
        eligible = score_ok and users_active and status_ok and single_ok

        explanation = await self._build_explanation(db=db, match=match)
        # B3: Pass through raw score data so the frontend can draw real trait bars.
        breakdown: dict[str, float] | None = None
        if match.score_breakdown:
            breakdown = {
                k: float(v)
                for k, v in match.score_breakdown.items()
                if not k.startswith("_") and isinstance(v, (int, float))
            } or None
        return DecisionAnalysisResponse(
            match_id=match.id,
            status=match.status,
            eligible_for_heartbeat=eligible,
            rule_checks={
                "score_gt_0_80": score_ok,
                "both_users_active": users_active,
                "status_allows_heartbeat": status_ok,
                "single_heartbeat_slot": single_ok,
            },
            score=match.score,
            score_breakdown=breakdown,
            explanation=explanation,
        )

    async def confirm_heartbeat(
        self, db: AsyncSession, match_id: int, user_id: int
    ) -> HeartbeatConfirmResponse:
        # C7: Use SELECT FOR UPDATE to prevent TOCTOU race between two concurrent
        # confirmations. Both requests will serialize here on the match row lock.
        match = await db.scalar(
            select(Match).where(Match.id == match_id).with_for_update()
        )
        if match is None:
            raise ValueError("Match not found")
        if user_id not in {match.user_low, match.user_high}:
            raise ValueError("User is not part of this match")

        if match.status == "heartbeat":
            return HeartbeatConfirmResponse(
                match_id=match.id,
                status=match.status,
                confirmed_user_ids=sorted([match.user_low, match.user_high]),
            )

        # R-H1: Re-check eligibility inside the FOR UPDATE lock so that the state
        # cannot change between the pre-check in analyze_match and here.
        user_low_row = await db.scalar(select(User).where(User.id == match.user_low))
        user_high_row = await db.scalar(select(User).where(User.id == match.user_high))
        users_active = (
            user_low_row is not None
            and user_high_row is not None
            and user_low_row.onboarding_stage in _HEARTBEAT_ELIGIBLE_STAGES
            and user_high_row.onboarding_stage in _HEARTBEAT_ELIGIBLE_STAGES
        )
        # R-H2: Only 'mutual' status is eligible; 'pending' is excluded so that a
        # single user cannot bypass the mutual-interest step.
        status_ok = match.status == "mutual"
        score_ok = (match.score or 0.0) > 0.8
        if not (users_active and status_ok and score_ok):
            raise ValueError(
                "Match is not eligible for heartbeat confirmation "
                f"(status={match.status!r}, score={match.score}, "
                f"user_low_stage={(user_low_row.onboarding_stage if user_low_row else None)!r}, "
                f"user_high_stage={(user_high_row.onboarding_stage if user_high_row else None)!r})"
            )

        # Product: only one active 心动 partner per user.
        for uid in (match.user_low, match.user_high):
            existing_hb = await self._active_heartbeat_match_id(db, uid)
            if existing_hb is not None and existing_hb != match_id:
                raise ValueError(_SINGLE_HEARTBEAT_MSG)

        # Record this user's confirmation via heartbeat_match_id on the User row.
        # user_low_row / user_high_row were already fetched above for the eligibility check.
        confirming_user = user_low_row if user_id == match.user_low else user_high_row
        if confirming_user is not None:
            confirming_user.heartbeat_match_id = match_id
            confirming_user.updated_at = datetime.now(UTC)

        # Re-read the other user inside the same transaction to see fresh state.
        other_id = match.user_high if user_id == match.user_low else match.user_low
        other_user = user_high_row if user_id == match.user_low else user_low_row

        both_confirmed = (
            other_user is not None and other_user.heartbeat_match_id == match_id
        )

        if both_confirmed:
            await self._enter_heartbeat(db=db, match=match)
            await event_service.log(
                db,
                "match.heartbeat_activated",
                user_id=match.user_low,
                target_user_id=match.user_high,
                meta={"match_id": match_id},
            )
            await db.commit()
            return HeartbeatConfirmResponse(
                match_id=match.id,
                status=match.status,
                confirmed_user_ids=sorted([match.user_low, match.user_high]),
            )

        # Only one side confirmed so far — keep status as mutual.
        match.status = "mutual"
        match.updated_at = datetime.now(UTC)
        await event_service.log(
            db,
            "match.heartbeat_partial",
            user_id=user_id,
            meta={"match_id": match_id},
        )
        await db.commit()
        await cache_delete(f"matches:{match.user_low}", f"matches:{match.user_high}")

        confirmed_so_far = [user_id]
        if other_user is not None and other_user.heartbeat_match_id == match_id:
            confirmed_so_far.append(other_id)

        return HeartbeatConfirmResponse(
            match_id=match.id,
            status=match.status,
            confirmed_user_ids=sorted(confirmed_so_far),
        )

    async def _enter_heartbeat(self, db: AsyncSession, match: Match) -> None:
        match.status = "heartbeat"
        match.updated_at = datetime.now(UTC)

        for user_id in (match.user_low, match.user_high):
            user = await db.scalar(select(User).where(User.id == user_id))
            if user is not None:
                # M3: only advance to 'confirmed' if not already in a later stage.
                if user.onboarding_stage not in {"confirmed"}:
                    user.onboarding_stage = "confirmed"
                user.heartbeat_match_id = match.id
                user.updated_at = datetime.now(UTC)

        # Close all other pending/mutual matches for both users.
        others = await db.scalars(
            select(Match).where(
                and_(
                    Match.id != match.id,
                    Match.status.in_(["pending", "mutual"]),
                    (
                        (Match.user_low.in_([match.user_low, match.user_high]))
                        | (Match.user_high.in_([match.user_low, match.user_high]))
                    ),
                )
            )
        )
        for row in others:
            row.status = "closed"
            row.updated_at = datetime.now(UTC)

        await cache_delete(f"matches:{match.user_low}", f"matches:{match.user_high}")

    async def end_heartbeat(
        self,
        db: AsyncSession,
        match_id: int,
        user_id: int,
        reason: str,
    ) -> Match:
        """Close an active heartbeat. Deterministic: success or one-party exit.

        Status becomes ``closed``. Scores are unchanged. LLM is not called.
        """
        match = await db.scalar(select(Match).where(Match.id == match_id))
        if match is None:
            raise ValueError("Match not found")
        if user_id not in {match.user_low, match.user_high}:
            raise PermissionError("User not in this match")

        parties = []
        for uid in (match.user_low, match.user_high):
            parties.append(await db.scalar(select(User).where(User.id == uid)))

        apply_heartbeat_end(match, parties, reason)
        match.updated_at = datetime.now(UTC)
        await event_service.log(
            db,
            "match.heartbeat_ended",
            user_id=user_id,
            target_user_id=match.user_high if user_id == match.user_low else match.user_low,
            meta={"match_id": match_id, "close_reason": reason},
        )
        await db.commit()
        await cache_delete(f"matches:{match.user_low}", f"matches:{match.user_high}")
        return match

    async def _build_explanation(
        self, db: AsyncSession, match: Match
    ) -> DecisionExplanation:
        # M14: Cache the LLM explanation to avoid re-calling LLM on every GET.
        # v2: key prefix bumped to invalidate cached English explanations.
        cache_key = f"explanation:v2:{match.id}"
        cached = await cache_get_json(cache_key)
        if isinstance(cached, dict):
            return DecisionExplanation(
                why_compatible=cached.get("why_compatible", ""),
                growth_areas=cached.get("growth_areas", []),
                risk_flags=cached.get("risk_flags", []),
            )

        low_trait_rows = await db.scalars(
            select(UserTrait).where(UserTrait.user_id == match.user_low)
        )
        high_trait_rows = await db.scalars(
            select(UserTrait).where(UserTrait.user_id == match.user_high)
        )

        def _summarise(rows) -> str:
            parts = []
            for t in rows:
                if t.trait_value is not None:
                    parts.append(f"{t.trait_key}={t.trait_value:.2f}")
                elif t.trait_text:
                    parts.append(f"{t.trait_key}={t.trait_text}")
            return "; ".join(parts) if parts else "unknown"

        low_summary = _summarise(low_trait_rows)
        high_summary = _summarise(high_trait_rows)

        top = sorted(
            (
                (k, v)
                for k, v in (match.score_breakdown or {}).items()
                if not k.startswith("_") and isinstance(v, (int, float))
            ),
            key=lambda kv: kv[1],
            reverse=True,
        )
        # C1: slice the list first, then join (not the reverse).
        top_factors = ", ".join(
            f"{name} ({val:.2f})" for name, val in top[:3] if isinstance(val, float)
        )

        prompt = (
            "你是一位关系顾问，正在分析两位用户的匹配情况。\n"
            "只返回 JSON，不要添加任何 markdown 或 JSON 之外的文字。\n\n"
            f"总体契合度评分：{match.score or 0.0:.2f}\n"
            f"得分最高的维度：{top_factors or '暂无'}\n"
            f"用户A特质：{low_summary}\n"
            f"用户B特质：{high_summary}\n\n"
            "请生成：\n"
            '  "why_compatible"：1–2句中文，解释两人主要的契合之处\n'
            '  "growth_areas"：2–3条具体、可操作的中文建议，帮助这对用户更好地相处\n'
            '  "risk_flags"：0–2条中文，诚实指出潜在的摩擦点（如果评分 >= 0.85 则返回空列表）'
        )

        try:
            raw = await llm_service.structured_output(
                prompt=prompt,
                schema=_EXPLANATION_SCHEMA,
                max_tokens=500,
            )
            result = DecisionExplanation(
                why_compatible=str(raw.get("why_compatible", "")),
                growth_areas=list(raw.get("growth_areas", [])),
                risk_flags=list(raw.get("risk_flags", [])),
            )
        except Exception:
            logger.warning("decision_engine.explanation_failed match_id=%s", match.id)
            dim_labels = {
                "attachment": "依恋风格",
                "extroversion": "外向度",
                "communication": "沟通方式",
                "love_language": "爱的语言",
                "conflict": "冲突处理",
                "financial": "金钱观",
                "marriage_priority": "婚恋优先级",
                "lifestyle": "生活方式",
                "values": "价值观",
            }
            top_names = [
                dim_labels.get(name, name)
                for name, _ in top[:2]
                if isinstance(_, float)
            ]
            why = (
                f"两人契合度评分为 {match.score or 0.0:.2f}，"
                f"在{'、'.join(top_names) if top_names else '核心维度'}上表现出较强的匹配信号。"
            )
            growth = [
                "建议定期进行一对一的沟通，保持彼此的了解与同步。",
                "尽早坦诚讨论对未来家庭和财务规划的期待。",
            ]
            risks = []
            if (match.score or 0.0) < 0.7:
                risks.append(
                    "整体契合度偏低，建议在确定关系之前先充分了解彼此的期待。"
                )
            result = DecisionExplanation(
                why_compatible=why,
                growth_areas=growth,
                risk_flags=risks,
            )

        # M14: Cache for 1 hour to avoid repeated LLM calls.
        await cache_set_json(
            cache_key,
            result.model_dump(),
            ttl_seconds=60 * 60,
        )
        return result


decision_engine_service = DecisionEngineService()
