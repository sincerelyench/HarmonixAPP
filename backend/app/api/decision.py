from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db.database import get_db_session
from app.schemas.decision import (
    DecisionAnalysisResponse,
    HeartbeatConfirmResponse,
)
from app.services.decision_engine import decision_engine_service
from app.utils.errors import raise_http_error

router = APIRouter(prefix="/decision", tags=["decision"])


@router.get("/{match_id}", response_model=DecisionAnalysisResponse)
async def get_decision_analysis(
    match_id: int,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> DecisionAnalysisResponse:
    try:
        return await decision_engine_service.analyze_match(
            db=db,
            match_id=match_id,
            requesting_user_id=current_user_id,
        )
    except PermissionError as exc:
        raise_http_error(
            status_code=403,
            code="DECISION_FORBIDDEN",
            message=str(exc),
        )
    except ValueError as exc:
        raise_http_error(
            status_code=404,
            code="DECISION_MATCH_NOT_FOUND",
            message=str(exc),
        )


@router.post("/{match_id}/heartbeat", response_model=HeartbeatConfirmResponse)
async def confirm_heartbeat(
    match_id: int,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> HeartbeatConfirmResponse:
    # H11: Verify the match is eligible before allowing the transition.
    try:
        analysis = await decision_engine_service.analyze_match(
            db=db,
            match_id=match_id,
            requesting_user_id=current_user_id,
        )
    except PermissionError as exc:
        raise_http_error(
            status_code=403,
            code="DECISION_FORBIDDEN",
            message=str(exc),
        )
    except ValueError as exc:
        raise_http_error(
            status_code=404,
            code="DECISION_MATCH_NOT_FOUND",
            message=str(exc),
        )

    if not analysis.eligible_for_heartbeat:
        raise_http_error(
            status_code=400,
            code="HEARTBEAT_NOT_ELIGIBLE",
            message="Match is not eligible for heartbeat",
            details=analysis.rule_checks,
        )

    try:
        return await decision_engine_service.confirm_heartbeat(
            db=db,
            match_id=match_id,
            user_id=current_user_id,
        )
    except ValueError as exc:
        raise_http_error(
            status_code=400,
            code="HEARTBEAT_CONFIRM_FAILED",
            message=str(exc),
        )
