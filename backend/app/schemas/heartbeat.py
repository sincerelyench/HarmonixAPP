from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


class HeartbeatMatchItem(BaseModel):
    match_id: int
    peer_user_id: int
    peer_nickname: str | None = None
    status: str
    last_message: str | None = None
    last_message_at: datetime | None = None


class HeartbeatMatchListResponse(BaseModel):
    user_id: int
    matches: list[HeartbeatMatchItem]


class HeartbeatMessageItem(BaseModel):
    id: int
    match_id: int
    sender_user_id: int
    content: str
    created_at: datetime
    read_at: datetime | None = None


class HeartbeatMessageListResponse(BaseModel):
    match_id: int
    messages: list[HeartbeatMessageItem]


class HeartbeatMessageRequest(BaseModel):
    content: str = Field(min_length=1, max_length=2000)


class HeartbeatMessageResponse(BaseModel):
    message: HeartbeatMessageItem


class HeartbeatAISuggestionRequest(BaseModel):
    intent: Literal[
        "opening",
        "reply",
        "repair",
        "check_in",
        "date_idea",
        "relationship_advice",
    ] = "reply"
    draft: str | None = Field(default=None, max_length=2000)


class HeartbeatEndRequest(BaseModel):
    reason: Literal["success", "exit"]


class HeartbeatEndResponse(BaseModel):
    match_id: int
    status: Literal["closed"]
    close_reason: Literal["success", "exit"]
    harmony_tab_visible: Literal[True] = True


class HeartbeatAISuggestionResponse(BaseModel):
    match_id: int
    intent: str
    suggestion: str
    source: Literal["llm_sidecar"] = "llm_sidecar"
