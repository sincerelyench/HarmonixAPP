from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.database import get_db_session
from app.schemas.match import (
    MatchConfirmRequest,
    MatchConfirmResponse,
    MatchListResponse,
    ReceivedInterestsResponse,
)
from app.services.match_engine import match_engine_service
from app.utils.errors import raise_http_error

router = APIRouter(prefix="/match", tags=["match"])


@router.get("/{user_id}/received-interests", response_model=ReceivedInterestsResponse)
async def get_received_interests(
    user_id: int, db: AsyncSession = Depends(get_db_session)
) -> ReceivedInterestsResponse:
    """Return matches where the other party has already confirmed interest in this user."""
    try:
        received = await match_engine_service.get_received_interests(db=db, user_id=user_id)
    except ValueError as exc:
        raise_http_error(
            status_code=404,
            code="USER_NOT_FOUND",
            message=str(exc),
        )
    return ReceivedInterestsResponse(user_id=user_id, received=received)


@router.get("/{user_id}", response_model=MatchListResponse)
async def get_matches(
    user_id: int, db: AsyncSession = Depends(get_db_session)
) -> MatchListResponse:
    try:
        matches = await match_engine_service.get_matches(db=db, user_id=user_id)
    except ValueError as exc:
        raise_http_error(
            status_code=404,
            code="MATCHES_NOT_FOUND",
            message=str(exc),
        )

    return MatchListResponse(user_id=user_id, matches=matches)


@router.post("/{match_id}/confirm", response_model=MatchConfirmResponse)
async def confirm_match(
    match_id: int,
    payload: MatchConfirmRequest,
    db: AsyncSession = Depends(get_db_session),
) -> MatchConfirmResponse:
    try:
        status = await match_engine_service.confirm_interest(
            db=db, match_id=match_id, user_id=payload.user_id
        )
    except ValueError as exc:
        raise_http_error(
            status_code=400,
            code="MATCH_CONFIRM_FAILED",
            message=str(exc),
        )
    return MatchConfirmResponse(match_id=match_id, status=status)
