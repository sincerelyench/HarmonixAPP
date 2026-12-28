from datetime import datetime

from sqlalchemy import BigInteger, Boolean, Float, ForeignKey, Integer, String, Text
from sqlalchemy.dialects.postgresql import ARRAY, JSONB, TIMESTAMP
from sqlalchemy.orm import Mapped, mapped_column

from app.db.database import Base


class Match(Base):
    __tablename__ = "matches"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    user_low: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.id"), index=True
    )
    user_high: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.id"), index=True
    )
    score: Mapped[float] = mapped_column(Float, nullable=True)
    status: Mapped[str] = mapped_column(String, default="pending")
    score_breakdown: Mapped[dict] = mapped_column(JSONB, nullable=True)
    ai_reason_text: Mapped[str] = mapped_column(String, nullable=True)
    # R-C2: Track per-user interest confirmations in dedicated boolean columns
    # instead of embedding them in score_breakdown (which is typed dict[str,float]).
    confirmed_by_low: Mapped[bool] = mapped_column(
        Boolean, default=False, nullable=False
    )
    confirmed_by_high: Mapped[bool] = mapped_column(
        Boolean, default=False, nullable=False
    )
    # EI: per-user decline flags (recipient passed on the other side's interest).
    declined_by_low: Mapped[bool] = mapped_column(
        Boolean, default=False, nullable=False
    )
    declined_by_high: Mapped[bool] = mapped_column(
        Boolean, default=False, nullable=False
    )
    # EI: read receipts — when each user last viewed the OTHER side's expressed
    # interest. seen_by_low_at = when user_low saw user_high's interest.
    seen_by_low_at: Mapped[datetime] = mapped_column(
        TIMESTAMP(timezone=True), nullable=True
    )
    seen_by_high_at: Mapped[datetime] = mapped_column(
        TIMESTAMP(timezone=True), nullable=True
    )
    # P1-5: Priority ordering set by the requesting user; NULL = unset.
    interest_priority: Mapped[int] = mapped_column(Integer, nullable=True)
    # P1-5: Deadline for the other party to respond; NULL = no deadline.
    wait_deadline: Mapped[datetime] = mapped_column(
        TIMESTAMP(timezone=True), nullable=True
    )
    # M5: User feedback on a match (stored here; not a separate table)
    feedback_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    feedback_tags: Mapped[list[str] | None] = mapped_column(ARRAY(Text), nullable=True)
    # heartbeat → closed reason: success (成功结束) | exit (一方退出). Null while open.
    close_reason: Mapped[str | None] = mapped_column(String, nullable=True)
    # 合拍 chat application. Does not change match status.
    chat_requested_by_low: Mapped[bool] = mapped_column(
        Boolean, default=False, nullable=False
    )
    chat_requested_by_high: Mapped[bool] = mapped_column(
        Boolean, default=False, nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(
        TIMESTAMP(timezone=True), nullable=True
    )
    updated_at: Mapped[datetime] = mapped_column(
        TIMESTAMP(timezone=True), nullable=True
    )


class HeartbeatMessage(Base):
    __tablename__ = "heartbeat_messages"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    match_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("matches.id", ondelete="CASCADE"), nullable=False, index=True
    )
    sender_user_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    content: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), nullable=True)
    read_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), nullable=True)


class HarmonyMessage(Base):
    """User-authored messages in 合拍, before heartbeat. No assistant rows."""

    __tablename__ = "harmony_messages"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    match_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("matches.id", ondelete="CASCADE"), nullable=False, index=True
    )
    sender_user_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    content: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), nullable=True)
