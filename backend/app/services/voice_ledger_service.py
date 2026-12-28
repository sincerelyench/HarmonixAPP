from dataclasses import dataclass
from typing import Any, cast
from datetime import UTC, datetime
from uuid import uuid4

from sqlalchemy import desc, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.voice import (
    VOICE_SESSION_STATUS_ACTIVE,
    VOICE_SESSION_STATUS_FINALIZED,
    VOICE_TURN_EXTRACTION_PENDING,
    VoiceSession,
    VoiceTurn,
)
from app.utils.logging import get_logger

logger = get_logger(__name__)


@dataclass(slots=True)
class TurnCommitResult:
    accepted: bool
    extraction_status: str
    created: bool


class VoiceLedgerService:
    async def create_session(
        self,
        *,
        db: AsyncSession,
        user_id: int,
        mode: str,
        provider: str,
        match_id: int | None,
        provider_session_id: str | None,
    ) -> VoiceSession:
        now = datetime.now(UTC)
        session = VoiceSession(
            session_id=uuid4().hex,
            user_id=user_id,
            mode=mode,
            provider=provider,
            match_id=match_id,
            provider_session_id=provider_session_id,
            status=VOICE_SESSION_STATUS_ACTIVE,
            started_at=now,
            last_turn_seq=0,
            last_ingested_at=None,
        )
        db.add(session)
        await db.flush()
        await db.commit()
        logger.info(
            "voice.ledger.session.created",
            extra={
                "fields": {
                    "event_name": "voice.ledger.session.created",
                    "session_id": session.session_id,
                    "user_id": user_id,
                    "mode": mode,
                    "provider": provider,
                    "provider_session_id": provider_session_id,
                    "match_id": match_id,
                    "outcome": "created",
                }
            },
        )
        return session

    async def get_session(self, *, db: AsyncSession, session_id: str) -> VoiceSession | None:
        row = await db.scalar(select(VoiceSession).where(VoiceSession.session_id == session_id))
        return row

    async def get_latest_session(
        self,
        *,
        db: AsyncSession,
        user_id: int,
        mode: str | None = None,
    ) -> VoiceSession | None:
        stmt = select(VoiceSession).where(VoiceSession.user_id == user_id)
        if mode is not None:
            stmt = stmt.where(VoiceSession.mode == mode)
        stmt = stmt.order_by(
            desc(VoiceSession.last_ingested_at),
            desc(VoiceSession.started_at),
        )
        return cast(VoiceSession | None, await db.scalar(stmt.limit(1)))

    async def reactivate_session(
        self,
        *,
        db: AsyncSession,
        session: VoiceSession,
        provider_session_id: str | None,
    ) -> VoiceSession:
        session.status = VOICE_SESSION_STATUS_ACTIVE
        session.finalized_at = cast(Any, None)
        session.provider_session_id = cast(Any, provider_session_id)
        await db.commit()
        logger.info(
            "voice.ledger.session.reactivated",
            extra={
                "fields": {
                    "event_name": "voice.ledger.session.reactivated",
                    "session_id": session.session_id,
                    "user_id": session.user_id,
                    "mode": session.mode,
                    "provider": session.provider,
                    "provider_session_id": provider_session_id,
                    "match_id": session.match_id,
                    "outcome": "reactivated",
                }
            },
        )
        return session

    async def commit_turn(
        self,
        *,
        db: AsyncSession,
        session: VoiceSession,
        turn_id: str,
        sequence_no: int,
        user_transcript_final: str,
        assistant_response_final: str | None,
        interrupted: bool,
        started_at: datetime,
        ended_at: datetime,
        provider_latency_ms: int | None,
        provider_meta_json: dict | None,
    ) -> TurnCommitResult:
        existing = await db.scalar(
            select(VoiceTurn).where(
                VoiceTurn.session_id == session.session_id,
                VoiceTurn.turn_id == turn_id,
            )
        )
        if existing is not None:
            same_payload = (
                existing.sequence_no == sequence_no
                and existing.user_transcript_final == user_transcript_final
                and existing.assistant_response_final == assistant_response_final
                and existing.interrupted == interrupted
            )
            if same_payload:
                logger.info(
                    "voice.ledger.turn.duplicate_accepted",
                    extra={
                        "fields": {
                            "event_name": "voice.ledger.turn.duplicate_accepted",
                            "session_id": session.session_id,
                            "turn_id": turn_id,
                            "sequence_no": sequence_no,
                            "user_id": session.user_id,
                            "match_id": session.match_id,
                            "interrupted": interrupted,
                            "accepted": True,
                            "created": False,
                            "outcome": "duplicate_accepted",
                        }
                    },
                )
                return TurnCommitResult(
                    accepted=True,
                    extraction_status=existing.extraction_status,
                    created=False,
                )
            logger.info(
                "voice.ledger.turn.conflict",
                extra={
                    "fields": {
                        "event_name": "voice.ledger.turn.conflict",
                        "session_id": session.session_id,
                        "turn_id": turn_id,
                        "sequence_no": sequence_no,
                        "user_id": session.user_id,
                        "match_id": session.match_id,
                        "interrupted": interrupted,
                        "accepted": False,
                        "created": False,
                        "outcome": "conflict",
                        "error_code": "TURN_CONFLICT",
                    }
                },
            )
            raise ValueError("TURN_CONFLICT")

        turn = VoiceTurn(
            session_id=session.session_id,
            turn_id=turn_id,
            user_id=session.user_id,
            match_id=session.match_id,
            sequence_no=sequence_no,
            user_transcript_final=user_transcript_final,
            assistant_response_final=assistant_response_final,
            interrupted=interrupted,
            started_at=started_at,
            ended_at=ended_at,
            provider_latency_ms=provider_latency_ms,
            provider_meta_json=provider_meta_json,
            ingested_at=datetime.now(UTC),
            extraction_status=VOICE_TURN_EXTRACTION_PENDING,
        )
        db.add(turn)

        session.last_turn_seq = max(session.last_turn_seq, sequence_no)
        session.last_ingested_at = datetime.now(UTC)

        try:
            await db.flush()
            await db.commit()
        except IntegrityError as exc:
            await db.rollback()
            logger.info(
                "voice.ledger.turn.conflict",
                extra={
                    "fields": {
                        "event_name": "voice.ledger.turn.conflict",
                        "session_id": session.session_id,
                        "turn_id": turn_id,
                        "sequence_no": sequence_no,
                        "user_id": session.user_id,
                        "match_id": session.match_id,
                        "interrupted": interrupted,
                        "accepted": False,
                        "created": False,
                        "outcome": "integrity_conflict",
                        "error_code": "TURN_CONFLICT",
                    }
                },
            )
            raise ValueError("TURN_CONFLICT") from exc

        logger.info(
            "voice.ledger.turn.created",
            extra={
                "fields": {
                    "event_name": "voice.ledger.turn.created",
                    "session_id": session.session_id,
                    "turn_id": turn_id,
                    "sequence_no": sequence_no,
                    "user_id": session.user_id,
                    "match_id": session.match_id,
                    "interrupted": interrupted,
                    "accepted": True,
                    "created": True,
                    "outcome": "created",
                }
            },
        )
        return TurnCommitResult(
            accepted=True,
            extraction_status=VOICE_TURN_EXTRACTION_PENDING,
            created=True,
        )

    async def finalize_session(
        self,
        *,
        db: AsyncSession,
        session: VoiceSession,
    ) -> VoiceSession:
        session.status = VOICE_SESSION_STATUS_FINALIZED
        session.finalized_at = datetime.now(UTC)
        await db.commit()
        logger.info(
            "voice.ledger.session.finalized",
            extra={
                "fields": {
                    "event_name": "voice.ledger.session.finalized",
                    "session_id": session.session_id,
                    "user_id": session.user_id,
                    "mode": session.mode,
                    "provider": session.provider,
                    "provider_session_id": session.provider_session_id,
                    "match_id": session.match_id,
                    "outcome": "finalized",
                }
            },
        )
        return session

    async def list_recent_turns(
        self,
        *,
        db: AsyncSession,
        session_id: str,
        limit: int = 20,
    ) -> list[VoiceTurn]:
        rows = await db.scalars(
            select(VoiceTurn)
            .where(VoiceTurn.session_id == session_id)
            .order_by(VoiceTurn.sequence_no.asc())
            .limit(limit)
        )
        return list(rows)


voice_ledger_service = VoiceLedgerService()
