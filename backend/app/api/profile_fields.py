"""V1.1 onboarding field-level profile coverage API."""

from __future__ import annotations

from typing import Annotated, NoReturn

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db.database import get_db_session
from app.schemas.profile_field import (
    ConsentResponse,
    ConsentUpdateRequest,
    CoverageMatrixResponse,
    EntryTopicsResponse,
    FieldUpdateRequest,
    MatchableFieldsResponse,
    ProfileTurnRequest,
    ProfileTurnResponse,
)
from app.services.profile_field_service import profile_field_service
from app.services.profile_fields import (
    ProfileFieldValidationError,
    get_field_meta,
    list_entry_topics,
)
from app.services.profile_turn_service import profile_turn_service
from app.utils.errors import raise_http_error

router = APIRouter(prefix="/profile-fields", tags=["profile-fields"])


class RevokeRequest(BaseModel):
    scopes: list[str] | None = None


def _validation_error(exc: Exception) -> NoReturn:
    raise_http_error(
        status_code=422,
        code="PROFILE_FIELD_VALIDATION_FAILED",
        message=str(exc),
    )


@router.get("", response_model=CoverageMatrixResponse)
async def get_profile_field_matrix(
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
    entry_key: str | None = Query(default=None),
) -> CoverageMatrixResponse:
    data = await profile_field_service.get_matrix(db, current_user_id, entry_key=entry_key)
    return CoverageMatrixResponse(**data)


@router.get("/entry-topics", response_model=EntryTopicsResponse)
async def get_entry_topics(
    _current_user_id: Annotated[int, Depends(get_current_user)],
) -> EntryTopicsResponse:
    return EntryTopicsResponse(entry_topics=list_entry_topics())


@router.get("/matchable", response_model=MatchableFieldsResponse)
async def get_matchable_fields(
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> MatchableFieldsResponse:
    data = await profile_field_service.get_matchable_context(db, current_user_id)
    return MatchableFieldsResponse(**data)


@router.get("/consent", response_model=ConsentResponse)
async def get_profile_consent(
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> ConsentResponse:
    data = await profile_field_service.get_consent(db, current_user_id)
    return ConsentResponse(**data)


@router.post("/consent", response_model=ConsentResponse)
async def update_profile_consent(
    payload: ConsentUpdateRequest,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> ConsentResponse:
    try:
        data = await profile_field_service.update_consent(db, current_user_id, payload)
    except ProfileFieldValidationError as exc:
        _validation_error(exc)
    return ConsentResponse(**data)


@router.post("/consent/revoke", response_model=ConsentResponse)
async def revoke_profile_consent(
    payload: RevokeRequest,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> ConsentResponse:
    try:
        data = await profile_field_service.revoke_scopes(db, current_user_id, payload.scopes)
    except ProfileFieldValidationError as exc:
        _validation_error(exc)
    return ConsentResponse(**data)


@router.delete("")
async def delete_all_profile_fields(
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> dict:
    return await profile_field_service.delete_all(db, current_user_id)


@router.get("/events")
async def list_profile_field_events(
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
    field_key: str | None = Query(default=None),
) -> dict:
    if field_key:
        try:
            get_field_meta(field_key)
        except ProfileFieldValidationError as exc:
            _validation_error(exc)
    events = await profile_field_service.list_events(db, current_user_id, field_key=field_key)
    return {"events": events}


@router.post("/turn", response_model=ProfileTurnResponse)
async def process_profile_turn(
    payload: ProfileTurnRequest,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> ProfileTurnResponse:
    try:
        return await profile_turn_service.process_turn(db, current_user_id, payload)
    except ProfileFieldValidationError as exc:
        _validation_error(exc)
    except ValueError as exc:
        _validation_error(exc)


@router.patch("/{field_key}")
async def update_profile_field(
    field_key: str,
    payload: FieldUpdateRequest,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> dict:
    try:
        return await profile_field_service.update_field(
            db, current_user_id, field_key, payload
        )
    except ProfileFieldValidationError as exc:
        _validation_error(exc)
    except ValueError as exc:
        _validation_error(exc)


@router.delete("/{field_key}")
async def delete_profile_field(
    field_key: str,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> dict:
    try:
        return await profile_field_service.update_field(
            db,
            current_user_id,
            field_key,
            FieldUpdateRequest(action="delete"),
        )
    except ProfileFieldValidationError as exc:
        _validation_error(exc)
