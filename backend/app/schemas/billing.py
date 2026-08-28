from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


PlanCode = Literal["guarantee_3y", "lifetime"]
ActionCode = Literal["unlock_photo", "add_match_slot"]


class BillingPlanInfo(BaseModel):
    code: PlanCode | Literal["per_action"]
    price_yuan: float
    title: str
    subtitle: str
    refund_promise: bool = False
    covers_match_use: bool = False


class BillingCatalogResponse(BaseModel):
    currency: str = "CNY"
    payment_mode: str = "demo"
    payment_label: str = "演示支付"
    plans: list[BillingPlanInfo]
    per_action_price_yuan: float = 10.0


class BillingStatusResponse(BaseModel):
    currency: str = "CNY"
    payment_mode: str = "demo"
    payment_label: str = "演示支付"
    per_action_price_yuan: float = 10.0
    has_active_coverage: bool
    active_plan: PlanCode | None = None
    active_plan_title: str | None = None
    refund_promise: bool = False
    refund_status: str = "none"
    started_at: datetime | None = None
    expires_at: datetime | None = None
    unlocked_candidate_ids: list[int] = Field(default_factory=list)
    extra_match_slots: int = 0
    notice: str | None = None


class PurchasePlanRequest(BaseModel):
    plan_code: PlanCode
    confirm: bool = False


class PurchasePlanResponse(BaseModel):
    ok: bool
    payment_mode: str = "demo"
    payment_label: str = "演示支付"
    status: BillingStatusResponse
    notice: str


class PerActionPurchaseRequest(BaseModel):
    action: ActionCode
    confirm: bool = False
    candidate_user_id: int | None = None


class PerActionPurchaseResponse(BaseModel):
    ok: bool
    payment_mode: str = "demo"
    payment_label: str = "演示支付"
    action: ActionCode
    already_covered: bool = False
    photo_unlocked: bool | None = None
    extra_match_slots: int | None = None
    status: BillingStatusResponse
    notice: str
