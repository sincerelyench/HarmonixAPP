"""Deterministic match monetization (no LLM). Demo payment only."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.billing import MatchBillingMembership, MatchPhotoUnlock, MatchSlotPurchase
from app.schemas.billing import (
    BillingCatalogResponse,
    BillingPlanInfo,
    BillingStatusResponse,
    PlanCode,
)

PAYMENT_MODE = "demo"
PAYMENT_LABEL = "演示支付"
PRICE_GUARANTEE_3Y = 2000.0
PRICE_LIFETIME = 500.0
PRICE_PER_ACTION = 10.0

PLAN_META: dict[str, BillingPlanInfo] = {
    "guarantee_3y": BillingPlanInfo(
        code="guarantee_3y",
        price_yuan=PRICE_GUARANTEE_3Y,
        title="三年保障包",
        subtitle="一次付费，覆盖合拍看照片 / 看对象 / 增加对象；满三年仍未婚可申请全额退款（演示：待人工退款）。",
        refund_promise=True,
        covers_match_use=True,
    ),
    "lifetime": BillingPlanInfo(
        code="lifetime",
        price_yuan=PRICE_LIFETIME,
        title="永久会员",
        subtitle="一次付费，长期覆盖合拍看照片 / 看对象 / 增加对象。无退款承诺（不同于三年保障包）。",
        refund_promise=False,
        covers_match_use=True,
    ),
    "per_action": BillingPlanInfo(
        code="per_action",
        price_yuan=PRICE_PER_ACTION,
        title="按次付费",
        subtitle="每次 ¥10：解锁一位合拍对象照片，或增加一位合拍对象。有保障包/永久会员时无需按次付费。",
        refund_promise=False,
        covers_match_use=False,
    ),
}


def catalog() -> BillingCatalogResponse:
    return BillingCatalogResponse(
        currency="CNY",
        payment_mode=PAYMENT_MODE,
        payment_label=PAYMENT_LABEL,
        plans=[PLAN_META["guarantee_3y"], PLAN_META["lifetime"], PLAN_META["per_action"]],
        per_action_price_yuan=PRICE_PER_ACTION,
    )


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _is_membership_active(row: MatchBillingMembership, now: datetime | None = None) -> bool:
    ts = now or _now()
    if row.expires_at is None:
        return True
    expires = row.expires_at
    if expires.tzinfo is None:
        expires = expires.replace(tzinfo=timezone.utc)
    return expires > ts


class MatchBillingService:
    async def get_active_membership(
        self, db: AsyncSession, user_id: int
    ) -> MatchBillingMembership | None:
        rows = (
            await db.scalars(
                select(MatchBillingMembership)
                .where(MatchBillingMembership.user_id == user_id)
                .order_by(MatchBillingMembership.started_at.desc())
            )
        ).all()
        now = _now()
        # Prefer lifetime, then unexpired guarantee.
        lifetime = next((r for r in rows if r.plan_code == "lifetime"), None)
        if lifetime:
            return lifetime
        for row in rows:
            if row.plan_code == "guarantee_3y" and _is_membership_active(row, now):
                return row
        return None

    async def list_unlocked_candidate_ids(self, db: AsyncSession, user_id: int) -> list[int]:
        rows = (
            await db.scalars(
                select(MatchPhotoUnlock.candidate_user_id).where(MatchPhotoUnlock.user_id == user_id)
            )
        ).all()
        return [int(x) for x in rows]

    async def extra_match_slots(self, db: AsyncSession, user_id: int) -> int:
        total = await db.scalar(
            select(func.coalesce(func.sum(MatchSlotPurchase.slots_added), 0)).where(
                MatchSlotPurchase.user_id == user_id
            )
        )
        return int(total or 0)

    async def status(self, db: AsyncSession, user_id: int) -> BillingStatusResponse:
        membership = await self.get_active_membership(db, user_id)
        unlocked = await self.list_unlocked_candidate_ids(db, user_id)
        slots = await self.extra_match_slots(db, user_id)
        if membership is None:
            return BillingStatusResponse(
                has_active_coverage=False,
                unlocked_candidate_ids=unlocked,
                extra_match_slots=slots,
                notice="当前为按次模式：看照片 / 增加合拍对象每次 ¥10（演示支付）。",
            )
        meta = PLAN_META.get(membership.plan_code)
        return BillingStatusResponse(
            has_active_coverage=True,
            active_plan=membership.plan_code,  # type: ignore[arg-type]
            active_plan_title=meta.title if meta else membership.plan_code,
            refund_promise=bool(membership.refund_promise),
            refund_status=membership.refund_status,
            started_at=membership.started_at,
            expires_at=membership.expires_at,
            unlocked_candidate_ids=unlocked,
            extra_match_slots=slots,
            notice=(
                "三年保障包生效中：合拍看照片/增加对象已覆盖。"
                if membership.plan_code == "guarantee_3y"
                else "永久会员生效中：合拍看照片/增加对象已覆盖（无退款承诺）。"
            ),
        )

    async def photo_unlocked(
        self, db: AsyncSession, user_id: int, candidate_user_id: int
    ) -> bool:
        membership = await self.get_active_membership(db, user_id)
        if membership is not None:
            return True
        row = await db.scalar(
            select(MatchPhotoUnlock).where(
                MatchPhotoUnlock.user_id == user_id,
                MatchPhotoUnlock.candidate_user_id == candidate_user_id,
            )
        )
        return row is not None

    async def purchase_plan(
        self, db: AsyncSession, user_id: int, plan_code: PlanCode, *, confirm: bool
    ) -> BillingStatusResponse:
        if not confirm:
            raise ValueError("CONFIRM_REQUIRED")
        if plan_code not in {"guarantee_3y", "lifetime"}:
            raise ValueError("INVALID_PLAN")
        existing = await self.get_active_membership(db, user_id)
        if existing and existing.plan_code == "lifetime":
            return await self.status(db, user_id)
        if existing and existing.plan_code == plan_code and _is_membership_active(existing):
            return await self.status(db, user_id)

        now = _now()
        meta = PLAN_META[plan_code]
        expires = now + timedelta(days=365 * 3) if plan_code == "guarantee_3y" else None
        row = MatchBillingMembership(
            user_id=user_id,
            plan_code=plan_code,
            price_yuan=meta.price_yuan,
            payment_mode=PAYMENT_MODE,
            started_at=now,
            expires_at=expires,
            refund_promise=meta.refund_promise,
            refund_status="none",
            created_at=now,
        )
        db.add(row)
        await db.commit()
        return await self.status(db, user_id)

    async def unlock_photo(
        self, db: AsyncSession, user_id: int, candidate_user_id: int, *, confirm: bool
    ) -> tuple[BillingStatusResponse, bool, bool]:
        """Returns (status, already_covered, photo_unlocked)."""
        if await self.photo_unlocked(db, user_id, candidate_user_id):
            status = await self.status(db, user_id)
            return status, True, True
        if not confirm:
            raise ValueError("CONFIRM_REQUIRED")
        now = _now()
        db.add(
            MatchPhotoUnlock(
                user_id=user_id,
                candidate_user_id=candidate_user_id,
                price_yuan=PRICE_PER_ACTION,
                payment_mode=PAYMENT_MODE,
                unlocked_at=now,
            )
        )
        await db.commit()
        status = await self.status(db, user_id)
        return status, False, True

    async def add_match_slot(
        self, db: AsyncSession, user_id: int, *, confirm: bool
    ) -> tuple[BillingStatusResponse, bool, int]:
        membership = await self.get_active_membership(db, user_id)
        if membership is not None:
            status = await self.status(db, user_id)
            return status, True, status.extra_match_slots
        if not confirm:
            raise ValueError("CONFIRM_REQUIRED")
        now = _now()
        db.add(
            MatchSlotPurchase(
                user_id=user_id,
                slots_added=1,
                price_yuan=PRICE_PER_ACTION,
                payment_mode=PAYMENT_MODE,
                created_at=now,
            )
        )
        await db.commit()
        status = await self.status(db, user_id)
        return status, False, status.extra_match_slots


match_billing_service = MatchBillingService()
