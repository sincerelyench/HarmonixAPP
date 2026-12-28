"""
Companion Chat API:
  POST /companion/chat — send a message and stream AI response (SSE)
"""

from typing import Annotated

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
    # 合拍 AI SPA / custom Personal Agent: when set, use general-social agent prompt
    # (skip 婚恋 archive steering / counselor persona; use personal 社交 agent). LLM still must not score or transition matches.
    agent_brief: str | None = None
    agent_title: str | None = None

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

    from app.utils.errors import raise_http_error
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

    agent_brief = (payload.agent_brief or "").strip() or None
    agent_title = (payload.agent_title or "").strip() or None
    if agent_brief and len(agent_brief) > 2000:
        agent_brief = agent_brief[:2000]
    if agent_title and len(agent_title) > 40:
        agent_title = agent_title[:40]

    logger.info(
        "companion.chat_request user_id=%s session_id=%s match_id=%s msg_len=%s personal=%s",
        current_user_id,
        payload.session_id,
        payload.match_id,
        len(payload.message),
        bool(agent_brief),
    )

    generator = companion_service.stream_chat_turn(
        user_id=current_user_id,
        user_message=payload.message.strip(),
        session_id=payload.session_id,
        db=db,
        match_id=payload.match_id,
        agent_brief=agent_brief,
        agent_title=agent_title,
    )

    return StreamingResponse(
        generator,
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )
