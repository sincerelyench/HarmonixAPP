"""Schemas for AI Tab mode `ideal_girlfriend` (虚拟理想对象；文案随性别)."""

from datetime import datetime

from pydantic import BaseModel, Field


class IdealGirlfriendProfileResponse(BaseModel):
    user_id: int
    description: str = ""
    personality_tags: list[str] = Field(default_factory=list)
    personality_text: str = ""
    photo_url: str | None = None
    ready: bool = False
    updated_at: datetime | None = None


class IdealGirlfriendProfilePut(BaseModel):
    description: str = Field(default="", max_length=2000)
    personality_tags: list[str] = Field(default_factory=list, max_length=20)
    personality_text: str = Field(default="", max_length=1000)
    photo_url: str | None = Field(default=None, max_length=2048)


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
