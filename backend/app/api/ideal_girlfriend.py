"""AI Tab mode: virtual ideal partner (mode key ideal_girlfriend; copy by gender)."""

from typing import Annotated

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db.database import get_db_session
from app.schemas.ideal_girlfriend import (
    IdealGirlfriendChatRequest,
    IdealGirlfriendPhotoResponse,
    IdealGirlfriendProfilePut,
    IdealGirlfriendProfileResponse,
    IdealGirlfriendSessionResponse,
)
from app.services.ideal_girlfriend_service import (
    SUGGESTED_PERSONALITY_TAGS,
    ideal_girlfriend_service,
    opening_message_from_history,
)
from app.services.verification_service import verification_service
from app.utils.errors import raise_http_error
from app.utils.logging import get_logger

router = APIRouter(prefix="/ideal-girlfriend", tags=["ideal-girlfriend"])
logger = get_logger(__name__)

_MAX_PHOTO_BYTES = 10 * 1024 * 1024
_ALLOWED_MIME = frozenset(
    {"image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"}
)


class SuggestedTagsResponse(BaseModel):
    tags: list[str] = Field(default_factory=list)


def _session_not_found() -> HTTPException:
    return HTTPException(
        status_code=404,
        detail={"code": "IDEAL_GF_SESSION_NOT_FOUND", "message": "理想对象会话不存在"},
    )


@router.get("/personality-tags", response_model=SuggestedTagsResponse)
async def list_personality_tags() -> SuggestedTagsResponse:
    return SuggestedTagsResponse(tags=list(SUGGESTED_PERSONALITY_TAGS))


@router.get("/profile", response_model=IdealGirlfriendProfileResponse)
async def get_profile(
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> IdealGirlfriendProfileResponse:
    try:
        return await ideal_girlfriend_service.get_profile(db, current_user_id)
    except ValueError as exc:
        if str(exc) == "USER_NOT_FOUND":
            raise_http_error(status_code=404, code="USER_NOT_FOUND", message="用户不存在")
        raise


@router.put("/profile", response_model=IdealGirlfriendProfileResponse)
async def put_profile(
    payload: IdealGirlfriendProfilePut,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> IdealGirlfriendProfileResponse:
    try:
        return await ideal_girlfriend_service.upsert_profile(
            db,
            current_user_id,
            description=payload.description,
            personality_tags=payload.personality_tags,
            personality_text=payload.personality_text,
            photo_url=payload.photo_url,
            clear_photo=payload.photo_url == "",
            apply_portrait=payload.apply_portrait,
        )
    except ValueError as exc:
        if str(exc) == "USER_NOT_FOUND":
            raise_http_error(status_code=404, code="USER_NOT_FOUND", message="用户不存在")
        if str(exc) == "IDEAL_GF_PORTRAIT_INSUFFICIENT":
            raise_http_error(
                status_code=400,
                code="IDEAL_GF_PORTRAIT_INSUFFICIENT",
                message="沟通画像或理想对象偏好/优先级不足，无法应用画像性格。请先完善档案。",
            )
        raise


@router.post("/photo", response_model=IdealGirlfriendPhotoResponse)
async def upload_photo(
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_session)],
    file: UploadFile = File(...),
) -> IdealGirlfriendPhotoResponse:
    content_type = (file.content_type or "application/octet-stream").split(";")[0].strip().lower()
    if content_type not in _ALLOWED_MIME:
        raise_http_error(
            status_code=415,
            code="IDEAL_GF_PHOTO_UNSUPPORTED_TYPE",
            message="照片仅支持 JPEG / PNG / HEIC / WebP",
        )
    payload = await file.read(_MAX_PHOTO_BYTES + 1)
    if len(payload) > _MAX_PHOTO_BYTES:
        raise_http_error(
            status_code=413,
            code="IDEAL_GF_PHOTO_TOO_LARGE",
            message=f"照片过大，最大支持 {_MAX_PHOTO_BYTES // (1024 * 1024)} MB",
        )
    if not payload:
        raise_http_error(
            status_code=400,
            code="IDEAL_GF_PHOTO_EMPTY",
            message="上传的照片文件为空",
        )
    try:
        photo_url = await verification_service.upload_public_image(
            user_id=current_user_id,
            folder="ideal_girlfriend",
            filename=file.filename or "ideal.jpg",
            content_type=content_type,
            payload=payload,
        )
        profile = await ideal_girlfriend_service.set_photo_url(db, current_user_id, photo_url)
    except ValueError as exc:
        raise_http_error(
            status_code=400,
            code="IDEAL_GF_PHOTO_UPLOAD_FAILED",
            message=str(exc) or "照片上传失败",
        )
    return IdealGirlfriendPhotoResponse(photo_url=photo_url, profile=profile)


@router.delete("/photo", response_model=IdealGirlfriendProfileResponse)
async def delete_photo(
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> IdealGirlfriendProfileResponse:
    """Clear the virtual persona reference photo (profile row only; object may remain)."""
    try:
        profile = await ideal_girlfriend_service.get_profile(db, current_user_id)
        return await ideal_girlfriend_service.upsert_profile(
            db,
            current_user_id,
            description=profile.description,
            personality_tags=profile.personality_tags,
            personality_text=profile.personality_text,
            clear_photo=True,
        )
    except ValueError as exc:
        if str(exc) == "USER_NOT_FOUND":
            raise_http_error(status_code=404, code="USER_NOT_FOUND", message="用户不存在")
        raise


@router.get("/session", response_model=IdealGirlfriendSessionResponse)
async def get_or_create_session(
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_session)],
    session_id: str | None = None,
) -> IdealGirlfriendSessionResponse:
    try:
        profile = await ideal_girlfriend_service.get_profile(db, current_user_id)
        gender = await ideal_girlfriend_service.get_user_gender(db, current_user_id)
        session = await ideal_girlfriend_service.get_or_create_with_opening(
            user_id=current_user_id,
            session_id=session_id,
            profile=profile,
            gender=gender,
        )
    except ValueError as exc:
        if str(exc) == "IDEAL_GF_SESSION_NOT_FOUND":
            raise _session_not_found() from exc
        if str(exc) == "USER_NOT_FOUND":
            raise_http_error(status_code=404, code="USER_NOT_FOUND", message="用户不存在")
        raise
    return IdealGirlfriendSessionResponse(
        session_id=session.session_id,
        message_count=session.message_count,
        history=session.history,
        opening_message=opening_message_from_history(session.history),
        profile_ready=profile.ready,
        photo_url=profile.photo_url,
    )


@router.post("/chat")
async def ideal_girlfriend_chat(
    payload: IdealGirlfriendChatRequest,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> StreamingResponse:
    if not payload.message.strip():
        raise HTTPException(
            status_code=422,
            detail={"code": "EMPTY_MESSAGE", "message": "消息不能为空"},
        )
    if payload.session_id:
        existing = await ideal_girlfriend_service.get_session(payload.session_id)
        if existing is not None and existing.user_id != current_user_id:
            raise _session_not_found()

    generator = ideal_girlfriend_service.stream_chat_turn(
        user_id=current_user_id,
        user_message=payload.message.strip(),
        session_id=payload.session_id,
        db=db,
    )
    return StreamingResponse(
        generator,
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
