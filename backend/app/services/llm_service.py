import json
from collections.abc import AsyncGenerator
from typing import Any

import openai
from openai import AsyncAzureOpenAI, AsyncOpenAI

from app.config import get_settings
from app.utils.logging import get_logger

settings = get_settings()
logger = get_logger(__name__)


def _normalize_openai_base(endpoint: str) -> str:
    normalized = endpoint.rstrip("/")
    if "/openai/v1" in normalized:
        return normalized.split("/openai/v1", 1)[0] + "/openai/v1/"
    return normalized + "/openai/v1/"


def _should_use_openai_compatible_client(endpoint: str) -> bool:
    normalized = endpoint.rstrip("/").lower()
    return "/openai/v1" in normalized or (
        "services.ai.azure.com" in normalized and "/api/projects/" in normalized
    )


class LLMService:
    def __init__(self) -> None:
        if (
            not settings.llm_response_endpoint
            or not settings.llm_response_api_key
        ):
            raise ValueError(
                "Response endpoint/api key are required"
            )

        endpoint = settings.llm_response_endpoint.rstrip("/")
        if _should_use_openai_compatible_client(endpoint):
            base = _normalize_openai_base(endpoint)
            self._client = AsyncOpenAI(
                base_url=base,
                api_key=settings.llm_response_api_key,
            )
            logger.info("llm.client initialized mode=openai_compatible")
        else:
            self._client = AsyncAzureOpenAI(
                azure_endpoint=endpoint,
                api_key=settings.llm_response_api_key,
                api_version=settings.azure_openai_api_version,
            )
            logger.info("llm.client initialized mode=azure_openai_legacy")
        self._chat_model = settings.llm_response_model
        if not self._chat_model:
            logger.warning(
                "llm.client initialized without explicit model; Azure endpoints usually require a deployment name"
            )

    def _require_model(self) -> str:
        if not self._chat_model:
            raise ValueError("LLM response model/deployment is required")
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
        response = await self._client.chat.completions.create(**request_kwargs)
        return (response.choices[0].message.content or "").strip()

    @staticmethod
    def _enforce_token_budget(max_tokens: int, budget: int, purpose: str) -> None:
        if max_tokens > budget:
            raise ValueError(
                f"{purpose} max_tokens {max_tokens} exceeds budget {budget}"
            )

    async def generate(self, prompt: str, max_tokens: int = 300) -> str:
        self._enforce_token_budget(
            max_tokens=max_tokens, budget=1000, purpose="generate"
        )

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
        self, prompt: str, schema: dict[str, Any], max_tokens: int = 1000
    ) -> dict[str, Any]:
        self._enforce_token_budget(
            max_tokens=max_tokens, budget=1000, purpose="structured_output"
        )

        logger.info("llm.structured_output start max_tokens=%s", max_tokens)
        schema_str = json.dumps(schema, ensure_ascii=True)
        base_user_content = f"Schema: {schema_str}\n\nPrompt: {prompt}"

        # base_messages is used by the chat-completions fallback path (multi-turn).
        base_messages: list[dict[str, str]] = [
            {
                "role": "system",
                "content": "Return ONLY valid JSON matching the requested schema. Do not include markdown fences.",
            },
            {"role": "user", "content": base_user_content},
        ]

        # responses_user_prompt tracks the prompt sent to the Responses API; on retry
        # it is augmented with the correction hint so both paths get the same context.
        responses_user_prompt = base_user_content
        prev_bad_text: str | None = None

        for attempt in range(2):
            # On retry, augment the Responses API prompt with the correction context
            # (the Responses API is single-turn, so we embed the prior bad output
            # and correction instruction directly into the user message).
            if attempt == 1 and prev_bad_text is not None:
                responses_user_prompt = (
                    f"{base_user_content}\n\n"
                    f"Your previous output was invalid JSON:\n{prev_bad_text}\n\n"
                    "Reply with strictly valid JSON object only."
                )

            try:
                text = await self._generate_via_responses(
                    system_prompt=(
                        "Return ONLY valid JSON matching the requested schema. "
                        "Do not include markdown fences."
                    ),
                    user_prompt=responses_user_prompt,
                    max_tokens=max_tokens,
                )
            except Exception as resp_exc:
                logger.warning(
                    "llm.structured_output responses_failed attempt=%s error=%s",
                    attempt + 1,
                    resp_exc,
                )
                request_kwargs: dict[str, Any] = {
                    "messages": base_messages,
                    "max_tokens": max_tokens,
                    "temperature": 0.2,
                    "top_p": 0.8,
                    "model": self._require_model(),
                }
                response = await self._client.chat.completions.create(**request_kwargs)
                text = response.choices[0].message.content or "{}"

            try:
                payload = json.loads(text)
                if not isinstance(payload, dict):
                    raise ValueError("Structured output is not an object")
                logger.info("llm.structured_output done attempt=%s", attempt + 1)
                return payload
            except Exception:
                logger.warning(
                    "llm.structured_output parse_failed attempt=%s", attempt + 1
                )
                if attempt == 0:
                    prev_bad_text = text
                    # M1: Insert the assistant's bad response before the correction
                    # turn so the message sequence is system→user→assistant→user,
                    # which is the valid chat protocol format.
                    base_messages.append({"role": "assistant", "content": text})
                    base_messages.append(
                        {
                            "role": "user",
                            "content": "Your previous output was invalid JSON. Reply with strictly valid JSON object only.",
                        }
                    )
                    continue
                raise ValueError("Failed to parse structured output after retry")

    async def stream(
        self, prompt: str, max_tokens: int = 300
    ) -> AsyncGenerator[str, None]:
        self._enforce_token_budget(max_tokens=max_tokens, budget=500, purpose="stream")

        logger.info("llm.stream start max_tokens=%s", max_tokens)
        text = await self.generate(prompt=prompt, max_tokens=max_tokens)
        chunk_size = 24
        for index in range(0, len(text), chunk_size):
            yield text[index : index + chunk_size]

    async def health_probe(self) -> dict[str, Any]:
        model = self._require_model()
        endpoint = settings.llm_response_endpoint.rstrip("/")
        result: dict[str, Any] = {
            "ok": False,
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
            _ = await self._client.chat.completions.create(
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
