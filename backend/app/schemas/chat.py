from typing import Literal

from pydantic import BaseModel, Field


class ChatMessageItem(BaseModel):
    role: Literal["user", "assistant", "system"]
    content: str = Field(min_length=1, max_length=4000)


class ChatSuggestRequest(BaseModel):
    match_id: int
    user_message: str = Field(min_length=1, max_length=2000)


class ChatSuggestResponse(BaseModel):
    suggestion: str
    context_message_count: int


class ChatStreamRequest(BaseModel):
    match_id: int
    prompt: str = Field(min_length=1, max_length=2000)


class ChatDemoRequest(BaseModel):
    match_id: int
    message: str = Field(min_length=1, max_length=2000)


class ChatDemoResponse(BaseModel):
    text: str
