import base64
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
    def _ensure_configured(self) -> None:
        if not settings.doubao_speech_api_key or not settings.doubao_speech_resource_id:
            raise ASRServiceError(
                code="ASR_UNAVAILABLE",
                message="语音识别功能暂未配置，请使用文字输入",
                status_code=503,
            )

    @staticmethod
    def _detect_audio_format(content_type: str, filename: str) -> str:
        lowered = content_type.lower()
        if "m4a" in lowered or "mp4" in lowered:
            return "m4a"
        if "wav" in lowered:
            return "wav"
        if "mpeg" in lowered or "mp3" in lowered:
            return "mp3"

        ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
        if ext in {"m4a", "wav", "mp3"}:
            return ext
        return "m4a"

    @staticmethod
    def _extract_text(payload: dict[str, Any]) -> str:
        direct = payload.get("text")
        if isinstance(direct, str):
            return direct.strip()

        result = payload.get("result")
        if isinstance(result, dict):
            result_text = result.get("text")
            if isinstance(result_text, str):
                return result_text.strip()

            utterances = result.get("utterances")
            if isinstance(utterances, list):
                parts = [
                    item.get("text", "")
                    for item in utterances
                    if isinstance(item, dict) and isinstance(item.get("text"), str)
                ]
                merged = "".join(parts).strip()
                if merged:
                    return merged

        data = payload.get("data")
        if isinstance(data, dict):
            data_text = data.get("text")
            if isinstance(data_text, str):
                return data_text.strip()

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

            if response.status_code >= 400:
                detail_message = "语音识别失败，请重试或改用文字输入"
                if isinstance(payload, dict):
                    detail = payload.get("message") or payload.get("error")
                    if isinstance(detail, str) and detail.strip():
                        detail_message = detail.strip()
                raise ASRServiceError(code="ASR_FAILED", message=detail_message, status_code=503)

            if not isinstance(payload, dict):
                raise ASRServiceError(
                    code="ASR_FAILED",
                    message="语音识别失败，请重试或改用文字输入",
                    status_code=503,
                )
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
