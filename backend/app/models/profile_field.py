"""Persistence models for V1.1 field-level profile coverage."""

from __future__ import annotations

from datetime import datetime
from typing import Any

from sqlalchemy import BigInteger, Boolean, ForeignKey, Index, String, Text, UniqueConstraint
from sqlalchemy.dialects.postgresql import JSONB, TIMESTAMP
from sqlalchemy.orm import Mapped, mapped_column

from app.db.database import Base


class UserProfileField(Base):
    """Latest state per (user, field_key). History lives in events."""

    __tablename__ = "user_profile_fields"
    __table_args__ = (
        UniqueConstraint("user_id", "field_key", name="uq_user_profile_fields_user_field"),
        Index("idx_user_profile_fields_user_status", "user_id", "status"),
    )

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    field_key: Mapped[str] = mapped_column(String(64), nullable=False)
    profile_layer: Mapped[str] = mapped_column(String(2), nullable=False)
    value: Mapped[Any] = mapped_column(JSONB, nullable=True)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="unknown")
    source_type: Mapped[str] = mapped_column(String(16), nullable=False, default="D")
    evidence_turn_ids: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)
    consent_scope: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)
    visibility: Mapped[str] = mapped_column(String(32), nullable=False, default="match_summary")
    created_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), nullable=True)


class UserProfileFieldEvent(Base):
    """Append-only audit trail for field extraction/confirmation/correction/deletion."""

    __tablename__ = "user_profile_field_events"
    __table_args__ = (
        Index("idx_user_profile_field_events_user_field", "user_id", "field_key", "created_at"),
    )

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    field_key: Mapped[str] = mapped_column(String(64), nullable=False)
    event_type: Mapped[str] = mapped_column(String(32), nullable=False)
    old_value: Mapped[Any] = mapped_column(JSONB, nullable=True)
    new_value: Mapped[Any] = mapped_column(JSONB, nullable=True)
    old_status: Mapped[str | None] = mapped_column(String(20), nullable=True)
    new_status: Mapped[str | None] = mapped_column(String(20), nullable=True)
    source_type: Mapped[str | None] = mapped_column(String(16), nullable=True)
    evidence_turn_ids: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)
    actor: Mapped[str] = mapped_column(String(16), nullable=False, default="user")
    session_id: Mapped[str | None] = mapped_column(String(128), nullable=True)
    note: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), nullable=True)


class UserProfileConsent(Base):
    """User-level consent scopes for profile field processing/sharing."""

    __tablename__ = "user_profile_consents"

    user_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    allowed_scopes: Mapped[list] = mapped_column(
        JSONB, nullable=False, default=lambda: ["onboarding", "matching", "ai_coaching"]
    )
    revoked_scopes: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)
    ai_processing_allowed: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    updated_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), nullable=True)
