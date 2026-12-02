from __future__ import annotations

import json
from importlib import import_module
from typing import Any

import httpx
import pytest
from openai import AsyncOpenAI

from app.ai.gateway import AICapabilityGateway
from app.config import Settings, get_settings
from app.services.llm_service import LLMService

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


def test_doubao_default_model_migrated_to_seed_2_1_pro(monkeypatch) -> None:
    monkeypatch.delenv("DOUBAO_LLM_MODEL", raising=False)
    monkeypatch.delenv("doubao_llm_model", raising=False)
    config = Settings(_env_file=None)
    assert config.doubao_llm_model == "doubao-seed-2-1-pro-260915"


@pytest.mark.asyncio
async def test_doubao_real_sdk_disables_thinking_in_http_body(monkeypatch) -> None:
    module = import_module("app.services.llm_service")
    config = Settings(
        _env_file=None,
        doubao_base_url="https://ark.cn-beijing.volces.com/api/v3",
        doubao_api_key="test-doubao-key",
        doubao_llm_model="doubao-seed-2-1-pro-260915",
    )
    monkeypatch.setattr(module, "settings", config)
    requests = []

    def _handle(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content)
        requests.append(body)
        assert request.url.path.endswith("/chat/completions")
        assert body["model"] == "doubao-seed-2-1-pro-260915"
        # 2.1-pro 默认开思考会漏内部规划文本；请求体必须显式关思考。
        assert body["thinking"] == {"type": "disabled"}
        assert "extra_body" not in body
        assert body["max_tokens"] > 0
        if body.get("stream"):
            event = {
                "id": "test-chat", "object": "chat.completion.chunk", "created": 0,
                "model": "doubao-seed-2-1-pro-260915", "choices": [{
                    "index": 0, "delta": {"content": "你好"}, "finish_reason": None,
                }],
            }
            return httpx.Response(
                200, headers={"content-type": "text/event-stream"},
                content=f"data: {json.dumps(event)}\n\ndata: [DONE]\n\n".encode(),
            )
        content = '{"ok": true}' if "Schema:" in body["messages"][-1]["content"] else "ok"
        return httpx.Response(200, json={
            "id": "test-chat", "object": "chat.completion", "created": 0,
            "model": "doubao-seed-2-1-pro-260915", "choices": [{
                "index": 0, "message": {"role": "assistant", "content": content},
                "finish_reason": "stop",
            }],
        })

    service = LLMService()
    client = AsyncOpenAI(
        base_url="https://ark.cn-beijing.volces.com/api/v3/",
        api_key="test-doubao-key", max_retries=0,
        http_client=httpx.AsyncClient(transport=httpx.MockTransport(_handle)),
    )
    service._client = client
    try:
        assert await service.complete_messages(
            messages=[{"role": "user", "content": "你好"}], max_tokens=150,
        ) == "ok"
        result = await service.structured_output(
            prompt="提取", schema={"type": "object"}, max_tokens=100,
        )
        assert result == {"ok": True}
        chunks = [chunk async for chunk in service.stream_messages(
            messages=[{"role": "user", "content": "你好"}], max_tokens=300,
        )]
        assert chunks == ["你好"]
        assert len(requests) == 3
        assert requests[2]["stream"] is True
    finally:
        await client.close()
