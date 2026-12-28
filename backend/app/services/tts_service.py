"""Doubao unidirectional HTTP TTS (seed-tts-2.0).

Mirrors ha2 `projects/src/app/api/tts/route.ts` + `toHttpTtsSpeaker`.
Client may pass iOS VoiceToneOption `*_jupiter_bigtts` ids; we map to HTTP
`*_uranus_bigtts` before calling openspeech.
"""

from __future__ import annotations

import base64
import json
import uuid
from typing import Any

import httpx

from app.config import get_settings

settings = get_settings()

# iOS realtime dialog ids → seed-tts-2.0 HTTP speakers
IOS_TO_HTTP_TTS_SPEAKER: dict[str, str] = {
    "zh_female_vv_jupiter_bigtts": "zh_female_vv_uranus_bigtts",
    "zh_female_xiaohe_jupiter_bigtts": "zh_female_xiaohe_uranus_bigtts",
    "zh_male_yunzhou_jupiter_bigtts": "zh_male_m191_uranus_bigtts",
    "zh_male_xiaotian_jupiter_bigtts": "zh_male_taocheng_uranus_bigtts",
}

IOS_DEFAULT_TTS_SPEAKER = "zh_female_vv_jupiter_bigtts"
IOS_MALE_TTS_SPEAKER = "zh_male_yunzhou_jupiter_bigtts"


class TTSServiceError(Exception):
    def __init__(self, *, code: str, message: str, status_code: int = 503) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.status_code = status_code


def to_http_tts_speaker(voice: str | None) -> str:
    speaker_id = (voice or "").strip() or IOS_DEFAULT_TTS_SPEAKER
    return IOS_TO_HTTP_TTS_SPEAKER.get(speaker_id, speaker_id)


def speaker_for_user_gender(gender: str | None) -> str:
    """Gender-opposite speaker (iOS jupiter id). Male→维维, female→云舟."""
    g = (gender or "").strip().lower()
    if g in {"male", "m", "男"}:
        return IOS_DEFAULT_TTS_SPEAKER
    if g in {"female", "f", "女"}:
        return IOS_MALE_TTS_SPEAKER
    return IOS_DEFAULT_TTS_SPEAKER


def _extract_audio_bytes(chunk: dict[str, Any]) -> bytes | None:
    data = chunk.get("data")
    if data is None:
        return None
    candidate: Any = data
    if isinstance(data, dict):
        candidate = data.get("audio_data") or data.get("audio") or data.get("base64") or data
    if isinstance(candidate, str) and candidate:
        try:
            return base64.b64decode(candidate)
        except Exception:
            return None
    if isinstance(candidate, (bytes, bytearray)):
        return bytes(candidate)
    return None


def _parse_ndjson_audio(raw: bytes) -> tuple[list[bytes], int | None, str | None]:
    audio_parts: list[bytes] = []
    final_code: int | None = None
    final_message: str | None = None
    text_blob = raw.decode("utf-8", errors="ignore")
    for line in text_blob.splitlines():
        line = line.strip()
        if not line:
            continue
        try:
            parsed = json.loads(line)
        except json.JSONDecodeError:
            continue
        if not isinstance(parsed, dict):
            continue
        if isinstance(parsed.get("code"), int):
            final_code = parsed["code"]
        if isinstance(parsed.get("message"), str):
            final_message = parsed["message"]
        audio = _extract_audio_bytes(parsed)
        if audio:
            audio_parts.append(audio)
    return audio_parts, final_code, final_message


class TTSService:
    NOT_CONFIGURED_MESSAGE = "语音合成暂时不可用"

    def is_configured(self) -> bool:
        return bool(settings.doubao_realtime_app_id and settings.doubao_realtime_access_token)

    def _ensure_configured(self) -> None:
        if not self.is_configured():
            raise TTSServiceError(
                code="TTS_UNAVAILABLE",
                message=self.NOT_CONFIGURED_MESSAGE,
                status_code=503,
            )

    async def synthesize(
        self,
        *,
        text: str,
        voice: str | None = None,
        user_id: int | None = None,
        audio_format: str = "mp3",
        sample_rate: int = 24000,
        speech_rate: int = 0,
    ) -> bytes:
        self._ensure_configured()
        content = (text or "").strip()
        if not content:
            raise TTSServiceError(code="TTS_EMPTY", message="text 不能为空", status_code=400)
        if len(content) > 1000:
            raise TTSServiceError(
                code="TTS_TOO_LONG",
                message="单次合成文本不超过 1000 字",
                status_code=400,
            )

        fmt = audio_format if audio_format in {"mp3", "wav", "pcm", "ogg_opus"} else "mp3"
        rate = sample_rate if sample_rate in {8000, 16000, 22050, 24000, 32000, 44100, 48000} else 24000
        speed = max(-50, min(100, int(speech_rate)))
        request_id = uuid.uuid4().hex
        speaker = to_http_tts_speaker(voice or settings.doubao_realtime_tts_speaker)
        uid = f"hx-{user_id}" if user_id is not None else f"hx-{request_id[:8]}"

        headers = {
            "Content-Type": "application/json",
            "X-Api-App-Id": settings.doubao_realtime_app_id,
            "X-Api-Access-Key": settings.doubao_realtime_access_token,
            "X-Api-Resource-Id": settings.doubao_tts_resource_id,
            "X-Api-Request-Id": request_id,
        }
        body = {
            "user": {"uid": uid},
            "req_params": {
                "text": content,
                "speaker": speaker,
                "audio_params": {
                    "format": fmt,
                    "sample_rate": rate,
                    "speech_rate": speed,
                    "loudness_rate": 0,
                },
                "additions": "{}",
            },
        }

        timeout = httpx.Timeout(settings.doubao_tts_timeout_seconds)
        try:
            async with httpx.AsyncClient(timeout=timeout) as client:
                resp = await client.post(
                    settings.doubao_tts_synthesize_url,
                    headers=headers,
                    json=body,
                )
        except httpx.TimeoutException as exc:
            raise TTSServiceError(
                code="TTS_TIMEOUT",
                message="语音合成超时，请重试",
                status_code=504,
            ) from exc
        except Exception as exc:  # noqa: BLE001
            raise TTSServiceError(
                code="TTS_ERROR",
                message=str(exc) or "语音合成失败",
                status_code=500,
            ) from exc

        raw = resp.content or b""
        if resp.status_code >= 400:
            err_text = raw.decode("utf-8", errors="replace")[:200]
            raise TTSServiceError(
                code="TTS_UPSTREAM",
                message=err_text or "语音合成失败",
                status_code=502,
            )

        audio_parts, final_code, final_message = _parse_ndjson_audio(raw)
        if audio_parts:
            return b"".join(audio_parts)

        # Upstream sometimes returns raw audio bytes without JSON framing
        if raw and raw[:1] != b"{" and (final_code in (None, 0, 20000000)):
            return raw

        detail = " ".join(
            x
            for x in (
                f"code={final_code}" if final_code not in (None, 0, 20000000) else "",
                final_message or "",
            )
            if x
        )
        raise TTSServiceError(
            code="TTS_EMPTY_AUDIO",
            message=f"语音合成失败：{detail}" if detail else "语音合成失败，未返回音频",
            status_code=502,
        )


tts_service = TTSService()
