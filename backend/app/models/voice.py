from datetime import datetime

from sqlalchemy import BigInteger, Boolean, ForeignKey, Index, Integer, String, Text, UniqueConstraint
from sqlalchemy.dialects.postgresql import JSONB, TIMESTAMP
from sqlalchemy.orm import Mapped, mapped_column

from app.db.database import Base


VOICE_SESSION_STATUS_ACTIVE = "active"
VOICE_SESSION_STATUS_FINALIZED = "finalized"
VOICE_SESSION_STATUS_EXPIRED = "expired"
VOICE_SESSION_STATUS_FAILED = "failed"

VOICE_TURN_EXTRACTION_PENDING = "pending"
VOICE_TURN_EXTRACTION_DONE = "done"
VOICE_TURN_EXTRACTION_FAILED = "failed"


class VoiceSession(Base):
    __tablename__ = "voice_sessions"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    session_id: Mapped[str] = mapped_column(String(64), nullable=False, unique=True, index=True)
    user_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    mode: Mapped[str] = mapped_column(String(32), nullable=False, default="companion")
    match_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("matches.id", ondelete="CASCADE"), nullable=True, index=True
    )
    provider: Mapped[str] = mapped_column(String(64), nullable=False)
    provider_session_id: Mapped[str | None] = mapped_column(String(128), nullable=True)
    status: Mapped[str] = mapped_column(String(16), nullable=False, default=VOICE_SESSION_STATUS_ACTIVE)
    started_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), nullable=False)
    finalized_at: Mapped[datetime | None] = mapped_column(
        TIMESTAMP(timezone=True), nullable=True
    )
    last_turn_seq: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    last_ingested_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), nullable=True)


class VoiceTurn(Base):
    __tablename__ = "voice_turns"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    session_id: Mapped[str] = mapped_column(
        String(64),
        ForeignKey("voice_sessions.session_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    turn_id: Mapped[str] = mapped_column(String(64), nullable=False)
    user_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    match_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("matches.id", ondelete="CASCADE"), nullable=True, index=True
    )
    sequence_no: Mapped[int] = mapped_column(Integer, nullable=False)
    user_transcript_final: Mapped[str] = mapped_column(Text, nullable=False)
    assistant_response_final: Mapped[str] = mapped_column(Text, nullable=True)
    interrupted: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    started_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), nullable=False)
    ended_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), nullable=False)
    provider_latency_ms: Mapped[int] = mapped_column(Integer, nullable=True)
    provider_meta_json: Mapped[dict] = mapped_column(JSONB, nullable=True)
    ingested_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), nullable=False)
    extraction_status: Mapped[str] = mapped_column(
        String(16),
        nullable=False,
        default=VOICE_TURN_EXTRACTION_PENDING,
    )

    __table_args__ = (
        UniqueConstraint("session_id", "turn_id", name="uq_voice_turn_session_turn"),
        UniqueConstraint("session_id", "sequence_no", name="uq_voice_turn_session_seq"),
        Index("idx_voice_turn_user_ingested", "user_id", "ingested_at"),
    )


class UserMemorySummary(Base):
    __tablename__ = "user_memory_summaries"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    match_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("matches.id", ondelete="CASCADE"), nullable=True, index=True
    )
    scope: Mapped[str] = mapped_column(String(32), nullable=False, default="user")
    summary_text: Mapped[str] = mapped_column(Text, nullable=False)
    memory_version: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    updated_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), nullable=False)

    __table_args__ = (
        UniqueConstraint("user_id", "match_id", "scope", name="uq_user_memory_summary_scope"),
    )
