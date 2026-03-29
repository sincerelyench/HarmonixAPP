from typing import Literal

from pydantic import BaseModel, Field


class UserProfilePatch(BaseModel):
    nickname: str | None = Field(default=None, max_length=40)
    gender: str | None = None
    age: int | None = Field(default=None, ge=18, le=100)
    location: str | None = None


class UserOnboardRequest(BaseModel):
    user_id: int
    chat_history: str = Field(min_length=20)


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
    onboarding_stage: str
    traits: list[UserTraitItem]
