from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db.database import get_db_session
from app.schemas.heartbeat import (
    HeartbeatAISuggestionRequest,
    HeartbeatAISuggestionResponse,
    HeartbeatEndRequest,
    HeartbeatEndResponse,
    HeartbeatMatchListResponse,
    HeartbeatMessageListResponse,
    HeartbeatMessageRequest,
    HeartbeatMessageResponse,
)
from app.services.decision_engine import decision_engine_service
from app.services.heartbeat_service import heartbeat_service
from app.utils.errors import raise_http_error

router = APIRouter(prefix="/heartbeat", tags=["heartbeat"])


@router.get("/matches", response_model=HeartbeatMatchListResponse)
async def list_heartbeat_matches(
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> HeartbeatMatchListResponse:
    matches = await heartbeat_service.list_matches(db=db, user_id=current_user_id)
    return HeartbeatMatchListResponse(user_id=current_user_id, matches=matches)


@router.get("/{match_id}/messages", response_model=HeartbeatMessageListResponse)
async def list_heartbeat_messages(
    match_id: int,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> HeartbeatMessageListResponse:
    try:
        messages = await heartbeat_service.list_messages(
            db=db,
            match_id=match_id,
            user_id=current_user_id,
        )
    except PermissionError as exc:
        raise_http_error(status_code=403, code="HEARTBEAT_FORBIDDEN", message=str(exc))
    except ValueError as exc:
        raise_http_error(status_code=400, code="HEARTBEAT_MESSAGES_UNAVAILABLE", message=str(exc))
    return HeartbeatMessageListResponse(match_id=match_id, messages=messages)


@router.post("/{match_id}/messages", response_model=HeartbeatMessageResponse)
async def send_heartbeat_message(
    match_id: int,
    payload: HeartbeatMessageRequest,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> HeartbeatMessageResponse:
    try:
        message = await heartbeat_service.send_message(
            db=db,
            match_id=match_id,
            sender_user_id=current_user_id,
            content=payload.content,
        )
    except PermissionError as exc:
        raise_http_error(status_code=403, code="HEARTBEAT_FORBIDDEN", message=str(exc))
    except ValueError as exc:
        raise_http_error(status_code=400, code="HEARTBEAT_SEND_FAILED", message=str(exc))
    return HeartbeatMessageResponse(message=message)


@router.post("/{match_id}/end", response_model=HeartbeatEndResponse)
async def end_heartbeat(
    match_id: int,
    payload: HeartbeatEndRequest,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> HeartbeatEndResponse:
    """成功结束 or 一方退出. Deterministic heartbeat → closed. Not an LLM action."""
    try:
        match = await decision_engine_service.end_heartbeat(
            db=db,
            match_id=match_id,
            user_id=current_user_id,
            reason=payload.reason,
        )
    except PermissionError as exc:
        raise_http_error(status_code=403, code="HEARTBEAT_FORBIDDEN", message=str(exc))
    except ValueError as exc:
        raise_http_error(status_code=400, code="HEARTBEAT_END_FAILED", message=str(exc))
    return HeartbeatEndResponse(
        match_id=match.id,
        status="closed",
        close_reason=payload.reason,
    )


@router.post("/{match_id}/ai-suggestions", response_model=HeartbeatAISuggestionResponse)
async def suggest_heartbeat_reply(
    match_id: int,
    payload: HeartbeatAISuggestionRequest,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> HeartbeatAISuggestionResponse:
    try:
        return await heartbeat_service.suggest_reply(
            db=db,
            match_id=match_id,
            user_id=current_user_id,
            intent=payload.intent,
            draft=payload.draft,
        )
    except PermissionError as exc:
        raise_http_error(status_code=403, code="HEARTBEAT_FORBIDDEN", message=str(exc))
    except ValueError as exc:
        raise_http_error(status_code=503, code="HEARTBEAT_AI_SUGGESTION_FAILED", message=str(exc))
