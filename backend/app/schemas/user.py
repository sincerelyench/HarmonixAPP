from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


class UserProfilePatch(BaseModel):
    nickname: str | None = Field(default=None, max_length=40)
    gender: str | None = None
    age: int | None = Field(default=None, ge=18, le=100)
    location: str | None = None
    occupation: str | None = Field(default=None, max_length=60)
    # Restricted: clients may only advance init → intro_seen (P1-01).
    onboarding_stage: Literal["intro_seen"] | None = None


class UserOnboardRequest(BaseModel):
    # user_id is ignored server-side (JWT overrides); kept optional for
    # backward-compat with any existing clients that still send it.
    user_id: int | None = None
    # min_length relaxed: when a live session exists in Redis the backend uses
    # its history; the submitted string may be a short placeholder.
    chat_history: str = Field(default="", min_length=0)
    # Optional: if session_id provided, backend builds history from Redis session
    session_id: str | None = None


# ── Onboard Chat (live counsellor-paced session) ──────────────────────────────

class OnboardChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    session_id: str | None = None


class OnboardSessionHistoryItem(BaseModel):
    role: str   # "assistant" | "user"
    content: str


class OnboardInsightItem(BaseModel):
    topic: str
    dimension: str
    text: str


class OnboardSessionResponse(BaseModel):
    session_id: str
    opening_message: str
    covered_topics: list[str]
    insights: list[str] = []
    can_extract: bool
    phase: str
    message_count: int
    insights: list[OnboardInsightItem] = Field(default_factory=list)
    # Full conversation history — present when resuming an existing session,
    # empty list for brand-new sessions (opening_message carries the first AI turn).
    history: list[OnboardSessionHistoryItem] = []


class OnboardChatMeta(BaseModel):
    covered_topics: list[str]
    insights: list[str] = []
    can_extract: bool
    phase: str
    message_count: int
    insights: list[OnboardInsightItem] = Field(default_factory=list)


class TraitExtractionResult(BaseModel):
    extroversion: float = Field(ge=0.0, le=1.0)
    attachment_style: Literal["secure", "anxious", "avoidant", "disorganized"]
    communication_style: Literal["direct", "indirect", "expressive", "reserved"]
    love_language: Literal["words", "acts", "gifts", "time", "touch"]
    conflict_style: Literal["collaborative", "avoidant", "competitive", "accommodating"]
    financial_attitude: Literal["saver", "spender", "balanced", "risk_taker"]
    family_vision: str = Field(min_length=1)
    lifestyle: Literal["adventurous", "homebody", "balanced", "social"]
    marriage_priority: float = Field(ge=0.0, le=1.0)
    values: list[str] = Field(min_length=1, max_length=5)


class UserTraitItem(BaseModel):
    trait_key: str
    trait_value: float | None = None
    trait_text: str | None = None
    confidence: float | None = None
    # Freshness: when the trait was last confirmed still valid.
    # None = never re-validated since initial extraction.
    # Carried through _load_traits so LLM injection can warn about stale traits.
    # NOT used in scoring (scoring stays deterministic).
    last_validated_at: datetime | None = None


class UserOnboardResponse(BaseModel):
    user_id: int
    onboarding_stage: str
    traits: list[UserTraitItem]


class UserProfileResponse(BaseModel):
    id: int
    nickname: str | None
    gender: str | None
    age: int | None
    location: str | None
    occupation: str | None = None
    avatar_url: str | None = None
    verification_status: str = "unverified"
    onboarding_stage: str
    traits: list[UserTraitItem]


class AvatarUploadResponse(BaseModel):
    avatar_url: str


class RelationshipProfilePatch(BaseModel):
    self_profile: list[str] | None = Field(default=None, max_length=20)
    ideal_partner_profile: list[str] | None = Field(default=None, max_length=20)
    relationship_priorities: list[str] | None = Field(default=None, max_length=20)
    growth_plan: list[str] | None = Field(default=None, max_length=20)


class RelationshipProfileResponse(BaseModel):
    user_id: int
    self_profile: list[str]
    ideal_partner_profile: list[str]
    relationship_priorities: list[str]
    growth_plan: list[str]
    source: str
    updated_at: datetime | None = None


class UserSettingsResponse(BaseModel):
    user_id: int
    notify_new_match: bool
    notify_message: bool
    notify_system: bool
    privacy_discoverable: bool
    privacy_show_avatar_to_unmatched: bool
    privacy_show_online_status: bool
    consent_share_photo: bool = False
    consent_share_avatar: bool = False
    updated_at: datetime | None = None


class UserSettingsPatch(BaseModel):
    notify_new_match: bool | None = None
    notify_message: bool | None = None
    notify_system: bool | None = None
    privacy_discoverable: bool | None = None
    privacy_show_avatar_to_unmatched: bool | None = None
    privacy_show_online_status: bool | None = None
    consent_share_photo: bool | None = None
    consent_share_avatar: bool | None = None
