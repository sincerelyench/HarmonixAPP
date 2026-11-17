"""Visible chat tokens must stream with thinking disabled, and must not be regenerated."""

from __future__ import annotations

from types import SimpleNamespace

import pytest

from app.services.companion_service import companion_service
from app.services.llm_service import llm_service


class _Delta:
    def __init__(self, content: str | None) -> None:
        self.content = content


class _Chunk:
    def __init__(self, content: str | None) -> None:
        self.choices = [SimpleNamespace(delta=_Delta(content))]


class _Completions:
    def __init__(self, chunks: list[str] | None = None, error: Exception | None = None) -> None:
        self.calls: list[dict] = []
        self._chunks = chunks or []
        self._error = error

    async def create(self, **kwargs):
        self.calls.append(kwargs)
        if kwargs.get("stream"):
            if self._error:
                raise self._error

            async def _gen():
                for text in self._chunks:
                    yield _Chunk(text)

            return _gen()
        return SimpleNamespace(
            choices=[SimpleNamespace(message=SimpleNamespace(content="整段回复"))]
        )


def _install(monkeypatch: pytest.MonkeyPatch, completions: _Completions) -> None:
    monkeypatch.setattr(llm_service, "_chat_model", "doubao-test")
    monkeypatch.setattr(
        llm_service,
        "_client",
        SimpleNamespace(chat=SimpleNamespace(completions=completions)),
    )


@pytest.mark.asyncio
async def test_stream_messages_disables_thinking_and_yields_each_token(monkeypatch) -> None:
    completions = _Completions(["你", "好"])
    _install(monkeypatch, completions)

    parts: list[str] = []
    async for part in llm_service.stream_messages(
        messages=[{"role": "user", "content": "hi"}],
        max_tokens=32,
    ):
        parts.append(part)

    assert parts == ["你", "好"]
    assert completions.calls[0]["stream"] is True
    assert completions.calls[0]["extra_body"]["thinking"] == {"type": "disabled"}


@pytest.mark.asyncio
async def test_companion_partial_stream_is_not_regenerated(monkeypatch) -> None:
    async def _boom(_messages):
        yield "你"
        raise RuntimeError("stream dropped")

    complete_calls = {"n": 0}

    async def _complete(**_kwargs):
        complete_calls["n"] += 1
        return "不应再生成一遍"

    monkeypatch.setattr(
        "app.services.companion_service.ai_gateway.stream_chat",
        lambda **_kwargs: _boom([]),
    )
    monkeypatch.setattr(
        "app.services.companion_service.llm_service.complete_messages",
        _complete,
    )

    parts: list[str] = []
    async for part in companion_service._stream_with_messages(
        [{"role": "user", "content": "hi"}]
    ):
        parts.append(part)

    assert parts == ["你"]
    assert complete_calls["n"] == 0


@pytest.mark.asyncio
async def test_companion_zero_token_failure_uses_chat_completion_not_responses(
    monkeypatch,
) -> None:
    async def _empty(_messages):
        raise RuntimeError("stream down")
        yield ""  # pragma: no cover

    generate_calls = {"n": 0}
    complete_calls: list[dict] = []

    async def _generate(**_kwargs):
        generate_calls["n"] += 1
        return "responses-path"

    async def _complete(**kwargs):
        complete_calls.append(kwargs)
        return "直接补全"

    monkeypatch.setattr(
        "app.services.companion_service.ai_gateway.stream_chat",
        lambda **_kwargs: _empty([]),
    )
    monkeypatch.setattr("app.services.companion_service.llm_service.generate", _generate)
    monkeypatch.setattr(
        "app.services.companion_service.llm_service.complete_messages",
        _complete,
    )

    parts: list[str] = []
    async for part in companion_service._stream_with_messages(
        [{"role": "user", "content": "hi"}]
    ):
        parts.append(part)

    assert generate_calls["n"] == 0
    assert complete_calls and complete_calls[0]["messages"][0]["content"] == "hi"
    assert "".join(parts) == "直接补全"
