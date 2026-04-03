from collections.abc import AsyncGenerator
from typing import Annotated

from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from pydantic import ValidationError
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db.database import get_db_session
from app.schemas.user import (
    OnboardChatRequest,
    OnboardSessionHistoryItem,
    OnboardSessionResponse,
    UserOnboardRequest,
    UserOnboardResponse,
    UserProfilePatch,
    UserProfileResponse,
)
from app.services.onboard_chat_service import onboard_chat_service
from app.services.user_modeling import user_modeling_service
from app.utils.errors import raise_http_error

router = APIRouter(prefix="/user", tags=["user"])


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
      - {"type": "meta", "covered_topics": [...], "can_extract": bool, "phase": "...", "message_count": N}
      - {"type": "done"}
      - {"type": "error", "message": "..."}

    The `meta` event is sent once after the stream completes.
    Frontend should update canExtract from meta.can_extract.
    """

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
    # payload.user_id is kept for backward-compat schema but auth overrides it.
    # If a live chat session exists, prefer using its accumulated history over
    # the raw chat_history string (which may be empty/placeholder from the new UI).
    chat_history = payload.chat_history

    session = await onboard_chat_service.load_session(current_user_id)
    if session is not None and len(session.history) >= 2:
        session_history = session.format_history_for_extraction()
        # Prefer session history if it's longer (more content) than the submitted string
        if len(session_history) >= len(chat_history):
            chat_history = session_history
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

    return UserProfileResponse(
        id=user.id,
        nickname=user.nickname,
        gender=user.gender,
        age=user.age,
        location=user.location,
        onboarding_stage=user.onboarding_stage,
        traits=traits,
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

    return UserProfileResponse(
        id=user.id,
        nickname=user.nickname,
        gender=user.gender,
        age=user.age,
        location=user.location,
        onboarding_stage=user.onboarding_stage,
        traits=traits,
    )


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

    return UserProfileResponse(
        id=user.id,
        nickname=user.nickname,
        gender=user.gender,
        age=user.age,
        location=user.location,
        onboarding_stage=user.onboarding_stage,
        traits=traits,
    )
