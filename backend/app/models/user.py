from datetime import datetime

from pgvector.sqlalchemy import Vector
from sqlalchemy import BigInteger, Boolean, Float, Integer, String, Text
from sqlalchemy import ForeignKey
from sqlalchemy.dialects.postgresql import JSONB, TIMESTAMP
from sqlalchemy.orm import Mapped, mapped_column

from app.db.database import Base

# ── Memory layer / type constants ─────────────────────────────────────────────
# Layer: scoping of the memory record
MEMORY_LAYER_USER         = "user"          # cross-session, per user
MEMORY_LAYER_RELATIONSHIP = "relationship"  # per match pair
MEMORY_LAYER_PRIVATE      = "private"       # system-only insights, not shown to user

# Type: semantic classification (what kind of information)
MEMORY_TYPE_PREFERENCE = "preference"  # communication style, habits, values
MEMORY_TYPE_FEEDBACK   = "feedback"    # corrections / confirmations of system behaviour
MEMORY_TYPE_CONTEXT    = "context"     # life events, current state, cannot be inferred
MEMORY_TYPE_REFERENCE  = "reference"   # external references, favourite spots, social

TRAIT_REFRESH_STATUS_PENDING = "pending"
TRAIT_REFRESH_STATUS_CONFIRMED = "confirmed"
TRAIT_REFRESH_STATUS_REJECTED = "rejected"
TRAIT_REFRESH_STATUS_APPLIED = "applied"


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    openid: Mapped[str] = mapped_column(Text, nullable=True, unique=True, index=True)
    phone: Mapped[str] = mapped_column(Text, nullable=True)  # WeChat-bound mobile (P1-06)
    nickname: Mapped[str] = mapped_column(Text, nullable=True)
    gender: Mapped[str] = mapped_column(Text, nullable=True)
    age: Mapped[int] = mapped_column(Integer, nullable=True)
    location: Mapped[str] = mapped_column(Text, nullable=True)
    # B1: match-card profile fields. Nullable until provided by the user.
    occupation: Mapped[str] = mapped_column(Text, nullable=True)
    avatar_url: Mapped[str] = mapped_column(Text, nullable=True)
    verification_status: Mapped[str] = mapped_column(Text, default="unverified")
    onboarding_stage: Mapped[str] = mapped_column(Text, default="init")
    # Set when a user has confirmed heartbeat; uses BigInteger to match BIGSERIAL PKs.
    heartbeat_match_id: Mapped[int] = mapped_column(BigInteger, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        TIMESTAMP(timezone=True), nullable=True
    )
    updated_at: Mapped[datetime] = mapped_column(
        TIMESTAMP(timezone=True), nullable=True
    )


class UserTrait(Base):
    __tablename__ = "user_traits"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    trait_key: Mapped[str] = mapped_column(String, nullable=False)
    trait_value: Mapped[float] = mapped_column(Float, nullable=True)
    trait_text: Mapped[str] = mapped_column(Text, nullable=True)
    confidence: Mapped[float] = mapped_column(Float, nullable=True)
    updated_at: Mapped[datetime] = mapped_column(
        TIMESTAMP(timezone=True), nullable=True
    )
    # Freshness tracking: when was this trait last confirmed still valid.
    # NULL means "never re-validated since initial extraction".
    last_validated_at: Mapped[datetime] = mapped_column(
        TIMESTAMP(timezone=True), nullable=True
    )


class UserEmbedding(Base):
    __tablename__ = "user_embeddings"

    user_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    embedding: Mapped[list] = mapped_column(Vector(2048), nullable=False)
    model_name: Mapped[str] = mapped_column(String(128), nullable=False, default="legacy")
    embedding_dim: Mapped[int] = mapped_column(Integer, nullable=False, default=2048)
    content_hash: Mapped[str] = mapped_column(String(64), nullable=False, default="")
    schema_version: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    updated_at: Mapped[datetime] = mapped_column(
        TIMESTAMP(timezone=True), nullable=True
    )


class UserRelationshipProfile(Base):
    __tablename__ = "user_relationship_profiles"

    user_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    self_profile: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)
    ideal_partner_profile: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)
    relationship_priorities: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)
    growth_plan: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)
    source: Mapped[str] = mapped_column(String(32), nullable=False, default="derived")
    created_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), nullable=True)


class UserIdealGirlfriendProfile(Base):
    """User-authored virtual ideal girlfriend persona (AI Tab mode).

    Separate from matching `ideal_partner_profile` tags. Not used for scoring /
    ranking / match state transitions.
    """

    __tablename__ = "user_ideal_girlfriend_profiles"

    user_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    personality_tags: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)
    personality_text: Mapped[str] = mapped_column(Text, nullable=False, default="")
    photo_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), nullable=True)


class MatchPreferences(Base):
    __tablename__ = "match_preferences"

    user_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    min_age: Mapped[int] = mapped_column(Integer, nullable=True)
    max_age: Mapped[int] = mapped_column(Integer, nullable=True)
    preferred_gender: Mapped[str] = mapped_column(Text, nullable=True)
    preferred_locations: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)
    dealbreakers: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)
    priority_tags: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)
    created_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), nullable=True)


class UserSettings(Base):
    """Per-user account preferences: notifications + privacy toggles.

    Stored separately from the dating profile so settings can evolve without
    touching the modeling/onboarding tables. All toggles default to "on" so a
    freshly created user has sensible, non-restrictive defaults.
    """

    __tablename__ = "user_settings"

    user_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    # Notifications
    notify_new_match: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    notify_message: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    notify_system: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    # Privacy
    privacy_discoverable: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    privacy_show_avatar_to_unmatched: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True
    )
    privacy_show_online_status: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True
    )
    # Intro consent (P1-02): optional photo / virtual-avatar sharing.
    consent_share_photo: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    consent_share_avatar: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), nullable=True)


class UserDeviceProfile(Base):
    """Consent-gated summary of phone data used to write a long personal portrait.

    Stores only aggregated facts (counts, keywords, app usage minutes, user
    confirmed name/address). Never stores SMS bodies, contact details, photo or
    file content.
    """

    __tablename__ = "user_device_profiles"

    user_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    consents: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)
    facts: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)
    profile_text: Mapped[str] = mapped_column(Text, nullable=False, default="")
    generated_at: Mapped[datetime] = mapped_column(
        TIMESTAMP(timezone=True), nullable=True
    )
    updated_at: Mapped[datetime] = mapped_column(
        TIMESTAMP(timezone=True), nullable=True
    )


class UserMemory(Base):
    """
    Persistent episodic memory for a user (or a user-pair relationship).

    Design principles (from memory system design doc):
    - Only store information that CANNOT be derived from profile or chat history.
    - `description` is a one-line retrieval hook containing searchable keywords.
    - `content` is the full detail, loaded on demand.
    - `layer` scopes the memory: "user" (cross-session), "relationship" (per match pair),
      "private" (system-only, never surfaced to user).
    - `memory_type` classifies semantics: preference / feedback / context / reference.
    - `confidence` gates writes: anything below 0.5 should not be stored.
    - `last_validated_at` enables freshness warnings when injecting into LLM context.
    - `expires_at` (optional) — context memories decay; preference/feedback are eternal.
    - Soft-deleted via `is_deleted`; never hard-deleted so audit history is preserved.
    """

    __tablename__ = "user_memories"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    # For relationship-scoped memories; NULL for user-scoped memories.
    match_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("matches.id", ondelete="CASCADE"), nullable=True, index=True
    )

    # Scoping / classification
    layer: Mapped[str] = mapped_column(String(32), nullable=False)       # MEMORY_LAYER_*
    memory_type: Mapped[str] = mapped_column(String(32), nullable=False)  # MEMORY_TYPE_*

    # Core fields
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    # One-line hook sentence for retrieval — must contain searchable keywords.
    description: Mapped[str] = mapped_column(String(500), nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)

    # Provenance
    # Where this memory was extracted from:
    #   chat_extraction | behavior_analysis | user_explicit
    #   profile_inference | date_feedback | match_feedback | system_observation
    source: Mapped[str] = mapped_column(String(64), nullable=False)
    confidence: Mapped[float] = mapped_column(Float, nullable=False)

    # Lifecycle
    created_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), nullable=False)
    last_validated_at: Mapped[datetime] = mapped_column(
        TIMESTAMP(timezone=True), nullable=True
    )
    # NULL = no expiry (preference / feedback).
    expires_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), nullable=True)
    is_deleted: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0
    )


class UserTraitRefreshCandidate(Base):
    __tablename__ = "user_trait_refresh_candidates"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    session_id: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    source_mode: Mapped[str] = mapped_column(String(32), nullable=False)
    trait_key: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    proposed_value_text: Mapped[str] = mapped_column(Text, nullable=True)
    proposed_value_number: Mapped[float] = mapped_column(Float, nullable=True)
    confidence: Mapped[float] = mapped_column(Float, nullable=False)
    evidence_snippet: Mapped[str] = mapped_column(Text, nullable=False)
    evidence_turn_ids: Mapped[list] = mapped_column(JSONB, nullable=True)
    status: Mapped[str] = mapped_column(String(16), nullable=False, default=TRAIT_REFRESH_STATUS_PENDING)
    first_seen_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), nullable=False)
    last_seen_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), nullable=False)
    created_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), nullable=False)
