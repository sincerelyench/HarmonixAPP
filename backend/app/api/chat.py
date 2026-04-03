import json
from typing import Annotated

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db.database import get_db_session
from app.schemas.chat import (
    ChatStreamRequest,
    ChatSuggestRequest,
    ChatSuggestResponse,
    ChatDemoRequest,
    ChatDemoResponse,
)
from app.services.chat_service import chat_service
from app.utils.errors import raise_http_error

router = APIRouter(prefix="/chat", tags=["chat"])


@router.post("/suggest", response_model=ChatSuggestResponse)
async def suggest_reply(
    payload: ChatSuggestRequest,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> ChatSuggestResponse:
    try:
        suggestion, context_count = await chat_service.suggest_reply(
            db=db,
            match_id=payload.match_id,
            user_id=current_user_id,
            user_message=payload.user_message,
        )
    except ValueError as exc:
        raise_http_error(
            status_code=400,
            code="CHAT_SUGGEST_FAILED",
            message=str(exc),
        )

    return ChatSuggestResponse(
        suggestion=suggestion,
        context_message_count=context_count,
    )


@router.post("/send-demo", response_model=ChatDemoResponse)
async def send_demo_message(
    payload: ChatDemoRequest,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> ChatDemoResponse:
    try:
        reply = await chat_service.send_demo_message(
            db=db,
            match_id=payload.match_id,
            user_id=current_user_id,
            message=payload.message,
        )
    except ValueError as exc:
        raise_http_error(
            status_code=400,
            code="CHAT_DEMO_FAILED",
            message=str(exc),
        )

    return ChatDemoResponse(text=reply)


# H2: Changed from GET (prompt in query string = PII in logs) to POST (body).
# M9/M10: Added SSE-required headers and mid-stream error handling.
@router.post("/stream")
async def stream_chat(
    payload: ChatStreamRequest,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> StreamingResponse:
    try:
        generator = await chat_service.stream_coaching(
            db=db,
            match_id=payload.match_id,
            user_id=current_user_id,
            prompt=payload.prompt,
        )
    except ValueError as exc:
        raise_http_error(
            status_code=400,
            code="CHAT_STREAM_FAILED",
            message=str(exc),
        )

    async def event_gen():
        try:
            async for token in generator:
                yield f"data: {token}\n\n"
            yield "event: done\ndata: [DONE]\n\n"
        except Exception:
            # R-M7: JSON-encode the error message so that any newlines in the
            # exception string cannot corrupt the SSE frame format, and to avoid
            # leaking raw internal exception details to the client.
            safe_msg = json.dumps({"error": "stream_error"})
            yield f"event: error\ndata: {safe_msg}\n\n"

    return StreamingResponse(
        event_gen(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )


# B1: Browser EventSource only supports GET requests; this companion GET route
# accepts the same parameters as query strings so that the frontend can open an
# SSE connection without a custom fetch wrapper.  The POST route above is kept
# for server-to-server callers where PII-in-URL logging is not a concern.
# Note: EventSource cannot set custom headers, so the token is passed as a
# query parameter for this endpoint only.
@router.get("/stream")
async def stream_chat_get(
    match_id: int = Query(...),
    token: str = Query(..., description="JWT access token (EventSource cannot set headers)"),
    prompt: str = Query(..., min_length=1, max_length=2000),
    db: AsyncSession = Depends(get_db_session),
) -> StreamingResponse:
    # Validate JWT from query param (EventSource cannot send headers)
    from app.services.auth_service import decode_jwt
    import jwt as pyjwt
    try:
        current_user_id = decode_jwt(token)
    except pyjwt.ExpiredSignatureError:
        raise_http_error(status_code=401, code="TOKEN_EXPIRED", message="Token has expired")
    except pyjwt.PyJWTError:
        raise_http_error(status_code=401, code="TOKEN_INVALID", message="Invalid token")

    try:
        generator = await chat_service.stream_coaching(
            db=db,
            match_id=match_id,
            user_id=current_user_id,
            prompt=prompt,
        )
    except ValueError as exc:
        raise_http_error(
            status_code=400,
            code="CHAT_STREAM_FAILED",
            message=str(exc),
        )

    async def event_gen():
        try:
            async for token_chunk in generator:
                yield f"data: {token_chunk}\n\n"
            yield "event: done\ndata: [DONE]\n\n"
        except Exception:
            safe_msg = json.dumps({"error": "stream_error"})
            yield f"event: error\ndata: {safe_msg}\n\n"

    return StreamingResponse(
        event_gen(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )
