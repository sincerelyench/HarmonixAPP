from typing import Annotated, cast

from fastapi import APIRouter, Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db.database import get_db_session
from app.schemas.match import (
    HarmonyChatMessageItem,
    HarmonyChatMessageListResponse,
    HarmonyChatSendRequest,
    HarmonyChatStateResponse,
    MatchConfirmResponse,
    MatchDeclineResponse,
    MatchEmptyInsightResponse,
    MatchFeedbackRequest,
    MatchFeedbackResponse,
    MatchListResponse,
    MatchPreferencesPatch,
    MatchPreferencesResponse,
    MatchPriorityRequest,
    MatchPriorityResponse,
    MatchRequestVerificationResponse,
    ExpressedInterestsResponse,
    ReceivedInterestsResponse,
)
from app.schemas.match import FeedbackTagsResponse
from app.services.harmony_chat_service import harmony_chat_service
from app.services.match_engine import match_engine_service
from app.services.match_preferences_service import match_preferences_service
from app.utils.errors import raise_http_error

router = APIRouter(prefix="/match", tags=["match"])

# Canonical feedback reasons shown to users when they pass on a candidate.
# Centralised here so the client renders a consistent, server-owned list.
FEEDBACK_TAGS: list[str] = [
    "性格不符",
    "距离太远",
    "年龄差距大",
    "价值观不同",
    "兴趣爱好差异",
    "外貌不符合偏好",
    "生活方式不同",
    "暂时不想恋爱",
]


@router.get("/feedback-tags", response_model=FeedbackTagsResponse)
async def get_feedback_tags(
    current_user_id: Annotated[int, Depends(get_current_user)],
) -> FeedbackTagsResponse:
    """Return the canonical list of feedback reasons for passing on a candidate."""
    return FeedbackTagsResponse(tags=FEEDBACK_TAGS)


@router.get("/received-interests", response_model=ReceivedInterestsResponse)
async def get_received_interests(
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> ReceivedInterestsResponse:
    """Return matches where the other party has already confirmed interest in this user."""
    try:
        received = await match_engine_service.get_received_interests(
            db=db, user_id=current_user_id
        )
    except ValueError as exc:
        raise_http_error(
            status_code=404,
            code="USER_NOT_FOUND",
            message=str(exc),
        )
    return ReceivedInterestsResponse(user_id=current_user_id, received=received)


@router.get("/expressed-interests", response_model=ExpressedInterestsResponse)
async def get_expressed_interests(
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> ExpressedInterestsResponse:
    """Return matches where the current user has expressed interest, with the other
    side's response state (waiting / mutual / declined) and seen status."""
    try:
        expressed = await match_engine_service.get_expressed_interests(
            db=db, user_id=current_user_id
        )
    except ValueError as exc:
        raise_http_error(
            status_code=404,
            code="USER_NOT_FOUND",
            message=str(exc),
        )
    return ExpressedInterestsResponse(user_id=current_user_id, expressed=expressed)


@router.get("/", response_model=MatchListResponse)
async def get_matches(
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> MatchListResponse:
    try:
        matches = await match_engine_service.get_matches(db=db, user_id=current_user_id)
    except ValueError as exc:
        raise_http_error(
            status_code=404,
            code="MATCHES_NOT_FOUND",
            message=str(exc),
        )

    return MatchListResponse(user_id=current_user_id, matches=matches)


@router.get("/empty-insight", response_model=MatchEmptyInsightResponse)
async def get_match_empty_insight(
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> MatchEmptyInsightResponse:
    """合拍空状态引导数据：符合你要求的人数 + 你不符合对方的维度汇总。

    不返回具体名单。计数与原因均为确定性规则；LLM 不打分、不改状态。
    """
    try:
        return await match_engine_service.get_empty_insight(
            db=db, user_id=current_user_id
        )
    except ValueError as exc:
        raise_http_error(
            status_code=404,
            code="MATCH_EMPTY_INSIGHT_NOT_FOUND",
            message=str(exc),
        )


@router.get("/preferences", response_model=MatchPreferencesResponse)
async def get_match_preferences(
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> MatchPreferencesResponse:
    try:
        return await match_preferences_service.get_preferences(db=db, user_id=current_user_id)
    except ValueError as exc:
        raise_http_error(
            status_code=404,
            code="MATCH_PREFERENCES_NOT_FOUND",
            message=str(exc),
        )


@router.patch("/preferences", response_model=MatchPreferencesResponse)
async def patch_match_preferences(
    payload: MatchPreferencesPatch,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> MatchPreferencesResponse:
    try:
        return await match_preferences_service.patch_preferences(
            db=db,
            user_id=current_user_id,
            payload=payload.model_dump(exclude_unset=True, exclude_none=True),
        )
    except ValueError as exc:
        raise_http_error(
            status_code=404,
            code="MATCH_PREFERENCES_PATCH_FAILED",
            message=str(exc),
        )


@router.post("/{match_id}/chat-request", response_model=HarmonyChatStateResponse)
async def request_harmony_chat(
    match_id: int,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> HarmonyChatStateResponse:
    """Apply to chat with a recommended person. Does not change match status."""
    try:
        match = await harmony_chat_service.request_chat(
            db=db, match_id=match_id, user_id=current_user_id
        )
    except PermissionError as exc:
        raise_http_error(status_code=403, code="HARMONY_CHAT_FORBIDDEN", message=str(exc))
    except ValueError as exc:
        raise_http_error(status_code=400, code="HARMONY_CHAT_REQUEST_FAILED", message=str(exc))
    requested = (
        match.chat_requested_by_low
        if current_user_id == match.user_low
        else match.chat_requested_by_high
    )
    return HarmonyChatStateResponse(
        match_id=match.id,
        status=match.status,
        chat_requested_by_me=bool(requested),
        chat_open=harmony_chat_service.chat_open(match),
        notice="已申请聊天。对方还没回复前，这里只有你发出的消息。",
    )


@router.get("/{match_id}/harmony-messages", response_model=HarmonyChatMessageListResponse)
async def list_harmony_messages(
    match_id: int,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> HarmonyChatMessageListResponse:
    try:
        rows = await harmony_chat_service.list_messages(
            db=db, match_id=match_id, user_id=current_user_id
        )
    except PermissionError as exc:
        raise_http_error(status_code=403, code="HARMONY_CHAT_FORBIDDEN", message=str(exc))
    except ValueError as exc:
        raise_http_error(status_code=400, code="HARMONY_CHAT_UNAVAILABLE", message=str(exc))
    return HarmonyChatMessageListResponse(
        match_id=match_id,
        chat_open=True,
        notice="合拍聊天只保存真实用户消息，不会代对方回复。",
        messages=[
            HarmonyChatMessageItem(
                id=row.id,
                match_id=row.match_id,
                sender_user_id=row.sender_user_id,
                content=row.content,
                created_at=row.created_at,
            )
            for row in rows
        ],
    )


@router.post("/{match_id}/harmony-messages", response_model=HarmonyChatMessageItem)
async def send_harmony_message(
    match_id: int,
    payload: HarmonyChatSendRequest,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> HarmonyChatMessageItem:
    try:
        row = await harmony_chat_service.send_message(
            db=db,
            match_id=match_id,
            user_id=current_user_id,
            content=payload.content,
        )
    except PermissionError as exc:
        raise_http_error(status_code=403, code="HARMONY_CHAT_FORBIDDEN", message=str(exc))
    except ValueError as exc:
        raise_http_error(status_code=400, code="HARMONY_CHAT_SEND_FAILED", message=str(exc))
    return HarmonyChatMessageItem(
        id=row.id or 0,
        match_id=row.match_id,
        sender_user_id=row.sender_user_id,
        content=row.content,
        created_at=row.created_at,
    )


@router.post("/{match_id}/confirm", response_model=MatchConfirmResponse)
async def confirm_match(
    match_id: int,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> MatchConfirmResponse:
    try:
        status = await match_engine_service.confirm_interest(
            db=db, match_id=match_id, user_id=current_user_id
        )
    except ValueError as exc:
        raise_http_error(
            status_code=400,
            code="MATCH_CONFIRM_FAILED",
            message=str(exc),
        )
    return MatchConfirmResponse(match_id=match_id, status=status)


@router.post("/{match_id}/decline", response_model=MatchDeclineResponse)
async def decline_match(
    match_id: int,
    request: Request,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> MatchDeclineResponse:
    """Decline (pass on) a match. Used from the received-interests feed so the
    other party sees '已婉拒' in their expressed-interest list.

    Optional JSON ``reason`` is stored for the other user to read. It does not
    change ``pending → mutual → heartbeat → closed``.
    """
    reason: str | None = None
    content_type = request.headers.get("content-type", "")
    if "application/json" in content_type:
        try:
            payload = await request.json()
        except Exception:
            payload = None
        if isinstance(payload, dict):
            raw = payload.get("reason")
            if isinstance(raw, str) and raw.strip():
                reason = raw.strip()[:200]
    try:
        status = await match_engine_service.decline_interest(
            db=db, match_id=match_id, user_id=current_user_id, reason=reason
        )
    except ValueError as exc:
        raise_http_error(
            status_code=400,
            code="MATCH_DECLINE_FAILED",
            message=str(exc),
        )
    return MatchDeclineResponse(match_id=match_id, status=status)


@router.patch("/{match_id}/priority", response_model=MatchPriorityResponse)
async def update_match_priority(
    match_id: int,
    payload: MatchPriorityRequest,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> MatchPriorityResponse:
    try:
        priority = await match_engine_service.update_priority(
            db=db, match_id=match_id, user_id=current_user_id, priority=payload.priority
        )
    except ValueError as exc:
        raise_http_error(
            status_code=400,
            code="MATCH_PRIORITY_FAILED",
            message=str(exc),
        )
    return MatchPriorityResponse(match_id=match_id, interest_priority=priority)


@router.post("/{match_id}/request-verification", response_model=MatchRequestVerificationResponse)
async def request_match_verification(
    match_id: int,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> MatchRequestVerificationResponse:
    """Ask the other party to upload authenticity materials (photo/docs)."""
    try:
        result = await match_engine_service.request_verification(
            db=db, match_id=match_id, user_id=current_user_id
        )
    except ValueError as exc:
        raise_http_error(
            status_code=400,
            code="MATCH_REQUEST_VERIFICATION_FAILED",
            message=str(exc),
        )
    return MatchRequestVerificationResponse(
        match_id=int(cast(int, result["match_id"])),
        requested_by=int(cast(int, result["requested_by"])),
        target_user_id=int(cast(int, result["target_user_id"])),
    )


@router.post("/{match_id}/feedback", response_model=MatchFeedbackResponse)
async def submit_match_feedback(
    match_id: int,
    payload: MatchFeedbackRequest,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> MatchFeedbackResponse:
    """Store user feedback (free text + preset tags) for a match."""
    try:
        await match_engine_service.save_feedback(
            db=db,
            match_id=match_id,
            user_id=current_user_id,
            feedback_text=payload.feedback_text,
            feedback_tags=payload.feedback_tags,
        )
    except ValueError as exc:
        raise_http_error(
            status_code=400,
            code="MATCH_FEEDBACK_FAILED",
            message=str(exc),
        )
    return MatchFeedbackResponse(match_id=match_id, feedback_saved=True)
