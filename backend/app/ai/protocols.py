from __future__ import annotations

from collections.abc import AsyncIterator
from typing import Any, Protocol


class AICapabilityAdapter(Protocol):
    """Provider 适配器只提供模型能力，不拥有会话或历史。"""

    def stream_messages(
        self,
        *,
        messages: list[dict[str, str]],
        model: str | None,
        max_tokens: int,
        temperature: float,
        top_p: float,
    ) -> AsyncIterator[str]: ...

    async def complete_messages(
        self,
        *,
        messages: list[dict[str, str]],
        model: str | None,
        max_tokens: int,
        temperature: float,
        top_p: float,
    ) -> str: ...

    async def structured_extract(
        self,
        *,
        prompt: str,
        schema: dict[str, Any],
        max_tokens: int,
        system_override: str | None,
    ) -> dict[str, Any]: ...

    async def embed_text(self, *, text: str, cache_key: str | None) -> list[float]: ...

    async def transcribe_audio(
        self,
        *,
        audio_bytes: bytes,
        content_type: str,
        filename: str,
        user_id: int,
    ) -> str: ...

    async def issue_realtime_session(
        self,
        *,
        user_id: int,
        mode: str,
        provider: str,
        match_id: int | None,
    ) -> Any: ...
