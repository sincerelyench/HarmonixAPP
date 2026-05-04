from datetime import datetime

from sqlalchemy import BigInteger, ForeignKey, Index, Integer, String, Text, UniqueConstraint
from sqlalchemy.dialects.postgresql import JSONB, TIMESTAMP
from sqlalchemy.orm import Mapped, mapped_column

from app.db.database import Base


AI_SESSION_STATUS_ACTIVE = "active"
AI_SESSION_STATUS_FINALIZED = "finalized"
AI_SESSION_STATUS_ARCHIVED = "archived"

AI_TURN_ROLE_USER = "user"
AI_TURN_ROLE_ASSISTANT = "assistant"
AI_TURN_ROLE_SYSTEM = "system"

AI_TURN_CHANNEL_TEXT = "text"
AI_TURN_CHANNEL_VOICE = "voice"


class AISession(Base):
    __tablename__ = "ai_sessions"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    session_id: Mapped[str] = mapped_column(String(64), nullable=False, unique=True, index=True)
    user_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    mode: Mapped[str] = mapped_column(String(32), nullable=False, default="companion")
    status: Mapped[str] = mapped_column(String(16), nullable=False, default=AI_SESSION_STATUS_ACTIVE)
    title: Mapped[str] = mapped_column(String(200), nullable=True)
    match_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("matches.id", ondelete="CASCADE"), nullable=True, index=True
    )
    metadata_json: Mapped[dict] = mapped_column(JSONB, nullable=True)
    created_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), nullable=False)
    finalized_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), nullable=True)
    last_turn_seq: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    last_turn_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), nullable=True)

    __table_args__ = (
        Index("idx_ai_session_user_updated", "user_id", "updated_at"),
    )


class AITurn(Base):
    __tablename__ = "ai_turns"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    turn_id: Mapped[str] = mapped_column(String(64), nullable=False)
    session_id: Mapped[str] = mapped_column(
        String(64),
        ForeignKey("ai_sessions.session_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    user_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    match_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("matches.id", ondelete="CASCADE"), nullable=True, index=True
    )
    sequence_no: Mapped[int] = mapped_column(Integer, nullable=False)
    role: Mapped[str] = mapped_column(String(16), nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    input_channel: Mapped[str] = mapped_column(String(16), nullable=False, default=AI_TURN_CHANNEL_TEXT)
    interrupted: Mapped[bool] = mapped_column(nullable=False, default=False)
    started_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), nullable=False)
    ended_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), nullable=False)
    provider_meta_json: Mapped[dict] = mapped_column(JSONB, nullable=True)
    created_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), nullable=False)

    __table_args__ = (
        UniqueConstraint("session_id", "turn_id", name="uq_ai_turn_session_turn"),
        UniqueConstraint("session_id", "sequence_no", name="uq_ai_turn_session_seq"),
        Index("idx_ai_turn_user_created", "user_id", "created_at"),
    )
