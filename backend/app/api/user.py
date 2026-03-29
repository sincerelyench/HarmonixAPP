from fastapi import APIRouter, Depends
from pydantic import ValidationError
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.database import get_db_session
from app.schemas.user import (
    UserOnboardRequest,
    UserOnboardResponse,
    UserProfilePatch,
    UserProfileResponse,
)
from app.services.user_modeling import user_modeling_service
from app.utils.errors import raise_http_error

router = APIRouter(prefix="/user", tags=["user"])


@router.post("/onboard", response_model=UserOnboardResponse)
async def onboard_user(
    payload: UserOnboardRequest, db: AsyncSession = Depends(get_db_session)
) -> UserOnboardResponse:
    try:
        traits = await user_modeling_service.run_onboarding(
            db=db,
            user_id=payload.user_id,
            chat_history=payload.chat_history,
        )
    except ValidationError as exc:
        raise_http_error(
            status_code=422,
            code="USER_ONBOARD_VALIDATION_FAILED",
            message="Trait extraction output did not match schema",
            details=exc.errors(),
        )
    except ValueError as exc:
        raise_http_error(
            status_code=503,
            code="USER_ONBOARD_AI_UNAVAILABLE",
            message="AI 正在忙，请稍后重试",
            details={"reason": str(exc)},
        )

    return UserOnboardResponse(
        user_id=payload.user_id,
        onboarding_stage="active",
        traits=traits,
    )


@router.get("/{user_id}", response_model=UserProfileResponse)
async def get_user(
    user_id: int, db: AsyncSession = Depends(get_db_session)
) -> UserProfileResponse:
    try:
        user, traits = await user_modeling_service.get_user_profile(
            db=db, user_id=user_id
        )
    except ValueError as exc:
        raise_http_error(
            status_code=404,
            code="USER_NOT_FOUND",
            message=str(exc),
        )

    return UserProfileResponse(
        id=user.id,
        nickname=user.nickname,
        gender=user.gender,
        age=user.age,
        location=user.location,
        onboarding_stage=user.onboarding_stage,
        traits=traits,
    )


@router.patch("/{user_id}", response_model=UserProfileResponse)
async def patch_user(
    user_id: int,
    payload: UserProfilePatch,
    db: AsyncSession = Depends(get_db_session),
) -> UserProfileResponse:
    try:
        user = await user_modeling_service.patch_user_profile(
            db=db, user_id=user_id, payload=payload.model_dump(exclude_none=True)
        )
        _, traits = await user_modeling_service.get_user_profile(db=db, user_id=user_id)
    except ValueError as exc:
        raise_http_error(
            status_code=404,
            code="USER_PATCH_FAILED",
            message=str(exc),
        )

    return UserProfileResponse(
        id=user.id,
        nickname=user.nickname,
        gender=user.gender,
        age=user.age,
        location=user.location,
        onboarding_stage=user.onboarding_stage,
        traits=traits,
    )
