from __future__ import annotations

import asyncio
import hashlib
import json
from datetime import UTC, datetime
from typing import Annotated
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db.database import SessionLocal, get_db_session
from app.models.voice import VOICE_SESSION_STATUS_ACTIVE, VOICE_TURN_EXTRACTION_PENDING, VoiceTurn
from app.schemas.voice import (
    ProviderSessionInfo,
    VoiceBootstrapRequest,
    VoiceBootstrapResponse,
    VoiceMemoryContext,
    VoiceSessionOpenRequest,
    VoiceSessionOpenResponse,
    VoiceSessionDetailResponse,
    VoiceSessionFinalizeRequest,
    VoiceSessionFinalizeResponse,
    VoiceSessionTurnItem,
    VoiceSystemPolicy,
    VoiceTextTurnRequest,
    VoiceTurnCommitRequest,
    VoiceTurnCommitResponse,
)
from app.models.user import User
from app.services.companion_service import companion_service, needs_archive_collection
from app.services.conversation_service import conversation_service
from app.services.onboard_chat_service import onboard_chat_service
from app.services.provider_session_broker import ProviderSessionIssue, provider_session_broker
from app.services.voice_ledger_service import voice_ledger_service
from app.services.voice_memory_service import voice_memory_service
from app.utils.logging import get_logger

router = APIRouter(prefix="/voice", tags=["voice"])
logger = get_logger(__name__)


async def _load_onboarding_stage(db: AsyncSession, user_id: int) -> str | None:
    return await db.scalar(select(User.onboarding_stage).where(User.id == user_id))


async def _listening_opening_message(*, db: AsyncSession, user_id: int) -> str:
    """Opening line for listening_record — 婚恋-focused when archive incomplete."""
    stage = await _load_onboarding_stage(db, user_id)
    if needs_archive_collection(stage):
        return (
            "我在听。你可以慢慢说说对关系的期待、择偶或感情里的事；"
            "说完点「我说完了」，我会帮你整理并反馈。"
        )
    return "我在听。你可以慢慢说，说完点「我说完了」，我会帮你整理并反馈。"


async def _listening_record_conversation_context(
    *,
    db: AsyncSession,
    user_id: int,
    voice_session_id: str,
) -> dict:
    """Build conversation_context for listening_record (bootstrap + session detail)."""
    onboard_state = await onboard_chat_service.get_state(user_id=user_id, db=db)
    opening = await _listening_opening_message(db=db, user_id=user_id)
    if onboard_state is not None:
        return {
            "session_id": onboard_state.session_id,
            "opening_message": opening,
            "covered_topics": onboard_state.covered_topics,
            "can_extract": onboard_state.can_extract,
            "phase": onboard_state.phase,
            "message_count": onboard_state.message_count,
        }
    return {
        "session_id": voice_session_id,
        "opening_message": opening,
        "covered_topics": [],
        "can_extract": False,
        "phase": "listening",
        "message_count": 0,
    }


async def _companion_archive_conversation_context(
    *,
    db: AsyncSession,
    user_id: int,
) -> dict | None:
    """Return covered_topics context for companion only when archive is incomplete.

    Uses read-only get_state — never creates an onboarding session or LLM opening.
    """
    stage = await _load_onboarding_stage(db, user_id)
    if not needs_archive_collection(stage):
        return None
    try:
        onboard_state = await onboard_chat_service.get_state(user_id=user_id, db=db)
    except Exception as exc:
        logger.warning(
            "voice.companion_archive_state_failed user_id=%s error=%s",
            user_id,
            exc,
        )
        onboard_state = None
    if onboard_state is None:
        return {
            "session_id": "",
            "opening_message": "",
            "covered_topics": [],
            "can_extract": False,
            "phase": "rapport",
            "message_count": 0,
        }
    return {
        "session_id": onboard_state.session_id,
        "opening_message": "",
        "covered_topics": onboard_state.covered_topics,
        "can_extract": onboard_state.can_extract,
        "phase": onboard_state.phase,
        "message_count": onboard_state.message_count,
    }


async def _maybe_track_companion_archive_topics(
    *,
    db: AsyncSession,
    user_id: int,
    user_message: str,
    assistant_message: str | None,
    session_id: str,
    turn_id: str | None = None,
) -> None:
    """Advance shared covered_topics from a companion turn when archive incomplete."""
    try:
        stage = await _load_onboarding_stage(db, user_id)
        if not needs_archive_collection(stage):
            return
        await onboard_chat_service.record_topics_from_turn(
            user_id=user_id,
            user_message=user_message,
            assistant_message=assistant_message,
            db=db,
        )
    except Exception as exc:
        logger.warning(
            "voice.turn_companion_topic_track_failed session_id=%s turn_id=%s error=%s",
            session_id,
            turn_id or "",
            exc,
        )
        await db.rollback()


def _voice_log_fields(
    *,
    user_id: int | None = None,
    session_id: str | None = None,
    turn_id: str | None = None,
    sequence_no: int | None = None,
    mode: str | None = None,
    provider: str | None = None,
    provider_session_id: str | None = None,
    match_id: int | None = None,
    interrupted: bool | None = None,
    accepted: bool | None = None,
    created: bool | None = None,
    latency_ms: int | None = None,
    user_text: str | None = None,
    assistant_text: str | None = None,
    outcome: str | None = None,
    error_code: str | None = None,
) -> dict[str, object]:
    fields: dict[str, object] = {}
    if user_id is not None:
        fields["user_id"] = user_id
    if session_id:
        fields["session_id"] = session_id
    if turn_id:
        fields["turn_id"] = turn_id
    if sequence_no is not None:
        fields["sequence_no"] = sequence_no
    if mode:
        fields["mode"] = mode
    if provider:
        fields["provider"] = provider
    if provider_session_id:
        fields["provider_session_id"] = provider_session_id
    if match_id is not None:
        fields["match_id"] = match_id
    if interrupted is not None:
        fields["interrupted"] = interrupted
    if accepted is not None:
        fields["accepted"] = accepted
    if created is not None:
        fields["created"] = created
    if latency_ms is not None:
        fields["latency_ms"] = latency_ms
    if user_text is not None:
        trimmed = user_text.strip()
        fields["user_text_present"] = bool(trimmed)
        fields["user_text_length"] = len(trimmed)
    if assistant_text is not None:
        trimmed = assistant_text.strip()
        fields["assistant_text_present"] = bool(trimmed)
        fields["assistant_text_length"] = len(trimmed)
    if outcome:
        fields["outcome"] = outcome
    if error_code:
        fields["error_code"] = error_code
    return fields


def _voice_log(event_name: str, **fields: object) -> None:
    logger.info(event_name, extra={"fields": {"event_name": event_name, **fields}})


async def _extract_turn_bg(session_id: str, turn_id: str) -> None:
    _voice_log(
        "voice.turn.extract_bg.started",
        **_voice_log_fields(session_id=session_id, turn_id=turn_id, outcome="started"),
    )
    try:
        async with SessionLocal() as db:
            await voice_memory_service.extract_for_turn(db=db, session_id=session_id, turn_id=turn_id)
        _voice_log(
            "voice.turn.extract_bg.succeeded",
            **_voice_log_fields(session_id=session_id, turn_id=turn_id, outcome="succeeded"),
        )
    except Exception as exc:
        _voice_log(
            "voice.turn.extract_bg.failed",
            **_voice_log_fields(session_id=session_id, turn_id=turn_id, outcome="failed"),
        )
        logger.warning(
            "voice.turn_extract_bg_failed session_id=%s turn_id=%s error=%s",
            session_id,
            turn_id,
            exc,
        )


async def _build_session_detail_response(
    *,
    db: AsyncSession,
    session,
    current_user_id: int,
) -> VoiceSessionDetailResponse:
    turns = await voice_ledger_service.list_recent_turns(db=db, session_id=session.session_id, limit=20)
    summary_text, memory_version, _ = await voice_memory_service.get_bootstrap_context(
        db=db,
        user_id=current_user_id,
        match_id=session.match_id,
    )
    latest_discovery, discovery_count = await voice_memory_service.get_discovery_info(
        db=db,
        user_id=current_user_id,
        match_id=session.match_id,
    )

    conversation_context: dict | None = None
    if session.mode == "listening_record":
        conversation_context = await _listening_record_conversation_context(
            db=db,
            user_id=current_user_id,
            voice_session_id=session.session_id,
        )
    elif session.mode == "onboarding":
        onboard_state = await onboard_chat_service.get_state(user_id=current_user_id, db=db)
        if onboard_state is not None:
            conversation_context = {
                "session_id": onboard_state.session_id,
                "opening_message": "",
                "covered_topics": onboard_state.covered_topics,
                "insights": getattr(onboard_state, "insights", []),
                "can_extract": onboard_state.can_extract,
                "phase": onboard_state.phase,
                "message_count": onboard_state.message_count,
            }
    elif session.mode == "companion":
        conversation_context = await _companion_archive_conversation_context(
            db=db,
            user_id=current_user_id,
        )

    return VoiceSessionDetailResponse(
        session_id=session.session_id,
        user_id=session.user_id,
        mode=session.mode,
        provider=session.provider,
        status=session.status,
        match_id=session.match_id,
        started_at=session.started_at,
        finalized_at=session.finalized_at,
        memory_version=memory_version,
        summary_text=summary_text,
        latest_discovery=latest_discovery,
        discovery_count=discovery_count,
        conversation_context=conversation_context,
        turns=[
            VoiceSessionTurnItem(
                turn_id=t.turn_id,
                sequence_no=t.sequence_no,
                user_transcript_final=t.user_transcript_final,
                assistant_response_final=t.assistant_response_final,
                interrupted=t.interrupted,
                ended_at=t.ended_at,
            )
            for t in turns
        ],
    )


async def _mirror_voice_text_turn_to_conversation(
    *,
    db: AsyncSession,
    session,
    turn_id: str,
    user_message: str,
    assistant_message: str | None,
) -> None:
    canonical = await conversation_service.get_session(db=db, session_id=session.session_id)
    if canonical is None:
        canonical = await conversation_service.create_session(
            db=db,
            user_id=session.user_id,
            session_id=session.session_id,
            mode=session.mode,
            title=None,
            match_id=session.match_id,
            metadata_json={"source": "voice_text_turn", "mirrors_voice_session_id": session.session_id},
        )

    await conversation_service.append_turn(
        db=db,
        session=canonical,
        role="user",
        content=user_message,
        input_channel="text",
        interrupted=False,
        provider_meta_json={"source": "voice_text_turn"},
        turn_id=_canonical_voice_turn_id(turn_id=turn_id, role="user"),
    )
    if assistant_message:
        await conversation_service.append_turn(
            db=db,
            session=canonical,
            role="assistant",
            content=assistant_message,
            input_channel="text",
            interrupted=False,
            provider_meta_json={"source": "voice_text_turn"},
            turn_id=_canonical_voice_turn_id(turn_id=turn_id, role="assistant"),
        )


def _canonical_voice_turn_id(*, turn_id: str, role: str) -> str:
    """从控制面 turn 派生 canonical 账本稳定 ID。"""
    digest = hashlib.sha256(f"voice:{turn_id}:{role}".encode()).hexdigest()[:48]
    return f"voice_{digest}"


async def _mirror_voice_turn_to_conversation(
    *,
    db: AsyncSession,
    session,
    turn_id: str,
    user_message: str,
    assistant_message: str | None,
    interrupted: bool,
    started_at: datetime,
    ended_at: datetime,
    provider_meta_json: dict | None,
) -> None:
    canonical = await conversation_service.get_session(db=db, session_id=session.session_id)
    if canonical is None:
        canonical = await conversation_service.create_session(
            db=db,
            user_id=session.user_id,
            session_id=session.session_id,
            mode=session.mode,
            title=None,
            match_id=session.match_id,
            metadata_json={"source": "voice_turn", "mirrors_voice_session_id": session.session_id},
        )

    await conversation_service.append_turn(
        db=db,
        session=canonical,
        role="user",
        content=user_message,
        input_channel="voice",
        interrupted=interrupted,
        started_at=started_at,
        ended_at=ended_at,
        provider_meta_json={"source": "voice_turn", "voice_turn_id": turn_id, **(provider_meta_json or {})},
        turn_id=_canonical_voice_turn_id(turn_id=turn_id, role="user"),
    )
    if assistant_message:
        await conversation_service.append_turn(
            db=db,
            session=canonical,
            role="assistant",
            content=assistant_message,
            input_channel="voice",
            interrupted=interrupted,
            started_at=started_at,
            ended_at=ended_at,
            provider_meta_json={"source": "voice_turn", "voice_turn_id": turn_id, **(provider_meta_json or {})},
            turn_id=_canonical_voice_turn_id(turn_id=turn_id, role="assistant"),
        )


async def _finalize_canonical_conversation_session(*, db: AsyncSession, session_id: str) -> None:
    canonical = await conversation_service.get_session(db=db, session_id=session_id)
    if canonical is None or canonical.status == "finalized":
        return
    await conversation_service.finalize_session(db=db, session=canonical)


@router.post("/session/bootstrap", response_model=VoiceBootstrapResponse)
async def bootstrap_session(
    payload: VoiceBootstrapRequest,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> VoiceBootstrapResponse:
    _voice_log(
        "voice.bootstrap.requested",
        **_voice_log_fields(
            user_id=current_user_id,
            session_id=payload.session_id,
            mode=payload.mode,
            provider=payload.provider,
            match_id=payload.match_id,
            outcome="requested",
        ),
    )
    existing_session = None
    if payload.session_id:
        existing_session = await voice_ledger_service.get_session(db=db, session_id=payload.session_id)
        if existing_session is None or existing_session.user_id != current_user_id:
            raise HTTPException(status_code=404, detail={"code": "VOICE_SESSION_NOT_FOUND", "message": "语音会话不存在"})

    try:
        provider_session = await provider_session_broker.issue_session(
            user_id=current_user_id,
            mode=payload.mode,
            provider=payload.provider,
            match_id=payload.match_id,
        )
    except ProviderSessionIssue as exc:
        _voice_log(
            "voice.bootstrap.failed",
            **_voice_log_fields(
                user_id=current_user_id,
                session_id=payload.session_id,
                mode=payload.mode,
                provider=payload.provider,
                match_id=payload.match_id,
                outcome="failed",
                error_code=exc.code,
            ),
        )
        raise HTTPException(
            status_code=exc.status_code,
            detail={"code": exc.code, "message": exc.message},
        )

    if existing_session is None:
        session = await voice_ledger_service.create_session(
            db=db,
            user_id=current_user_id,
            mode=payload.mode,
            provider=payload.provider,
            match_id=payload.match_id,
            provider_session_id=provider_session.provider_session_id,
        )
    else:
        session = await voice_ledger_service.reactivate_session(
            db=db,
            session=existing_session,
            provider_session_id=provider_session.provider_session_id,
        )
        _voice_log(
            "voice.session.reactivated",
            **_voice_log_fields(
                user_id=current_user_id,
                session_id=session.session_id,
                mode=session.mode,
                provider=session.provider,
                provider_session_id=provider_session.provider_session_id,
                match_id=session.match_id,
                outcome="reactivated",
            ),
        )

    if existing_session is None:
        _voice_log(
            "voice.session.created",
            **_voice_log_fields(
                user_id=current_user_id,
                session_id=session.session_id,
                mode=session.mode,
                provider=session.provider,
                provider_session_id=provider_session.provider_session_id,
                match_id=session.match_id,
                outcome="created",
            ),
        )

    summary_text, memory_version, trait_freshness = await voice_memory_service.get_bootstrap_context(
        db=db,
        user_id=current_user_id,
        match_id=payload.match_id,
    )

    conversation_context: dict | None = None
    if payload.mode == "onboarding":
        onboard_session, opening_message = await onboard_chat_service.get_or_create_session(
            user_id=current_user_id,
            db=db,
        )
        conversation_context = {
            "session_id": onboard_session.session_id,
            "opening_message": opening_message,
            "covered_topics": onboard_session.covered_topics,
            "insights": getattr(onboard_session, "insights", []),
            "can_extract": onboard_session.can_extract,
            "phase": onboard_session.phase,
            "message_count": onboard_session.message_count,
        }
    elif payload.mode == "listening_record":
<<<<<<< Updated upstream
        onboard_state = await onboard_chat_service.get_state(user_id=current_user_id, db=db)
        if onboard_state is not None:
            conversation_context = {
                "session_id": onboard_state.session_id,
                "opening_message": "",
                "covered_topics": onboard_state.covered_topics,
                "insights": getattr(onboard_state, "insights", []),
                "can_extract": onboard_state.can_extract,
                "phase": onboard_state.phase,
                "message_count": onboard_state.message_count,
            }
=======
        conversation_context = await _listening_record_conversation_context(
            db=db,
            user_id=current_user_id,
            voice_session_id=session.session_id,
        )
    elif payload.mode == "companion":
        conversation_context = await _companion_archive_conversation_context(
            db=db,
            user_id=current_user_id,
        )
>>>>>>> Stashed changes

    _voice_log(
        "voice.bootstrap.succeeded",
        **_voice_log_fields(
            user_id=current_user_id,
            session_id=session.session_id,
            mode=payload.mode,
            provider=payload.provider,
            provider_session_id=provider_session.provider_session_id,
            match_id=payload.match_id,
            outcome="succeeded",
        ),
    )

    return VoiceBootstrapResponse(
        session_id=session.session_id,
        mode=session.mode,
        provider_session=ProviderSessionInfo(
            provider=provider_session.provider,
            connection_mode=provider_session.connection_mode,
            ws_url=provider_session.ws_url,
            ws_uri=provider_session.ws_uri,
            api_key=provider_session.api_key,
            app_id=provider_session.app_id,
            app_key=provider_session.app_key,
            access_token=provider_session.access_token,
            resource_id=provider_session.resource_id,
            session_token=provider_session.session_token,
            expires_at=provider_session.expires_at,
            provider_session_id=provider_session.provider_session_id,
            start_engine_payload=provider_session.start_engine_payload,
        ),
        memory_context=VoiceMemoryContext(
            summary_text=summary_text,
            memory_version=memory_version,
            trait_freshness=trait_freshness,
        ),
        system_policy=VoiceSystemPolicy(
            # Onboarding + listening_record wait for explicit「我说完了」before AI reply.
            interruptible=(payload.mode not in ("onboarding", "listening_record")),
        ),
        conversation_context=conversation_context,
    )


@router.post("/session/open", response_model=VoiceSessionOpenResponse)
async def open_session(
    payload: VoiceSessionOpenRequest,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> VoiceSessionOpenResponse:
    session = await voice_ledger_service.create_session(
        db=db,
        user_id=current_user_id,
        mode=payload.mode,
        provider=payload.provider,
        match_id=payload.match_id,
        provider_session_id=None,
    )

    conversation_context: dict | None = None
    if payload.mode == "onboarding":
        onboard_session, opening_message = await onboard_chat_service.get_or_create_session(
            user_id=current_user_id,
            db=db,
        )
        conversation_context = {
            "session_id": onboard_session.session_id,
            "opening_message": opening_message,
            "covered_topics": onboard_session.covered_topics,
            "insights": getattr(onboard_session, "insights", []),
            "can_extract": onboard_session.can_extract,
            "phase": onboard_session.phase,
            "message_count": onboard_session.message_count,
        }

    _voice_log(
        "voice.session.created",
        **_voice_log_fields(
            user_id=current_user_id,
            session_id=session.session_id,
            mode=payload.mode,
            provider=payload.provider,
            match_id=payload.match_id,
            outcome="created",
        ),
    )

    return VoiceSessionOpenResponse(
        session_id=session.session_id,
        mode=session.mode,
        conversation_context=conversation_context,
    )


@router.post("/turns", response_model=VoiceTurnCommitResponse)
async def commit_turn(
    payload: VoiceTurnCommitRequest,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> VoiceTurnCommitResponse:
    session = await voice_ledger_service.get_session(db=db, session_id=payload.session_id)
    if session is None or session.user_id != current_user_id:
        raise HTTPException(status_code=404, detail={"code": "VOICE_SESSION_NOT_FOUND", "message": "语音会话不存在"})
    if session.status != VOICE_SESSION_STATUS_ACTIVE:
        raise HTTPException(status_code=409, detail={"code": "VOICE_SESSION_CLOSED", "message": "语音会话已关闭"})
    if payload.ended_at < payload.started_at:
        raise HTTPException(status_code=422, detail={"code": "TURN_TIME_INVALID", "message": "结束时间不能早于开始时间"})

    provider_latency_ms = None
    if payload.provider_meta and isinstance(payload.provider_meta.get("latency_ms"), int):
        provider_latency_ms = payload.provider_meta.get("latency_ms")

    _voice_log(
        "voice.turn.commit.requested",
        **_voice_log_fields(
            user_id=current_user_id,
            session_id=payload.session_id,
            turn_id=payload.turn_id,
            sequence_no=payload.sequence_no,
            mode=session.mode,
            provider=session.provider,
            provider_session_id=getattr(session, "provider_session_id", None),
            match_id=session.match_id,
            interrupted=payload.interrupted,
            latency_ms=provider_latency_ms,
            user_text=payload.user_transcript_final,
            assistant_text=payload.assistant_response_final,
            outcome="requested",
        ),
    )

    try:
        result = await voice_ledger_service.commit_turn(
            db=db,
            session=session,
            turn_id=payload.turn_id,
            sequence_no=payload.sequence_no,
            user_transcript_final=payload.user_transcript_final,
            assistant_response_final=payload.assistant_response_final,
            interrupted=payload.interrupted,
            started_at=payload.started_at,
            ended_at=payload.ended_at,
            provider_latency_ms=provider_latency_ms,
            provider_meta_json=payload.provider_meta,
        )
    except ValueError as exc:
        if str(exc) == "TURN_CONFLICT":
            _voice_log(
                "voice.turn.commit.conflict",
                **_voice_log_fields(
                    user_id=current_user_id,
                    session_id=payload.session_id,
                    turn_id=payload.turn_id,
                    sequence_no=payload.sequence_no,
                    mode=session.mode,
                    provider=session.provider,
                    provider_session_id=getattr(session, "provider_session_id", None),
                    match_id=session.match_id,
                    interrupted=payload.interrupted,
                    latency_ms=provider_latency_ms,
                    user_text=payload.user_transcript_final,
                    assistant_text=payload.assistant_response_final,
                    outcome="conflict",
                    error_code="TURN_CONFLICT",
                ),
            )
            raise HTTPException(status_code=409, detail={"code": "TURN_CONFLICT", "message": "同一 turn_id 内容冲突"})
        raise

    _voice_log(
        "voice.turn.commit.accepted",
        **_voice_log_fields(
            user_id=current_user_id,
            session_id=payload.session_id,
            turn_id=payload.turn_id,
            sequence_no=payload.sequence_no,
            mode=session.mode,
            provider=session.provider,
            provider_session_id=getattr(session, "provider_session_id", None),
            match_id=session.match_id,
            interrupted=payload.interrupted,
            accepted=result.accepted,
            created=result.created,
            latency_ms=provider_latency_ms,
            user_text=payload.user_transcript_final,
            assistant_text=payload.assistant_response_final,
            outcome="accepted",
        ),
    )

    if result.created:
        asyncio.create_task(_extract_turn_bg(payload.session_id, payload.turn_id))

    try:
        await _mirror_voice_turn_to_conversation(
            db=db,
            session=session,
            turn_id=payload.turn_id,
            user_message=payload.user_transcript_final,
            assistant_message=payload.assistant_response_final,
            interrupted=payload.interrupted,
            started_at=payload.started_at,
            ended_at=payload.ended_at,
            provider_meta_json=payload.provider_meta,
        )
    except Exception as exc:
        logger.warning(
            "voice.turn_conversation_mirror_failed session_id=%s turn_id=%s error=%s",
            session.session_id,
            payload.turn_id,
            exc,
        )
        await db.rollback()

    if session.mode == "onboarding":
        try:
            await onboard_chat_service.append_voice_turn(
                user_id=current_user_id,
                user_message=payload.user_transcript_final,
                assistant_message=payload.assistant_response_final,
                db=db,
            )
        except Exception as exc:
            logger.warning(
                "voice.turn_onboard_session_bridge_failed session_id=%s turn_id=%s error=%s",
                session.session_id,
                payload.turn_id,
                exc,
            )
            await db.rollback()
    elif session.mode == "listening_record":
        try:
            await onboard_chat_service.record_topics_from_turn(
                user_id=current_user_id,
                user_message=payload.user_transcript_final,
                assistant_message=payload.assistant_response_final,
                db=db,
            )
        except Exception as exc:
            logger.warning(
                "voice.turn_listening_topic_track_failed session_id=%s turn_id=%s error=%s",
                session.session_id,
                payload.turn_id,
                exc,
            )
            await db.rollback()
    elif session.mode == "companion":
        await _maybe_track_companion_archive_topics(
            db=db,
            user_id=current_user_id,
            user_message=payload.user_transcript_final,
            assistant_message=payload.assistant_response_final,
            session_id=session.session_id,
            turn_id=payload.turn_id,
        )

    memory_version = await voice_memory_service.get_memory_version(
        db=db,
        user_id=current_user_id,
        match_id=session.match_id,
    )

    covered_topics: list[str] | None = None
    can_extract: bool | None = None
    if session.mode in {"onboarding", "listening_record", "companion"}:
        try:
            state = await onboard_chat_service.get_state(user_id=current_user_id, db=db)
            if state is not None:
                covered_topics = list(state.covered_topics or [])
                can_extract = bool(state.can_extract)
        except Exception as exc:
            logger.warning(
                "voice.turn_covered_topics_read_failed session_id=%s error=%s",
                session.session_id,
                exc,
            )

    return VoiceTurnCommitResponse(
        session_id=payload.session_id,
        turn_id=payload.turn_id,
        accepted=result.accepted,
        extraction_status=result.extraction_status,
        memory_version=memory_version,
        covered_topics=covered_topics,
        can_extract=can_extract,
    )


@router.post("/text-turn")
async def text_turn(
    payload: VoiceTextTurnRequest,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> StreamingResponse:
    session = await voice_ledger_service.get_session(db=db, session_id=payload.session_id)
    if session is None or session.user_id != current_user_id:
        raise HTTPException(status_code=404, detail={"code": "VOICE_SESSION_NOT_FOUND", "message": "语音会话不存在"})

    text = payload.text.strip()
    if not text:
        raise HTTPException(status_code=422, detail={"code": "EMPTY_MESSAGE", "message": "消息不能为空"})

    if session.status != VOICE_SESSION_STATUS_ACTIVE:
        session = await voice_ledger_service.reactivate_session(
            db=db,
            session=session,
            provider_session_id=getattr(session, "provider_session_id", None),
        )

    if payload.turn_id:
        existing_turn = await db.scalar(
            select(VoiceTurn).where(
                VoiceTurn.session_id == session.session_id,
                VoiceTurn.turn_id == payload.turn_id,
            )
        )
        if existing_turn is not None:
            if existing_turn.user_transcript_final != text:
                raise HTTPException(
                    status_code=409,
                    detail={"code": "TURN_CONFLICT", "message": "同一 turn_id 内容冲突"},
                )
            try:
                await _mirror_voice_text_turn_to_conversation(
                    db=db,
                    session=session,
                    turn_id=existing_turn.turn_id,
                    user_message=existing_turn.user_transcript_final,
                    assistant_message=existing_turn.assistant_response_final,
                )
            except Exception as exc:
                logger.warning(
                    "voice.text_turn_replay_conversation_mirror_failed session_id=%s turn_id=%s error=%s",
                    session.session_id,
                    existing_turn.turn_id,
                    exc,
                )
                await db.rollback()

            memory_version = await voice_memory_service.get_memory_version(
                db=db,
                user_id=current_user_id,
                match_id=session.match_id,
            )

            async def replay_generator():
                assistant_message = existing_turn.assistant_response_final or ""
                if assistant_message:
                    yield f"data: {json.dumps({'type': 'delta', 'text': assistant_message}, ensure_ascii=False)}\n\n"
                replay_meta = {
                    "type": "meta",
                    "session_id": session.session_id,
                    "turn_id": existing_turn.turn_id,
                    "assistant_message": assistant_message,
                    "memory_version": memory_version,
                    "onboarding_meta": None,
                    "replayed": True,
                }
                yield f"data: {json.dumps(replay_meta, ensure_ascii=False)}\n\n"
                yield f"data: {json.dumps({'type': 'done'})}\n\n"

            return StreamingResponse(
                replay_generator(),
                media_type="text/event-stream",
                headers={
                    "Cache-Control": "no-cache",
                    "X-Accel-Buffering": "no",
                },
            )

    turns = await voice_ledger_service.list_recent_turns(db=db, session_id=session.session_id, limit=20)
    history: list[dict[str, str]] = []
    next_sequence_no = 1
    for turn in turns:
        history.append({"role": "user", "content": turn.user_transcript_final})
        if turn.assistant_response_final:
            history.append({"role": "assistant", "content": turn.assistant_response_final})
        next_sequence_no = max(next_sequence_no, turn.sequence_no + 1)
    history.append({"role": "user", "content": text})

    _voice_log(
        "voice.text_turn.requested",
        **_voice_log_fields(
            user_id=current_user_id,
            session_id=session.session_id,
            mode=session.mode,
            provider=session.provider,
            provider_session_id=getattr(session, "provider_session_id", None),
            match_id=session.match_id,
            user_text=text,
            outcome="requested",
        ),
    )

    async def event_generator():
        assistant_chunks: list[str] = []
        onboarding_meta: dict = {}
        delta_count = 0
        first_delta_logged = False

        try:
            if session.mode == "onboarding":
                onboard_session, _ = await onboard_chat_service.get_or_create_session(
                    user_id=current_user_id,
                    db=db,
                )
                stream = await onboard_chat_service.stream_chat_turn(
                    user_id=current_user_id,
                    user_message=text,
                    session_id=onboard_session.session_id,
                    db=db,
                )
                async for sse_line in stream:
                    for line in sse_line.splitlines():
                        line = line.strip()
                        if not line.startswith("data:"):
                            continue
                        raw = line[5:].strip()
                        if not raw:
                            continue
                        try:
                            event = json.loads(raw)
                        except json.JSONDecodeError:
                            continue
                        event_type = event.get("type")
                        if event_type == "delta":
                            text_chunk = str(event.get("text", ""))
                            assistant_chunks.append(text_chunk)
                            delta_count += 1
                            if text_chunk and not first_delta_logged:
                                _voice_log(
                                    "voice.text_turn.first_delta",
                                    **_voice_log_fields(
                                        user_id=current_user_id,
                                        session_id=session.session_id,
                                        mode=session.mode,
                                        provider=session.provider,
                                        provider_session_id=getattr(session, "provider_session_id", None),
                                        match_id=session.match_id,
                                        latency_ms=delta_count,
                                        outcome="first_delta",
                                    ),
                                )
                                first_delta_logged = True
                            yield sse_line
                        elif event_type == "meta":
                            onboarding_meta = event
                        elif event_type == "error":
                            yield sse_line
                            return
            elif session.mode == "listening_record":
                async for token in companion_service.stream_listening_reflection(
                    history=history,
                    user_id=current_user_id,
                    db=db,
                ):
                    assistant_chunks.append(token)
                    delta_count += 1
                    if token and not first_delta_logged:
                        _voice_log(
                            "voice.text_turn.first_delta",
                            **_voice_log_fields(
                                user_id=current_user_id,
                                session_id=session.session_id,
                                mode=session.mode,
                                provider=session.provider,
                                provider_session_id=getattr(session, "provider_session_id", None),
                                match_id=session.match_id,
                                latency_ms=delta_count,
                                outcome="first_delta",
                            ),
                        )
                        first_delta_logged = True
                    payload_str = json.dumps({"type": "delta", "text": token}, ensure_ascii=False)
                    yield f"data: {payload_str}\n\n"
            else:
                async for token in companion_service.stream_reply_for_history(
                    user_id=current_user_id,
                    history=history,
                    db=db,
                    match_id=session.match_id,
                ):
                    assistant_chunks.append(token)
                    delta_count += 1
                    if token and not first_delta_logged:
                        _voice_log(
                            "voice.text_turn.first_delta",
                            **_voice_log_fields(
                                user_id=current_user_id,
                                session_id=session.session_id,
                                mode=session.mode,
                                provider=session.provider,
                                provider_session_id=getattr(session, "provider_session_id", None),
                                match_id=session.match_id,
                                latency_ms=delta_count,
                                outcome="first_delta",
                            ),
                        )
                        first_delta_logged = True
                    payload_str = json.dumps({"type": "delta", "text": token}, ensure_ascii=False)
                    yield f"data: {payload_str}\n\n"
        except Exception as exc:
            logger.warning(
                "voice.text_turn_stream_failed session_id=%s error=%s",
                session.session_id, exc,
            )
            error_payload = json.dumps({"type": "error", "message": "AI 暂时不可用，请稍后重试"}, ensure_ascii=False)
            yield f"data: {error_payload}\n\n"
            return

        assistant_message = "".join(assistant_chunks).strip()
        if not assistant_message and session.mode == "onboarding":
            assistant_message = "我在，我们继续慢慢聊。"
        if not assistant_message and session.mode == "listening_record":
            assistant_message = "我听到了。你愿意的话，可以再多说一点，我会继续听。"

        _voice_log(
            "voice.text_turn.stream_completed",
            **_voice_log_fields(
                user_id=current_user_id,
                session_id=session.session_id,
                mode=session.mode,
                provider=session.provider,
                provider_session_id=getattr(session, "provider_session_id", None),
                match_id=session.match_id,
                user_text=text,
                assistant_text=assistant_message,
                latency_ms=delta_count,
                outcome="stream_completed",
            ),
        )

        now = datetime.now(UTC)
        turn_id = payload.turn_id or uuid4().hex

        result = await voice_ledger_service.commit_turn(
            db=db,
            session=session,
            turn_id=turn_id,
            sequence_no=max(getattr(session, "last_turn_seq", 0) + 1, next_sequence_no),
            user_transcript_final=text,
            assistant_response_final=assistant_message or None,
            interrupted=False,
            started_at=now,
            ended_at=now,
            provider_latency_ms=None,
            provider_meta_json={"source": "text_turn"},
        )
        if result.created and session.mode != "listening_record":
            asyncio.create_task(_extract_turn_bg(session.session_id, turn_id))

        try:
            await _mirror_voice_text_turn_to_conversation(
                db=db,
                session=session,
                user_message=text,
                assistant_message=assistant_message or None,
            )
        except Exception as exc:
            logger.warning(
                "voice.text_turn_conversation_mirror_failed session_id=%s error=%s",
                session.session_id, exc,
            )

        if session.mode == "listening_record":
            try:
<<<<<<< Updated upstream
                await _mirror_voice_text_turn_to_conversation(
                    db=db,
                    session=session,
                    turn_id=turn_id,
=======
                await onboard_chat_service.record_topics_from_turn(
                    user_id=current_user_id,
>>>>>>> Stashed changes
                    user_message=text,
                    assistant_message=assistant_message,
                    db=db,
<<<<<<< Updated upstream
                    session=session,
                    turn_id=turn_id,
                    user_message=text,
                    assistant_message=None,
=======
>>>>>>> Stashed changes
                )
            except Exception as exc:
                logger.warning(
                    "voice.text_turn_listening_topic_track_failed session_id=%s error=%s",
                    session.session_id,
                    exc,
                )
                await db.rollback()

        if session.mode == "companion" and assistant_message:
            await _maybe_track_companion_archive_topics(
                db=db,
                user_id=current_user_id,
                user_message=text,
                assistant_message=assistant_message,
                session_id=session.session_id,
                turn_id=turn_id,
            )

        memory_version = await voice_memory_service.get_memory_version(
            db=db,
            user_id=current_user_id,
            match_id=session.match_id,
        )

        if session.mode in {"onboarding", "listening_record", "companion"} and not onboarding_meta:
            try:
                state = await onboard_chat_service.get_state(user_id=current_user_id, db=db)
                if state is not None:
                    onboarding_meta = {
                        "covered_topics": list(state.covered_topics or []),
                        "can_extract": bool(state.can_extract),
                        "phase": state.phase,
                        "message_count": state.message_count,
                    }
            except Exception as exc:
                logger.warning(
                    "voice.text_turn_covered_topics_read_failed session_id=%s error=%s",
                    session.session_id,
                    exc,
                )

        meta_payload = json.dumps({
            "type": "meta",
            "session_id": session.session_id,
            "turn_id": turn_id,
            "assistant_message": assistant_message or "",
            "memory_version": memory_version,
            "onboarding_meta": onboarding_meta if onboarding_meta else None,
            "covered_topics": (onboarding_meta or {}).get("covered_topics"),
        }, ensure_ascii=False, default=str)
        _voice_log(
            "voice.text_turn.response_completed",
            **_voice_log_fields(
                user_id=current_user_id,
                session_id=session.session_id,
                turn_id=turn_id,
                mode=session.mode,
                provider=session.provider,
                provider_session_id=getattr(session, "provider_session_id", None),
                match_id=session.match_id,
                user_text=text,
                assistant_text=assistant_message,
                latency_ms=delta_count,
                outcome="response_completed",
            ),
        )
        yield f"data: {meta_payload}\n\n"
        yield f"data: {json.dumps({'type': 'done'})}\n\n"

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )


@router.post("/session/finalize", response_model=VoiceSessionFinalizeResponse)
async def finalize_session(
    payload: VoiceSessionFinalizeRequest,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> VoiceSessionFinalizeResponse:
    session = await voice_ledger_service.get_session(db=db, session_id=payload.session_id)
    if session is None or session.user_id != current_user_id:
        raise HTTPException(status_code=404, detail={"code": "VOICE_SESSION_NOT_FOUND", "message": "语音会话不存在"})

    pending_turns = await db.scalars(
        select(VoiceTurn)
        .where(
            VoiceTurn.session_id == session.session_id,
            VoiceTurn.extraction_status == VOICE_TURN_EXTRACTION_PENDING,
        )
        .order_by(VoiceTurn.sequence_no.asc())
    )
    for turn in list(pending_turns):
        await voice_memory_service.extract_for_turn(db=db, session_id=session.session_id, turn_id=turn.turn_id)

    if session.status == VOICE_SESSION_STATUS_ACTIVE:
        session = await voice_ledger_service.finalize_session(db=db, session=session)

    try:
        await _finalize_canonical_conversation_session(db=db, session_id=session.session_id)
    except Exception as exc:
        logger.warning(
            "voice.finalize_conversation_mirror_failed session_id=%s error=%s",
            session.session_id,
            exc,
        )

    summary_text = await voice_memory_service.build_session_summary(db=db, session_id=session.session_id)
    _, memory_version = await voice_memory_service.refresh_summary(
        db=db,
        user_id=session.user_id,
        match_id=session.match_id,
    )

    _voice_log(
        "voice.session.finalized",
        **_voice_log_fields(
            user_id=current_user_id,
            session_id=session.session_id,
            mode=session.mode,
            provider=session.provider,
            provider_session_id=getattr(session, "provider_session_id", None),
            match_id=session.match_id,
            outcome=payload.reason,
        ),
    )

    return VoiceSessionFinalizeResponse(
        session_id=session.session_id,
        status=session.status,
        memory_version=memory_version,
        summary_text=summary_text,
    )


@router.get("/session/latest", response_model=VoiceSessionDetailResponse)
async def get_latest_session(
    mode: str | None = None,
    current_user_id: Annotated[int, Depends(get_current_user)] = 0,
    db: Annotated[AsyncSession, Depends(get_db_session)] = None,
) -> VoiceSessionDetailResponse:
    session = await voice_ledger_service.get_latest_session(db=db, user_id=current_user_id, mode=mode)
    if session is None:
        raise HTTPException(status_code=404, detail={"code": "VOICE_SESSION_NOT_FOUND", "message": "语音会话不存在"})
    return await _build_session_detail_response(db=db, session=session, current_user_id=current_user_id)


@router.get("/session/{session_id}", response_model=VoiceSessionDetailResponse)
async def get_session(
    session_id: str,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> VoiceSessionDetailResponse:
    session = await voice_ledger_service.get_session(db=db, session_id=session_id)
    if session is None or session.user_id != current_user_id:
        raise HTTPException(status_code=404, detail={"code": "VOICE_SESSION_NOT_FOUND", "message": "语音会话不存在"})
    return await _build_session_detail_response(db=db, session=session, current_user_id=current_user_id)
