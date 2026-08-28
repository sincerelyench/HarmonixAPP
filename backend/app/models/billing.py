"""Match monetization: plans A/C memberships + B per-action unlocks/slots."""

from datetime import datetime

from sqlalchemy import BigInteger, Boolean, Integer, Numeric, String, Text
from sqlalchemy import ForeignKey
from sqlalchemy.dialects.postgresql import TIMESTAMP
from sqlalchemy.orm import Mapped, mapped_column

from app.db.database import Base


class MatchBillingMembership(Base):
    __tablename__ = "match_billing_memberships"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    plan_code: Mapped[str] = mapped_column(String(32), nullable=False)
    price_yuan: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    payment_mode: Mapped[str] = mapped_column(String(16), nullable=False, default="demo")
    started_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), nullable=False)
    expires_at: Mapped[datetime | None] = mapped_column(TIMESTAMP(timezone=True), nullable=True)
    refund_promise: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    refund_status: Mapped[str] = mapped_column(String(32), nullable=False, default="none")
    created_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), nullable=False)


class MatchPhotoUnlock(Base):
    __tablename__ = "match_photo_unlocks"

    user_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    candidate_user_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    price_yuan: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False, default=10)
    payment_mode: Mapped[str] = mapped_column(String(16), nullable=False, default="demo")
    unlocked_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), nullable=False)


class MatchSlotPurchase(Base):
    __tablename__ = "match_slot_purchases"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    slots_added: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    price_yuan: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False, default=10)
    payment_mode: Mapped[str] = mapped_column(String(16), nullable=False, default="demo")
    created_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), nullable=False)
