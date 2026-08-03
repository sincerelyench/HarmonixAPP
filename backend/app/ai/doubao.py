from __future__ import annotations

from collections.abc import AsyncIterator
from typing import Any

from app.services.asr_service import asr_service
from app.services.llm_service import llm_service
from app.services.provider_session_broker import provider_session_broker
from app.utils.embedding import embedding_service


class DoubaoAdapter:
    """复用现有豆包实现的薄适配器。"""

    def stream_messages(
        self,
        *,
        messages: list[dict[str, str]],
        model: str | None,
        max_tokens: int,
        temperature: float,
        top_p: float,
    ) -> AsyncIterator[str]:
        return llm_service.stream_messages(
            messages=messages,
            model=model,
            max_tokens=max_tokens,
            temperature=temperature,
            top_p=top_p,
        )

    async def complete_messages(
        self,
        *,
        messages: list[dict[str, str]],
        model: str | None,
        max_tokens: int,
        temperature: float,
        top_p: float,
    ) -> str:
        return await llm_service.complete_messages(
            messages=messages,
            model=model,
            max_tokens=max_tokens,
            temperature=temperature,
            top_p=top_p,
        )

    async def structured_extract(
        self,
        *,
        prompt: str,
        schema: dict[str, Any],
        max_tokens: int,
        system_override: str | None,
    ) -> dict[str, Any]:
        return await llm_service.structured_output(
            prompt=prompt,
            schema=schema,
            max_tokens=max_tokens,
            system_override=system_override,
        )

    async def embed_text(self, *, text: str, cache_key: str | None) -> list[float]:
        return await embedding_service.get_embedding(text=text, cache_key=cache_key)

    async def transcribe_audio(
        self,
        *,
        audio_bytes: bytes,
        content_type: str,
        filename: str,
        user_id: int,
    ) -> str:
        return await asr_service.transcribe_oneshot(
            audio_bytes=audio_bytes,
            content_type=content_type,
            filename=filename,
            user_id=user_id,
        )

    async def issue_realtime_session(
        self,
        *,
        user_id: int,
        mode: str,
        provider: str,
        match_id: int | None,
    ) -> Any:
        return await provider_session_broker.issue_session(
            user_id=user_id,
            mode=mode,
            provider=provider,
            match_id=match_id,
        )
