from __future__ import annotations

from typing import Any

import pytest

from app.ai.gateway import AICapabilityGateway
from app.config import get_settings

settings = get_settings()


class _FakeAdapter:
    def __init__(self) -> None:
        self.complete_call: dict[str, Any] | None = None

    async def complete_messages(self, **kwargs) -> str:
        self.complete_call = kwargs
        return "好的"


@pytest.mark.asyncio
async def test_gateway_applies_purpose_policy_without_owning_history() -> None:
    adapter = _FakeAdapter()
    gateway = AICapabilityGateway(adapter)  # type: ignore[arg-type]
    messages = [{"role": "user", "content": "你好"}]

    result = await gateway.complete_chat(
        purpose="onboard.opening",
        messages=messages,
    )

    assert result == "好的"
    assert adapter.complete_call is not None
    assert adapter.complete_call["messages"] is messages
    assert adapter.complete_call["model"] == settings.doubao_llm_model
    assert adapter.complete_call["max_tokens"] == 150
    assert not hasattr(gateway, "history")


def test_gateway_rejects_unknown_purpose() -> None:
    gateway = AICapabilityGateway(_FakeAdapter())  # type: ignore[arg-type]

    with pytest.raises(ValueError, match="未知 AI purpose"):
        gateway.policy("unknown.capability")
