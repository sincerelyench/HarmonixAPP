"""
Companion Chat API:
  POST /companion/chat          — send a message and stream AI response (SSE)
  GET  /companion/sessions      — list all sessions for the current user
  GET  /companion/sessions/{id} — load a specific session's history
"""

from typing import Annotated, Any

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db.database import get_db_session
from app.services.companion_service import companion_service
from app.utils.logging import get_logger

router = APIRouter(prefix="/companion", tags=["companion"])
logger = get_logger(__name__)


# ── Request / Response schemas ─────────────────────────────────────────────────

class CompanionChatRequest(BaseModel):
    message: str
    session_id: str | None = None  # None → start new session
    # Optional: when the user is chatting in the context of a specific match pair,
    # pass match_id so that relationship-scoped memories are injected and extracted.
    match_id: int | None = None


class SessionSummary(BaseModel):
    session_id: str
    title: str
    preview: str
    message_count: int
    updated_at: float


class SessionHistoryResponse(BaseModel):
    session_id: str
    history: list[dict[str, Any]]
    message_count: int


# ── Endpoints ──────────────────────────────────────────────────────────────────

@router.post("/chat")
async def companion_chat(
    payload: CompanionChatRequest,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> StreamingResponse:
    """
    Stream a companion chat response.
    SSE events: delta / meta / done / error
    If session_id is omitted or the session has expired, a new session is created
    and the new session_id is returned in the 'meta' event.
    """
    if not payload.message.strip():
        raise HTTPException(
            status_code=422,
            detail={"code": "EMPTY_MESSAGE", "message": "消息不能为空"},
        )

    logger.info(
        "companion.chat_request user_id=%s session_id=%s match_id=%s msg_len=%s",
        current_user_id,
        payload.session_id,
        payload.match_id,
        len(payload.message),
    )

    generator = await companion_service.stream_chat_turn(
        user_id=current_user_id,
        user_message=payload.message.strip(),
        session_id=payload.session_id,
        db=db,
        match_id=payload.match_id,
    )

    return StreamingResponse(
        generator,
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )


@router.get("/sessions", response_model=list[SessionSummary])
async def list_sessions(
    current_user_id: Annotated[int, Depends(get_current_user)],
) -> list[SessionSummary]:
    """Return all companion sessions for the current user (most recent first)."""
    summaries = await companion_service.list_sessions(current_user_id)
    return [SessionSummary(**s) for s in summaries]


@router.get("/sessions/{session_id}", response_model=SessionHistoryResponse)
async def get_session(
    session_id: str,
    current_user_id: Annotated[int, Depends(get_current_user)],
) -> SessionHistoryResponse:
    """
    Load the full history of a specific companion session.
    Returns 404 if the session does not exist or has expired.
    """
    session = await companion_service.get_session(session_id)
    if session is None or session.user_id != current_user_id:
        raise HTTPException(
            status_code=404,
            detail={"code": "SESSION_NOT_FOUND", "message": "会话不存在或已过期"},
        )
    return SessionHistoryResponse(
        session_id=session.session_id,
        history=session.history,
        message_count=session.message_count,
    )
