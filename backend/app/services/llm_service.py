import json
from collections.abc import AsyncGenerator
from typing import Any

import openai
from openai import AsyncOpenAI

from app.config import get_settings
from app.utils.logging import get_logger

settings = get_settings()
logger = get_logger(__name__)


def _thinking_disabled(extra_body: dict[str, Any] | None = None) -> dict[str, Any]:
    """Doubao Seed 2.0 thinks before `delta.content` by default.

    Interactive chat must turn that off. Otherwise the first visible token
    waits for the whole reasoning pass, the 30s stream timeout fires, and
    callers fall back to a second non-streaming completion.
    """
    merged: dict[str, Any] = dict(extra_body or {})
    merged["thinking"] = {"type": "disabled"}
    return merged


def _normalize_openai_base(endpoint: str) -> str:
    normalized = endpoint.rstrip("/")
    if normalized.endswith("/v1"):
        normalized = normalized[: -len("/v1")]
    return normalized + "/"


class LLMService:
    def __init__(self) -> None:
        base = _normalize_openai_base(settings.doubao_base_url)
        api_key = settings.doubao_api_key or "missing-api-key"
        self._client = AsyncOpenAI(
            base_url=base,
            api_key=api_key,
        )
        self._chat_model = settings.doubao_llm_model
        if not settings.doubao_api_key:
            logger.warning("llm.client initialized without doubao_api_key")
        logger.info("llm.client initialized provider=doubao endpoint=%s", base)

    def _require_model(self) -> str:
        if not self._chat_model:
            raise ValueError("LLM model is required")
        return self._chat_model

    @staticmethod
    def _extract_response_text(response: Any) -> str:
        output_text = getattr(response, "output_text", None)
        if isinstance(output_text, str) and output_text.strip():
            return output_text.strip()

        output = getattr(response, "output", None)
        if not isinstance(output, list):
            return ""

        parts: list[str] = []
        for item in output:
            content = getattr(item, "content", None)
            if not isinstance(content, list):
                continue
            for block in content:
                text = getattr(block, "text", None)
                if isinstance(text, str) and text:
                    parts.append(text)
                elif isinstance(block, dict):
                    raw_text = block.get("text")
                    if isinstance(raw_text, str) and raw_text:
                        parts.append(raw_text)
        return "\n".join(parts).strip()

    async def _generate_via_responses(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        max_tokens: int,
    ) -> str:
        response = await self._client.responses.create(
            model=self._require_model(),
            input=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            max_output_tokens=max_tokens,
        )
        text = self._extract_response_text(response)
        if not text:
            raise ValueError("Responses API returned empty text")
        return text

    async def _generate_via_chat_completions(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        max_tokens: int,
        temperature: float,
        top_p: float,
    ) -> str:
        request_kwargs: dict[str, Any] = {
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            "max_tokens": max_tokens,
            "temperature": temperature,
            "top_p": top_p,
            "model": self._require_model(),
        }
        response = await self._create_chat(**request_kwargs)
        return (response.choices[0].message.content or "").strip()

    @staticmethod
    def _enforce_token_budget(max_tokens: int, budget: int, purpose: str) -> None:
        if max_tokens > budget:
            raise ValueError(f"{purpose} max_tokens {max_tokens} exceeds budget {budget}")

    async def _create_chat(self, **kwargs: Any) -> Any:
        """Chat completion with Seed thinking off. Retry once if the gateway rejects it."""
        extra = kwargs.pop("extra_body", None)
        merged = _thinking_disabled(extra if isinstance(extra, dict) else None)
        try:
            return await self._client.chat.completions.create(**kwargs, extra_body=merged)
        except openai.BadRequestError as exc:
            logger.warning("llm.thinking_param_rejected error=%s", exc)
            if isinstance(extra, dict) and extra:
                return await self._client.chat.completions.create(**kwargs, extra_body=extra)
            return await self._client.chat.completions.create(**kwargs)

    async def complete_messages(
        self,
        *,
        messages: list[dict[str, str]],
        max_tokens: int,
        temperature: float = 0.2,
        top_p: float = 0.8,
        model: str | None = None,
    ) -> str:
        """公开的消息补全接口，调用方无需访问底层 SDK。"""
        self._enforce_token_budget(
            max_tokens=max_tokens,
            budget=1000,
            purpose="complete_messages",
        )
        response = await self._create_chat(
            model=model or self._require_model(),
            messages=messages,  # type: ignore[arg-type]
            max_tokens=max_tokens,
            temperature=temperature,
            top_p=top_p,
        )
        return (response.choices[0].message.content or "").strip()

    async def stream_messages(
        self,
        *,
        messages: list[dict[str, str]],
        max_tokens: int,
        temperature: float = 0.2,
        top_p: float = 0.8,
        model: str | None = None,
    ) -> AsyncGenerator[str, None]:
        """公开的消息流接口，调用方无需访问底层 SDK。"""
        self._enforce_token_budget(
            max_tokens=max_tokens,
            budget=500,
            purpose="stream_messages",
        )
        stream_response: Any = await self._create_chat(
            model=model or self._require_model(),
            messages=messages,  # type: ignore[arg-type]
            max_tokens=max_tokens,
            temperature=temperature,
            top_p=top_p,
            stream=True,
        )
        async for chunk in stream_response:
            delta = chunk.choices[0].delta if chunk.choices else None
            if delta and delta.content:
                yield delta.content

    @staticmethod
    def chunk_text(text: str, size: int = 12) -> list[str]:
        if size <= 0:
            return [text]
        return [text[i : i + size] for i in range(0, len(text), size)]

    async def generate(self, prompt: str, max_tokens: int = 300) -> str:
        self._enforce_token_budget(max_tokens=max_tokens, budget=1000, purpose="generate")

        logger.info("llm.generate start max_tokens=%s", max_tokens)
        system_prompt = (
            "You are a concise relationship assistant. Keep replies grounded, "
            "practical, and under 3 short paragraphs."
        )

        try:
            text = await self._generate_via_responses(
                system_prompt=system_prompt,
                user_prompt=prompt,
                max_tokens=max_tokens,
            )
            logger.info("llm.generate done via=responses")
            return text
        except Exception as exc:
            logger.warning("llm.generate responses_failed error=%s", exc)

        text = await self._generate_via_chat_completions(
            system_prompt=system_prompt,
            user_prompt=prompt,
            max_tokens=max_tokens,
            temperature=0.2,
            top_p=0.8,
        )
        logger.info("llm.generate done via=chat_completions")
        return text

    async def structured_output(
        self,
        prompt: str,
        schema: dict[str, Any],
        max_tokens: int = 1000,
        system_override: str | None = None,
    ) -> dict[str, Any]:
        """
        Call the LLM and return a parsed JSON dict matching `schema`.

        Args:
            prompt: user-facing instruction / data to analyse.
            schema: JSON Schema object describing the expected output.
            max_tokens: hard cap on output tokens (budget: 1000).
            system_override: optional system prompt; if omitted a default
                JSON-mode prompt is used.  Useful for domain-specific
                extraction tasks (e.g. memory extraction).
        """
        self._enforce_token_budget(max_tokens=max_tokens, budget=1000, purpose="structured_output")

        logger.info("llm.structured_output start max_tokens=%s", max_tokens)
        schema_str = json.dumps(schema, ensure_ascii=True)
        base_user_content = f"Schema: {schema_str}\n\nPrompt: {prompt}"

        _default_system = (
            "Return ONLY valid JSON matching the requested schema. "
            "Do not include markdown fences."
        )
        system_prompt = system_override or _default_system

        base_messages: list[dict[str, str]] = [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": base_user_content},
        ]

        # Prefer chat.completions for structured JSON. Doubao Responses often
        # returns empty text for this model, wasting 10–25s before fallback and
        # pushing onboarding extraction past the nginx 60s proxy timeout.
        prev_bad_text: str | None = None

        for attempt in range(2):
            messages = list(base_messages)
            if attempt == 1 and prev_bad_text is not None:
                messages = [
                    *base_messages,
                    {"role": "assistant", "content": prev_bad_text},
                    {
                        "role": "user",
                        "content": (
                            "Your previous output was invalid JSON. "
                            "Reply with strictly valid JSON object only."
                        ),
                    },
                ]

            try:
                response = await self._create_chat(
                    model=self._require_model(),
                    messages=messages,  # type: ignore[arg-type]
                    max_tokens=max_tokens,
                    temperature=0.2,
                    top_p=0.8,
                )
                text = response.choices[0].message.content or "{}"
            except Exception as chat_exc:
                logger.warning(
                    "llm.structured_output chat_failed attempt=%s error=%s",
                    attempt + 1,
                    chat_exc,
                )
                retry_prompt = base_user_content
                if attempt == 1 and prev_bad_text is not None:
                    retry_prompt = (
                        f"{base_user_content}\n\n"
                        f"Your previous output was invalid JSON:\n{prev_bad_text}\n\n"
                        "Reply with strictly valid JSON object only."
                    )
                try:
                    text = await self._generate_via_responses(
                        system_prompt=system_prompt,
                        user_prompt=retry_prompt,
                        max_tokens=max_tokens,
                    )
                except Exception as resp_exc:
                    logger.warning(
                        "llm.structured_output responses_failed attempt=%s error=%s",
                        attempt + 1,
                        resp_exc,
                    )
                    if attempt == 0:
                        prev_bad_text = None
                        continue
                    raise ValueError("Structured LLM call failed after retry") from resp_exc

            try:
                payload = json.loads(text)
                if not isinstance(payload, dict):
                    raise ValueError("Structured output is not an object")
                logger.info("llm.structured_output done attempt=%s via=chat_completions", attempt + 1)
                return payload
            except Exception:
                logger.warning("llm.structured_output parse_failed attempt=%s", attempt + 1)
                if attempt == 0:
                    prev_bad_text = text
                    continue
                raise ValueError("Failed to parse structured output after retry")
        raise ValueError("Failed to parse structured output")

    async def stream(self, prompt: str, max_tokens: int = 300) -> AsyncGenerator[str, None]:
        self._enforce_token_budget(max_tokens=max_tokens, budget=500, purpose="stream")

        logger.info("llm.stream start max_tokens=%s", max_tokens)
        system_prompt = (
            "You are a concise relationship assistant. Keep replies grounded, "
            "practical, and under 3 short paragraphs."
        )
        try:
            async for content_chunk in self.stream_messages(
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": prompt},
                ],
                max_tokens=max_tokens,
                temperature=0.2,
                top_p=0.8,
            ):
                yield content_chunk
            logger.info("llm.stream done via=chat_completions")
            return
        except Exception as exc:
            logger.warning("llm.stream chat_stream_failed error=%s", exc)

        text = await self.generate(prompt=prompt, max_tokens=max_tokens)
        for text_chunk in self.chunk_text(text, size=12):
            yield text_chunk
        logger.info("llm.stream done via=generate_chunk_fallback")

    @staticmethod
    def _chunk_text(text: str, size: int = 12) -> list[str]:
        return LLMService.chunk_text(text, size=size)

    async def health_probe(self) -> dict[str, Any]:
        model = self._require_model()
        endpoint = settings.doubao_base_url.rstrip("/")
        result: dict[str, Any] = {
            "ok": False,
            "provider": "doubao",
            "endpoint": endpoint,
            "model": model,
            "sdk_version": openai.__version__,
            "responses_api": {"ok": False, "error": None},
            "chat_completions": {"ok": False, "error": None},
        }

        try:
            _ = await self._client.responses.create(
                model=model,
                input="Reply with: ok",
                max_output_tokens=16,
            )
            result["responses_api"]["ok"] = True
        except Exception as exc:
            result["responses_api"]["error"] = str(exc)

        try:
            _ = await self._create_chat(
                model=model,
                messages=[{"role": "user", "content": "Reply with: ok"}],
                max_tokens=16,
                temperature=0,
            )
            result["chat_completions"]["ok"] = True
        except Exception as exc:
            result["chat_completions"]["error"] = str(exc)

        result["ok"] = bool(result["responses_api"]["ok"] or result["chat_completions"]["ok"])
        return result


llm_service = LLMService()
