from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, Field


class VoiceBootstrapRequest(BaseModel):
    session_id: str | None = Field(default=None, min_length=1, max_length=64)
    mode: Literal["companion", "listening_record", "onboarding"] = "companion"
    match_id: int | None = None
    provider: str = Field(default="doubao-realtime", min_length=1, max_length=64)


class ProviderSessionInfo(BaseModel):
    provider: str
    connection_mode: str
    ws_url: str | None = None
    ws_uri: str | None = None
    api_key: str | None = None
    app_id: str | None = None
    app_key: str | None = None
    access_token: str | None = None
    resource_id: str | None = None
    session_token: str | None = None
    expires_at: datetime | None = None
    provider_session_id: str | None = None
    start_engine_payload: dict[str, Any] | None = None


class VoiceMemoryContext(BaseModel):
    summary_text: str
    memory_version: int
    trait_freshness: str = ""


class VoiceSystemPolicy(BaseModel):
    reply_style: str = "warm_concise"
    interruptible: bool = True
    no_scoring: bool = True


class VoiceBootstrapResponse(BaseModel):
    session_id: str
    mode: str
    provider_session: ProviderSessionInfo
    memory_context: VoiceMemoryContext
    system_policy: VoiceSystemPolicy
    conversation_context: dict[str, Any] | None = None


class VoiceSessionOpenRequest(BaseModel):
    mode: Literal["companion", "listening_record", "onboarding"] = "companion"
    match_id: int | None = None
    provider: str = Field(default="doubao-realtime", min_length=1, max_length=64)


class VoiceSessionOpenResponse(BaseModel):
    session_id: str
    mode: str
    conversation_context: dict[str, Any] | None = None


class VoiceTurnCommitRequest(BaseModel):
    session_id: str = Field(min_length=1, max_length=64)
    turn_id: str = Field(min_length=1, max_length=64)
    sequence_no: int = Field(ge=1)
    user_transcript_final: str = Field(min_length=1, max_length=8000)
    assistant_response_final: str | None = Field(default=None, max_length=8000)
    interrupted: bool = False
    started_at: datetime
    ended_at: datetime
    provider_meta: dict[str, Any] | None = None


class VoiceTurnCommitResponse(BaseModel):
    session_id: str
    turn_id: str
    accepted: bool
    extraction_status: str
    memory_version: int
    covered_topics: list[str] | None = None
    can_extract: bool | None = None


class VoiceSessionFinalizeRequest(BaseModel):
    session_id: str = Field(min_length=1, max_length=64)
    reason: str = Field(default="user_ended", min_length=1, max_length=64)


class VoiceSessionFinalizeResponse(BaseModel):
    session_id: str
    status: str
    memory_version: int
    summary_text: str


class VoiceSessionTurnItem(BaseModel):
    turn_id: str
    sequence_no: int
    user_transcript_final: str
    assistant_response_final: str | None
    interrupted: bool
    ended_at: datetime


class VoiceSessionDetailResponse(BaseModel):
    session_id: str
    user_id: int
    mode: str
    provider: str
    status: str
    match_id: int | None
    started_at: datetime
    finalized_at: datetime | None
    memory_version: int
    summary_text: str
    latest_discovery: str | None = None
    discovery_count: int = 0
    conversation_context: dict[str, Any] | None = None
    turns: list[VoiceSessionTurnItem]


class VoiceTextTurnRequest(BaseModel):
    session_id: str = Field(min_length=1, max_length=64)
    text: str = Field(min_length=1, max_length=8000)
    turn_id: str | None = Field(default=None, min_length=1, max_length=64)


class VoiceTextTurnResponse(BaseModel):
    session_id: str
    turn_id: str
    user_message: str
    assistant_message: str
    memory_version: int
    onboarding_meta: dict[str, Any] | None = None
