from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field


class ConversationSessionCreateRequest(BaseModel):
    mode: str = Field(default="companion", min_length=1, max_length=32)
    title: str | None = Field(default=None, max_length=200)
    match_id: int | None = None
    metadata: dict[str, Any] | None = None


class ConversationTurnCreateRequest(BaseModel):
    turn_id: str | None = Field(default=None, min_length=1, max_length=64)
    role: str = Field(min_length=1, max_length=16)
    content: str = Field(min_length=1, max_length=8000)
    input_channel: str = Field(default="text", min_length=1, max_length=16)
    interrupted: bool = False
    started_at: datetime | None = None
    ended_at: datetime | None = None
    provider_meta: dict[str, Any] | None = None


class ConversationTurnItem(BaseModel):
    turn_id: str
    sequence_no: int
    role: str
    content: str
    input_channel: str
    interrupted: bool
    started_at: datetime
    ended_at: datetime
    created_at: datetime


class ConversationSessionItem(BaseModel):
    session_id: str
    user_id: int
    mode: str
    status: str
    title: str | None
    match_id: int | None
    metadata: dict[str, Any] | None
    created_at: datetime
    updated_at: datetime
    finalized_at: datetime | None
    last_turn_seq: int
    last_turn_at: datetime | None


class ConversationSessionDetailResponse(ConversationSessionItem):
    turns: list[ConversationTurnItem]


class ConversationTurnCreateResponse(BaseModel):
    session_id: str
    turn: ConversationTurnItem


class ConversationSessionFinalizeRequest(BaseModel):
    reason: str = Field(default="user_ended", min_length=1, max_length=64)


class ConversationSessionFinalizeResponse(BaseModel):
    session_id: str
    status: str
    finalized_at: datetime


# ── Delete / Clear ────────────────────────────────────────────────────────────


class ConversationSessionDeleteResponse(BaseModel):
    session_id: str
    archived: bool
    has_onboarding_risk: bool
    has_memory_risk: bool
    warning_message: str | None = None


class ConversationClearSessionsResponse(BaseModel):
    total_sessions: int
    archived_count: int
    onboarding_risk_count: int
    memory_risk_count: int
    warning_message: str
