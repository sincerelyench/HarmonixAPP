from collections.abc import AsyncGenerator
from typing import Annotated

from fastapi import APIRouter, Depends, File, UploadFile, status
from fastapi.responses import StreamingResponse
from pydantic import ValidationError
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db.database import get_db_session
from app.models.user import User
from app.schemas.user import (
    AvatarUploadResponse,
    OnboardChatRequest,
    OnboardInsightItem,
    OnboardSessionHistoryItem,
    OnboardSessionResponse,
    RelationshipProfilePatch,
    RelationshipProfileResponse,
    UserOnboardRequest,
    UserOnboardResponse,
    UserProfilePatch,
    UserProfileResponse,
    UserSettingsPatch,
    UserSettingsResponse,
)
from app.schemas.user import UserTraitItem
from app.services.onboard_chat_service import onboard_chat_service
from app.services.personality_portrait import load_personality_portrait
from app.services.relationship_profile_service import relationship_profile_service
from app.services.user_modeling import user_modeling_service
from app.services.user_settings_service import user_settings_service
from app.services.verification_service import verification_service
from app.utils.errors import raise_http_error

router = APIRouter(prefix="/user", tags=["user"])

# H5: image avatars capped to keep object storage tidy and uploads fast.
_MAX_AVATAR_BYTES = 5 * 1024 * 1024  # 5 MB
_ALLOWED_AVATAR_TYPES = {"image/jpeg", "image/png", "image/heic", "image/webp"}


def _build_profile_response(
    user: User,
    traits: list[UserTraitItem],
    personality_portrait: str | None = None,
) -> UserProfileResponse:
    return UserProfileResponse(
        id=user.id,
        nickname=user.nickname,
        gender=user.gender,
        age=user.age,
        location=user.location,
        occupation=user.occupation,
        avatar_url=user.avatar_url,
        verification_status=user.verification_status or "unverified",
        onboarding_stage=user.onboarding_stage,
        traits=traits,
        personality_portrait=personality_portrait,
    )


async def _profile_with_portrait(
    db: AsyncSession, user: User, traits: list[UserTraitItem]
) -> UserProfileResponse:
    portrait = await load_personality_portrait(db, user.id)
    return _build_profile_response(user, traits, portrait)


# ── Counsellor-paced live chat endpoints ─────────────────────────────────────

@router.get("/onboard-session", response_model=OnboardSessionResponse)
async def get_onboard_session(
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> OnboardSessionResponse:
    """
    Get or create an onboarding chat session.
    - If no session exists: creates one, generates a personalized opening message (LLM call).
    - If session exists (Redis TTL 24h): returns last AI message and current state.
    Frontend should call this on mount, before showing the chat UI.
    """
    try:
        session, opening_message = await onboard_chat_service.get_or_create_session(
            user_id=current_user_id, db=db
        )
    except Exception as exc:
        raise_http_error(
            status_code=503,
            code="ONBOARD_SESSION_UNAVAILABLE",
            message="无法创建对话，请稍后重试",
            details={"reason": str(exc)},
        )

    return OnboardSessionResponse(
        session_id=session.session_id,
        opening_message=opening_message,
        covered_topics=session.covered_topics,
        can_extract=session.can_extract,
        phase=session.phase,
        message_count=session.message_count,
        insights=[
            OnboardInsightItem(
                topic=item["topic"],
                dimension=item["dimension"],
                text=item["text"],
            )
            for item in getattr(session, "insights", [])
            if isinstance(item, dict)
            and all(key in item for key in ("topic", "dimension", "text"))
        ],
        history=[
            OnboardSessionHistoryItem(role=m["role"], content=m["content"])
            for m in session.history
        ],
    )


@router.post("/onboard-chat")
async def onboard_chat(
    payload: OnboardChatRequest,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> StreamingResponse:
    """
    Send a message in the onboarding chat session.
    Returns a Server-Sent Events (SSE) stream.

    SSE event types:
      - {"type": "delta", "text": "..."}   — incremental AI text
      - {"type": "meta", "covered_topics": [...], "insights": [...], "can_extract": bool, "phase": "...", "message_count": N}
      - {"type": "done"}
      - {"type": "error", "message": "..."}

    The `meta` event is sent once after the stream completes.
    Frontend should update canExtract from meta.can_extract.
    """
    from app.utils.rate_limit import allow_request, hour_bucket

    allowed, _remaining = await allow_request(
        f"chat:{current_user_id}:{hour_bucket()}",
        limit=60,
        window_seconds=3600,
    )
    if not allowed:
        raise_http_error(
            status_code=429,
            code="RATE_LIMIT_CHAT",
            message="对话太频繁了，请稍后再试（每小时最多 60 次）",
        )

    async def _generate() -> AsyncGenerator[str, None]:
        gen = await onboard_chat_service.stream_chat_turn(
            user_id=current_user_id,
            user_message=payload.message,
            session_id=payload.session_id,
            db=db,
        )
        async for chunk in gen:
            yield chunk

    return StreamingResponse(
        _generate(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )


# ── Trait extraction (existing, unchanged) ────────────────────────────────────

@router.post("/onboard", response_model=UserOnboardResponse)
async def onboard_user(
    payload: UserOnboardRequest,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> UserOnboardResponse:
    from app.utils.rate_limit import allow_request, day_bucket

    allowed, _remaining = await allow_request(
        f"onboard:{current_user_id}:{day_bucket()}",
        limit=10,
        window_seconds=86400,
    )
    if not allowed:
        raise_http_error(
            status_code=429,
            code="RATE_LIMIT_ONBOARD",
            message="今日特质提炼次数已达上限（每天最多 10 次），请明天再试",
        )

    chat_history = payload.chat_history

    canonical_or_runtime = await onboard_chat_service.load_history_for_extraction(
        user_id=current_user_id,
        db=db,
    )
    if canonical_or_runtime and len(canonical_or_runtime) >= len(chat_history):
        chat_history = canonical_or_runtime
    elif len(chat_history.strip()) < 20:
        raise_http_error(
            status_code=422,
            code="USER_ONBOARD_VALIDATION_FAILED",
            message="对话内容不足，请先进行更多对话再提炼",
        )

    try:
        traits = await user_modeling_service.run_onboarding(
            db=db,
            user_id=current_user_id,
            chat_history=chat_history,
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

    response = UserOnboardResponse(
        user_id=current_user_id,
        onboarding_stage="active",
        traits=traits,
    )
    # Clean up the live-chat session now that traits are extracted
    await onboard_chat_service.delete_session(current_user_id)
    return response


@router.get("/me", response_model=UserProfileResponse)
async def get_current_user_profile(
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> UserProfileResponse:
    try:
        user, traits = await user_modeling_service.get_user_profile(
            db=db, user_id=current_user_id
        )
    except ValueError as exc:
        raise_http_error(
            status_code=404,
            code="USER_NOT_FOUND",
            message=str(exc),
        )

    return await _profile_with_portrait(db, user, traits)


@router.post("/avatar", response_model=AvatarUploadResponse)
async def upload_avatar(
    current_user_id: Annotated[int, Depends(get_current_user)],
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db_session),
) -> AvatarUploadResponse:
    content_type = file.content_type or "application/octet-stream"
    if content_type not in _ALLOWED_AVATAR_TYPES:
        raise_http_error(
            status_code=415,
            code="AVATAR_UNSUPPORTED_TYPE",
            message="头像仅支持 JPEG / PNG / HEIC / WebP 图片",
        )

    payload = await file.read(_MAX_AVATAR_BYTES + 1)
    if len(payload) > _MAX_AVATAR_BYTES:
        raise_http_error(
            status_code=413,
            code="AVATAR_FILE_TOO_LARGE",
            message=f"头像过大，最大支持 {_MAX_AVATAR_BYTES // (1024 * 1024)} MB",
        )
    if not payload:
        raise_http_error(
            status_code=400,
            code="AVATAR_FILE_EMPTY",
            message="上传的头像文件为空",
        )

    try:
        avatar_url = await verification_service.upload_avatar(
            db=db,
            user_id=current_user_id,
            filename=file.filename or "avatar.jpg",
            content_type=content_type,
            payload=payload,
        )
    except ValueError as exc:
        raise_http_error(
            status_code=400,
            code="AVATAR_UPLOAD_FAILED",
            message=str(exc),
        )

    return AvatarUploadResponse(avatar_url=avatar_url)


@router.get("/relationship-profile", response_model=RelationshipProfileResponse)
async def get_relationship_profile(
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> RelationshipProfileResponse:
    try:
        return await relationship_profile_service.get_profile(db=db, user_id=current_user_id)
    except ValueError as exc:
        raise_http_error(
            status_code=404,
            code="RELATIONSHIP_PROFILE_NOT_FOUND",
            message=str(exc),
        )


@router.patch("/relationship-profile", response_model=RelationshipProfileResponse)
async def patch_relationship_profile(
    payload: RelationshipProfilePatch,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> RelationshipProfileResponse:
    try:
        return await relationship_profile_service.patch_profile(
            db=db,
            user_id=current_user_id,
            payload=payload.model_dump(exclude_unset=True, exclude_none=True),
        )
    except ValueError as exc:
        raise_http_error(
            status_code=404,
            code="RELATIONSHIP_PROFILE_PATCH_FAILED",
            message=str(exc),
        )


@router.get("/settings", response_model=UserSettingsResponse)
async def get_user_settings(
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> UserSettingsResponse:
    try:
        return await user_settings_service.get_settings(db=db, user_id=current_user_id)
    except ValueError as exc:
        raise_http_error(
            status_code=404,
            code="USER_NOT_FOUND",
            message=str(exc),
        )


@router.patch("/settings", response_model=UserSettingsResponse)
async def patch_user_settings(
    payload: UserSettingsPatch,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> UserSettingsResponse:
    try:
        return await user_settings_service.patch_settings(
            db=db,
            user_id=current_user_id,
            payload=payload.model_dump(exclude_unset=True),
        )
    except ValueError as exc:
        raise_http_error(
            status_code=404,
            code="USER_NOT_FOUND",
            message=str(exc),
        )


@router.delete("/me", status_code=status.HTTP_204_NO_CONTENT)
async def delete_current_user(
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> None:
    """Permanently delete the current user's account and all associated data."""
    try:
        await user_modeling_service.delete_user(db=db, user_id=current_user_id)
    except ValueError as exc:
        raise_http_error(
            status_code=404,
            code="USER_NOT_FOUND",
            message=str(exc),
        )


@router.get("/{user_id}", response_model=UserProfileResponse)
async def get_user(
    user_id: int,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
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

    return await _profile_with_portrait(db, user, traits)


@router.patch("/me", response_model=UserProfileResponse)
async def patch_current_user(
    payload: UserProfilePatch,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> UserProfileResponse:
    try:
        user = await user_modeling_service.patch_user_profile(
            db=db, user_id=current_user_id, payload=payload.model_dump(exclude_none=True)
        )
        _, traits = await user_modeling_service.get_user_profile(db=db, user_id=current_user_id)
    except ValueError as exc:
        raise_http_error(
            status_code=404,
            code="USER_PATCH_FAILED",
            message=str(exc),
        )

    return await _profile_with_portrait(db, user, traits)


@router.patch("/{user_id}", response_model=UserProfileResponse)
async def patch_user(
    user_id: int,
    payload: UserProfilePatch,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> UserProfileResponse:
    if user_id != current_user_id:
        raise_http_error(
            status_code=403,
            code="USER_PATCH_FORBIDDEN",
            message="Cannot modify another user's profile",
        )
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

    return await _profile_with_portrait(db, user, traits)
