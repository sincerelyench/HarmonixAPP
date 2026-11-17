from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db.database import get_db_session
from app.schemas.billing import (
    BillingCatalogResponse,
    BillingStatusResponse,
    PerActionPurchaseRequest,
    PerActionPurchaseResponse,
    PurchasePlanRequest,
    PurchasePlanResponse,
)
from app.services.match_billing_service import (
    PAYMENT_LABEL,
    PAYMENT_MODE,
    catalog,
    match_billing_service,
)
from app.utils.errors import raise_http_error

router = APIRouter(prefix="/match/billing", tags=["match-billing"])


@router.get("/catalog", response_model=BillingCatalogResponse)
async def get_billing_catalog(
    current_user_id: Annotated[int, Depends(get_current_user)],
) -> BillingCatalogResponse:
    _ = current_user_id
    return catalog()


@router.get("/status", response_model=BillingStatusResponse)
async def get_billing_status(
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> BillingStatusResponse:
    return await match_billing_service.status(db, current_user_id)


@router.post("/purchase-plan", response_model=PurchasePlanResponse)
async def purchase_plan(
    payload: PurchasePlanRequest,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> PurchasePlanResponse:
    try:
        status = await match_billing_service.purchase_plan(
            db, current_user_id, payload.plan_code, confirm=payload.confirm
        )
    except ValueError as exc:
        code = str(exc)
        if code == "CONFIRM_REQUIRED":
            raise_http_error(
                status_code=400,
                code="CONFIRM_REQUIRED",
                message="请确认演示支付后再购买",
            )
        raise_http_error(status_code=400, code="INVALID_PLAN", message="无效的套餐")
    meta_notice = {
        "guarantee_3y": "演示支付成功：三年保障包已生效（含退款承诺说明，非自动退款）。",
        "lifetime": "演示支付成功：永久会员已生效（无退款承诺）。",
    }[payload.plan_code]
    return PurchasePlanResponse(
        ok=True,
        payment_mode=PAYMENT_MODE,
        payment_label=PAYMENT_LABEL,
        status=status,
        notice=meta_notice,
    )


@router.post("/purchase-action", response_model=PerActionPurchaseResponse)
async def purchase_action(
    payload: PerActionPurchaseRequest,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> PerActionPurchaseResponse:
    try:
        if payload.action == "unlock_photo":
            candidate_id = payload.candidate_user_id
            if candidate_id is None:
                raise_http_error(
                    status_code=400,
                    code="CANDIDATE_REQUIRED",
                    message="解锁照片需要 candidate_user_id",
                )
            status, already, unlocked = await match_billing_service.unlock_photo(
                db,
                current_user_id,
                candidate_id,
                confirm=payload.confirm,
            )
            return PerActionPurchaseResponse(
                ok=True,
                payment_mode=PAYMENT_MODE,
                payment_label=PAYMENT_LABEL,
                action=payload.action,
                already_covered=already,
                photo_unlocked=unlocked,
                status=status,
                notice=(
                    "已由保障包/永久会员覆盖，无需按次付费。"
                    if already and status.has_active_coverage
                    else (
                        "该对象照片此前已解锁。"
                        if already
                        else "演示支付成功：已解锁该合拍对象照片。"
                    )
                ),
            )
        status, already, slots = await match_billing_service.add_match_slot(
            db, current_user_id, confirm=payload.confirm
        )
        return PerActionPurchaseResponse(
            ok=True,
            payment_mode=PAYMENT_MODE,
            payment_label=PAYMENT_LABEL,
            action=payload.action,
            already_covered=already,
            extra_match_slots=slots,
            status=status,
            notice=(
                "已由保障包/永久会员覆盖，可直接增加合拍对象。"
                if already
                else "演示支付成功：已增加 1 个合拍对象名额。"
            ),
        )
    except ValueError as exc:
        if str(exc) == "CONFIRM_REQUIRED":
            raise_http_error(
                status_code=400,
                code="CONFIRM_REQUIRED",
                message="请确认演示支付后再继续",
            )
        raise_http_error(status_code=400, code="BILLING_ERROR", message=str(exc))
