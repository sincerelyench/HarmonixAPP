from __future__ import annotations

import asyncio
from collections.abc import AsyncIterator
from typing import Any

from app.ai.doubao import DoubaoAdapter
from app.ai.policies import AIPurposePolicy, get_ai_policy
from app.ai.protocols import AICapabilityAdapter


class AICapabilityGateway:
    """按业务目的路由 AI 能力；不保存会话、历史或业务状态。"""

    def __init__(self, adapter: AICapabilityAdapter) -> None:
        self._adapter = adapter

    @staticmethod
    def policy(purpose: str) -> AIPurposePolicy:
        return get_ai_policy(purpose)

    async def stream_chat(
        self,
        *,
        purpose: str,
        messages: list[dict[str, str]],
    ) -> AsyncIterator[str]:
        policy = self.policy(purpose)
        async with asyncio.timeout(policy.timeout_seconds):
            async for chunk in self._adapter.stream_messages(
                messages=messages,
                model=policy.model,
                max_tokens=policy.max_tokens,
                temperature=policy.temperature,
                top_p=policy.top_p,
            ):
                yield chunk

    async def complete_chat(
        self,
        *,
        purpose: str,
        messages: list[dict[str, str]],
    ) -> str:
        policy = self.policy(purpose)
        async with asyncio.timeout(policy.timeout_seconds):
            return await self._adapter.complete_messages(
                messages=messages,
                model=policy.model,
                max_tokens=policy.max_tokens,
                temperature=policy.temperature,
                top_p=policy.top_p,
            )

    async def structured_extract(
        self,
        *,
        purpose: str,
        prompt: str,
        schema: dict[str, Any],
        system_override: str | None = None,
    ) -> dict[str, Any]:
        policy = self.policy(purpose)
        async with asyncio.timeout(policy.timeout_seconds):
            return await self._adapter.structured_extract(
                prompt=prompt,
                schema=schema,
                max_tokens=policy.max_tokens,
                system_override=system_override,
            )

    async def embed_text(
        self,
        *,
        purpose: str,
        text: str,
        cache_key: str | None = None,
    ) -> list[float]:
        policy = self.policy(purpose)
        async with asyncio.timeout(policy.timeout_seconds):
            return await self._adapter.embed_text(text=text, cache_key=cache_key)

    async def transcribe_audio(
        self,
        *,
        purpose: str,
        audio_bytes: bytes,
        content_type: str,
        filename: str,
        user_id: int,
    ) -> str:
        policy = self.policy(purpose)
        async with asyncio.timeout(policy.timeout_seconds):
            return await self._adapter.transcribe_audio(
                audio_bytes=audio_bytes,
                content_type=content_type,
                filename=filename,
                user_id=user_id,
            )

    async def issue_realtime_session(
        self,
        *,
        purpose: str,
        user_id: int,
        mode: str,
        provider: str,
        match_id: int | None,
    ) -> Any:
        policy = self.policy(purpose)
        async with asyncio.timeout(policy.timeout_seconds):
            return await self._adapter.issue_realtime_session(
                user_id=user_id,
                mode=mode,
                provider=provider,
                match_id=match_id,
            )


ai_gateway = AICapabilityGateway(DoubaoAdapter())
