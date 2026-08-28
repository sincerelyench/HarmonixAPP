"""Schemas for AI Tab mode `ideal_girlfriend` (虚拟理想对象；文案随性别)."""

from datetime import datetime

from pydantic import BaseModel, Field


class IdealGirlfriendPortraitGrounding(BaseModel):
    """Sources from archive three pillars (not for match scoring).

    Virtual partner initial persona prefers `ideal_partner_profile`.
    """

    self_profile: list[str] = Field(default_factory=list)
    ideal_partner_profile: list[str] = Field(default_factory=list)
    relationship_priorities: list[str] = Field(default_factory=list)
    trait_highlights: list[str] = Field(default_factory=list)
    source: str = "derived"


class IdealGirlfriendProfileResponse(BaseModel):
    user_id: int
    description: str = ""
    personality_tags: list[str] = Field(default_factory=list)
    personality_text: str = ""
    photo_url: str | None = None
    ready: bool = False
    updated_at: datetime | None = None
    # Portrait-derived suggestions (may prefill empty fields).
    portrait: IdealGirlfriendPortraitGrounding = Field(
        default_factory=IdealGirlfriendPortraitGrounding
    )
    suggested_personality_tags: list[str] = Field(default_factory=list)
    suggested_personality_text: str = ""
    suggested_description: str = ""
    # Effective persona used for chat (portrait-first for personality).
    effective_personality_tags: list[str] = Field(default_factory=list)
    effective_personality_text: str = ""
    effective_description: str = ""
    personality_from_portrait: bool = False


class IdealGirlfriendProfilePut(BaseModel):
    description: str = Field(default="", max_length=2000)
    personality_tags: list[str] = Field(default_factory=list, max_length=20)
    personality_text: str = Field(default="", max_length=1000)
    photo_url: str | None = Field(default=None, max_length=2048)
    """When true, refill empty personality fields from portrait on save."""
    apply_portrait: bool = False


class IdealGirlfriendPhotoResponse(BaseModel):
    photo_url: str
    profile: IdealGirlfriendProfileResponse


class IdealGirlfriendChatRequest(BaseModel):
    message: str
    session_id: str | None = None


class IdealGirlfriendSessionResponse(BaseModel):
    session_id: str
    message_count: int
    history: list[dict[str, str]]
    opening_message: str | None = None
    profile_ready: bool = False
    """Virtual persona avatar URL when the user uploaded a reference photo."""
    photo_url: str | None = None
