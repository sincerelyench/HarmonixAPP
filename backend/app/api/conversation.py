from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db.database import get_db_session
from app.schemas.conversation import (
    ConversationClearSessionsResponse,
    ConversationSessionCreateRequest,
    ConversationSessionDeleteResponse,
    ConversationSessionDetailResponse,
    ConversationSessionFinalizeRequest,
    ConversationSessionFinalizeResponse,
    ConversationSessionItem,
    ConversationTurnCreateRequest,
    ConversationTurnCreateResponse,
    ConversationTurnItem,
)
from app.services.conversation_service import ConversationTurnConflictError, conversation_service
from app.utils.logging import get_logger

logger = get_logger(__name__)

from app.services.onboard_chat_service import onboard_chat_service

router = APIRouter(prefix="/conversation", tags=["conversation"])


def _build_clear_warning_message(
    *, total: int, onboarding_count: int, memory_count: int
) -> str:
    parts: list[str] = [f"将清空全部聊天历史，共 {total} 段。"]
    if onboarding_count > 0:
        parts.append(f"其中 {onboarding_count} 段可能关联画像。")
    if memory_count > 0:
        parts.append(f"其中 {memory_count} 段可能关联记忆。")
    parts.append("同时清空已生成的人格画像与记忆，且需要重新建立档案。是否继续？")
    return "\n".join(parts)


def _session_item(session) -> ConversationSessionItem:
    return ConversationSessionItem(
        session_id=session.session_id,
        user_id=session.user_id,
        mode=session.mode,
        status=session.status,
        title=session.title,
        match_id=session.match_id,
        metadata=session.metadata_json,
        created_at=session.created_at,
        updated_at=session.updated_at,
        finalized_at=session.finalized_at,
        last_turn_seq=session.last_turn_seq,
        last_turn_at=session.last_turn_at,
    )


def _turn_item(turn) -> ConversationTurnItem:
    return ConversationTurnItem(
        turn_id=turn.turn_id,
        sequence_no=turn.sequence_no,
        role=turn.role,
        content=turn.content,
        input_channel=turn.input_channel,
        interrupted=turn.interrupted,
        started_at=turn.started_at,
        ended_at=turn.ended_at,
        created_at=turn.created_at,
    )


@router.post("/sessions", response_model=ConversationSessionItem)
async def create_session(
    payload: ConversationSessionCreateRequest,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> ConversationSessionItem:
    session = await conversation_service.create_session(
        db=db,
        user_id=current_user_id,
        mode=payload.mode,
        title=payload.title,
        match_id=payload.match_id,
        metadata_json=payload.metadata,
    )
    return _session_item(session)


@router.get("/sessions", response_model=list[ConversationSessionItem])
async def list_sessions(
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_session)],
    mode: str | None = None,
    limit: int = 20,
) -> list[ConversationSessionItem]:
    sessions = await conversation_service.list_sessions(
        db=db,
        user_id=current_user_id,
        mode=mode,
        limit=limit,
    )
    return [_session_item(item) for item in sessions]


@router.post("/sessions/clear", response_model=ConversationClearSessionsResponse)
async def clear_sessions(
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> ConversationClearSessionsResponse:
    stats = await conversation_service.get_clear_statistics(db=db, user_id=current_user_id)
    total = stats["total_sessions"]
    onboarding_count = stats["onboarding_risk_count"]
    memory_count = stats["memory_risk_count"]

    archived_count = await conversation_service.archive_all_sessions(db=db, user_id=current_user_id)

    try:
        from app.db.redis import cache_delete
        await cache_delete(f"onboard_session:{current_user_id}")
        await onboard_chat_service.delete_session(current_user_id)
    except Exception as exc:
        logger.warning("conversation.clear_onboard_session_failed user_id=%s error=%s", current_user_id, exc)

    warning_message = _build_clear_warning_message(
        total=total,
        onboarding_count=onboarding_count,
        memory_count=memory_count,
    )

    return ConversationClearSessionsResponse(
        total_sessions=total,
        archived_count=archived_count,
        onboarding_risk_count=onboarding_count,
        memory_risk_count=memory_count,
        warning_message=warning_message,
    )


@router.get("/sessions/clear-stats", response_model=ConversationClearSessionsResponse)
async def get_clear_stats(
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> ConversationClearSessionsResponse:
    stats = await conversation_service.get_clear_statistics(db=db, user_id=current_user_id)
    total = stats["total_sessions"]
    onboarding_count = stats["onboarding_risk_count"]
    memory_count = stats["memory_risk_count"]

    warning_message = _build_clear_warning_message(
        total=total,
        onboarding_count=onboarding_count,
        memory_count=memory_count,
    )

    return ConversationClearSessionsResponse(
        total_sessions=total,
        archived_count=0,
        onboarding_risk_count=onboarding_count,
        memory_risk_count=memory_count,
        warning_message=warning_message,
    )


@router.get("/sessions/{session_id}", response_model=ConversationSessionDetailResponse)
async def get_session(
    session_id: str,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> ConversationSessionDetailResponse:
    from app.models.conversation import AI_SESSION_STATUS_ARCHIVED

    session = await conversation_service.get_session(db=db, session_id=session_id)
    if session is None or session.user_id != current_user_id or session.status == AI_SESSION_STATUS_ARCHIVED:
        raise HTTPException(status_code=404, detail={"code": "CONVERSATION_SESSION_NOT_FOUND", "message": "会话不存在"})
    turns = await conversation_service.list_turns(db=db, session_id=session_id)
    payload = _session_item(session)
    return ConversationSessionDetailResponse(**payload.model_dump(), turns=[_turn_item(turn) for turn in turns])


@router.post("/sessions/{session_id}/turns", response_model=ConversationTurnCreateResponse)
async def append_turn(
    session_id: str,
    payload: ConversationTurnCreateRequest,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> ConversationTurnCreateResponse:
    session = await conversation_service.get_session(db=db, session_id=session_id)
    if session is None or session.user_id != current_user_id:
        raise HTTPException(status_code=404, detail={"code": "CONVERSATION_SESSION_NOT_FOUND", "message": "会话不存在"})
    try:
        turn = await conversation_service.append_turn(
            db=db,
            session=session,
            role=payload.role,
            content=payload.content,
            input_channel=payload.input_channel,
            interrupted=payload.interrupted,
            started_at=payload.started_at,
            ended_at=payload.ended_at,
            provider_meta_json=payload.provider_meta,
            turn_id=payload.turn_id,
        )
    except ConversationTurnConflictError:
        raise HTTPException(
            status_code=409,
            detail={"code": "AI_TURN_CONFLICT", "message": "同一 turn_id 内容冲突"},
        )
    return ConversationTurnCreateResponse(session_id=session_id, turn=_turn_item(turn))


@router.post("/sessions/{session_id}/finalize", response_model=ConversationSessionFinalizeResponse)
async def finalize_session(
    session_id: str,
    _payload: ConversationSessionFinalizeRequest,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> ConversationSessionFinalizeResponse:
    session = await conversation_service.get_session(db=db, session_id=session_id)
    if session is None or session.user_id != current_user_id:
        raise HTTPException(status_code=404, detail={"code": "CONVERSATION_SESSION_NOT_FOUND", "message": "会话不存在"})
    session = await conversation_service.finalize_session(db=db, session=session)
    return ConversationSessionFinalizeResponse(
        session_id=session.session_id,
        status=session.status,
        finalized_at=session.finalized_at,
    )


@router.delete("/sessions/{session_id}", response_model=ConversationSessionDeleteResponse)
async def delete_session(
    session_id: str,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> ConversationSessionDeleteResponse:
    session = await conversation_service.get_session(db=db, session_id=session_id)
    if session is None or session.user_id != current_user_id:
        raise HTTPException(status_code=404, detail={"code": "CONVERSATION_SESSION_NOT_FOUND", "message": "会话不存在"})
    risk = await conversation_service.assess_session_risk(db=db, session=session)
    await conversation_service.archive_session(db=db, session=session)
    return ConversationSessionDeleteResponse(
        session_id=session_id,
        archived=True,
        has_onboarding_risk=risk["has_onboarding_risk"],
        has_memory_risk=risk["has_memory_risk"],
        warning_message=risk["warning_message"],
    )


@router.get("/sessions/{session_id}/delete-risk", response_model=ConversationSessionDeleteResponse)
async def get_delete_risk(
    session_id: str,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> ConversationSessionDeleteResponse:
    from app.models.conversation import AI_SESSION_STATUS_ARCHIVED

    session = await conversation_service.get_session(db=db, session_id=session_id)
    if session is None or session.user_id != current_user_id or session.status == AI_SESSION_STATUS_ARCHIVED:
        raise HTTPException(status_code=404, detail={"code": "CONVERSATION_SESSION_NOT_FOUND", "message": "会话不存在"})
    risk = await conversation_service.assess_session_risk(db=db, session=session)
    return ConversationSessionDeleteResponse(
        session_id=session_id,
        archived=False,
        has_onboarding_risk=risk["has_onboarding_risk"],
        has_memory_risk=risk["has_memory_risk"],
        warning_message=risk["warning_message"],
    )
