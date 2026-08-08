import base64
import re
from typing import Any
from uuid import uuid4

import httpx

from app.config import get_settings

settings = get_settings()


class ASRServiceError(Exception):
    def __init__(self, *, code: str, message: str, status_code: int = 503) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.status_code = status_code


class ASRService:
    NOT_CONFIGURED_MESSAGE = "语音输入功能即将上线，请继续使用文字输入"

    def _ensure_configured(self) -> None:
        if not settings.doubao_speech_api_key or not settings.doubao_speech_resource_id:
            raise ASRServiceError(
                code="ASR_UNAVAILABLE",
                message=self.NOT_CONFIGURED_MESSAGE,
                status_code=503,
            )

    @staticmethod
    def _detect_audio_format(content_type: str, filename: str) -> str:
        lowered = (content_type or "").lower()
        if "mpeg" in lowered or "mp3" in lowered:
            return "mp3"
        if "aac" in lowered or "m4a" in lowered or "mp4" in lowered:
            return "m4a"
        if "opus" in lowered or "ogg" in lowered or "webm" in lowered:
            return "ogg_opus"
        if "wav" in lowered or "wave" in lowered:
            return "wav"

        ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
        if ext == "mp3":
            return "mp3"
        if ext in {"m4a", "aac", "mp4"}:
            return "m4a"
        if ext in {"ogg", "opus", "webm"}:
            return "ogg_opus"
        if ext in {"wav", "wave"}:
            return "wav"
        return "wav"

    @staticmethod
    def _collapse_repeated_asr(text: str) -> str:
        """Collapse exact 2× concatenations Doubao sometimes returns as one string."""
        t = text.strip()
        if len(t) < 4:
            return t
        if len(t) % 2 == 0:
            half = len(t) // 2
            if t[:half] == t[half:]:
                return t[:half]
        return t

    @staticmethod
    def _join_utterance_texts(utterances: Any) -> str:
        if not isinstance(utterances, list):
            return ""
        parts: list[str] = []
        for item in utterances:
            if not isinstance(item, dict):
                continue
            text = item.get("text")
            if isinstance(text, str) and text.strip():
                next_part = text.strip()
                if not parts or parts[-1] != next_part:
                    parts.append(next_part)
        return "".join(parts)

    @classmethod
    def _extract_text(cls, payload: dict[str, Any]) -> str:
        """Prefer complete ``result.text``; do not also concat nested utterances.

        Walking every ``text`` key used to duplicate transcripts when Doubao
        returns both full ``result.text`` and per-utterance ``text`` fields.
        """
        result = payload.get("result") if isinstance(payload.get("result"), dict) else {}
        data = payload.get("data") if isinstance(payload.get("data"), dict) else {}

        for candidate in (
            payload.get("text"),
            result.get("text") if isinstance(result, dict) else None,
            data.get("text") if isinstance(data, dict) else None,
            payload.get("transcript"),
            result.get("transcript") if isinstance(result, dict) else None,
        ):
            if isinstance(candidate, str) and candidate.strip():
                return cls._collapse_repeated_asr(candidate.strip())

        from_utterances = (
            cls._join_utterance_texts(result.get("utterances") if isinstance(result, dict) else None)
            or cls._join_utterance_texts(data.get("utterances") if isinstance(data, dict) else None)
            or cls._join_utterance_texts(payload.get("utterances"))
        )
        if from_utterances:
            return cls._collapse_repeated_asr(from_utterances)
        return ""

    async def _request(self, *, headers: dict[str, str], body: dict[str, Any]) -> dict[str, Any]:
        timeout = httpx.Timeout(settings.doubao_speech_timeout_seconds)
        async with httpx.AsyncClient(timeout=timeout) as client:
            response = await client.post(
                settings.doubao_speech_recognize_url,
                headers=headers,
                json=body,
            )
            try:
                payload = response.json()
            except Exception:
                payload = {}

            x_status = response.headers.get("x-api-status-code")
            x_message = response.headers.get("x-api-message")
            is_grant_error = False
            if isinstance(payload, dict):
                msg = payload.get("message") or payload.get("error")
                if isinstance(msg, str) and (
                    "resource not granted" in msg or "resource_id" in msg
                ):
                    is_grant_error = True
            if isinstance(x_status, str) and re.match(r"^450[0-9]{3}$", x_status):
                is_grant_error = True

            if response.status_code >= 400 or is_grant_error:
                if is_grant_error:
                    raise ASRServiceError(
                        code="ASR_UNAVAILABLE",
                        message=self.NOT_CONFIGURED_MESSAGE,
                        status_code=503,
                    )
                detail_message = "语音识别失败，请重试或改用文字输入"
                if isinstance(payload, dict):
                    detail = payload.get("message") or payload.get("error")
                    if isinstance(detail, str) and detail.strip():
                        detail_message = detail.strip()
                if isinstance(x_message, str) and x_message.strip():
                    detail_message = x_message.strip()
                raise ASRServiceError(code="ASR_FAILED", message=detail_message, status_code=503)

            if not isinstance(payload, dict):
                raise ASRServiceError(
                    code="ASR_FAILED",
                    message="语音识别失败，请重试或改用文字输入",
                    status_code=503,
                )

            # Handle expected API statuses beyond the generic HTTP 200.
            if isinstance(x_status, str) and x_status != "20000000":
                if x_status == "20000003" or (
                    isinstance(x_message, str) and "no valid speech" in x_message.lower()
                ):
                    return {"result": {"text": ""}}
                if isinstance(x_message, str) and x_message.strip():
                    raise ASRServiceError(code="ASR_FAILED", message=x_message.strip(), status_code=503)

            return payload

    async def transcribe_oneshot(
        self,
        *,
        audio_bytes: bytes,
        content_type: str,
        filename: str,
        user_id: int,
    ) -> str:
        self._ensure_configured()

        audio_format = self._detect_audio_format(content_type, filename)
        encoded_audio = base64.b64encode(audio_bytes).decode("ascii")

        headers = {
            "X-Api-Key": settings.doubao_speech_api_key,
            "X-Api-Resource-Id": settings.doubao_speech_resource_id,
            "X-Api-Request-Id": uuid4().hex,
            "X-Api-Sequence": "1",
            "Content-Type": "application/json",
        }
        body = {
            "user": {"uid": str(user_id)},
            "audio": {
                "format": audio_format,
                "data": encoded_audio,
            },
            "request": {
                "model_name": "bigmodel",
                "enable_itn": True,
            },
        }

        payload = await self._request(headers=headers, body=body)
        text = self._extract_text(payload)
        return text.strip()


asr_service = ASRService()
