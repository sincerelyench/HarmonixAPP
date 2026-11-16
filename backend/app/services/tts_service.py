"""Doubao HTTP unidirectional TTS for the WeChat dialogue mode.

Clients pass iOS VoiceToneOption ids (`*_jupiter_bigtts`). seed-tts-2.0
expects the HTTP `*_uranus_bigtts` ids, so this module maps them before
the request. Same mapping as ha2 `toHttpTtsSpeaker`.
"""

from __future__ import annotations

import base64
import json
from uuid import uuid4

import httpx

from app.config import get_settings

settings = get_settings()

IOS_DEFAULT_TTS_SPEAKER = "zh_female_vv_jupiter_bigtts"
IOS_MALE_TTS_SPEAKER = "zh_male_yunzhou_jupiter_bigtts"

IOS_TO_HTTP_TTS_SPEAKER = {
    "zh_female_vv_jupiter_bigtts": "zh_female_vv_uranus_bigtts",
    "zh_female_xiaohe_jupiter_bigtts": "zh_female_xiaohe_uranus_bigtts",
    "zh_male_yunzhou_jupiter_bigtts": "zh_male_m191_uranus_bigtts",
    "zh_male_xiaotian_jupiter_bigtts": "zh_male_taocheng_uranus_bigtts",
}


class TTSServiceError(Exception):
    def __init__(self, *, code: str, message: str, status_code: int = 503) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.status_code = status_code


def to_http_tts_speaker(voice: str | None) -> str:
    raw = (voice or "").strip() or settings.doubao_realtime_tts_speaker or IOS_DEFAULT_TTS_SPEAKER
    return IOS_TO_HTTP_TTS_SPEAKER.get(raw, raw)


def speaker_for_gender(gender: str | None) -> str:
    """Opposite-sex Doubao timbre. Male hears 维维, female hears 云舟."""
    value = (gender or "").strip().lower()
    if value in {"female", "f", "女"}:
        return IOS_MALE_TTS_SPEAKER
    return IOS_DEFAULT_TTS_SPEAKER


def parse_unidirectional_audio(raw: bytes) -> bytes:
    """Pull mp3 bytes out of Doubao's JSON-line unidirectional response."""
    text = raw.decode("utf-8", errors="replace")
    parts: list[bytes] = []
    last_code: int | None = None
    last_message = ""
    for line in text.splitlines():
        line = line.strip()
        if not line or not line.startswith("{"):
            continue
        try:
            parsed = json.loads(line)
        except json.JSONDecodeError:
            continue
        if not isinstance(parsed, dict):
            continue
        if isinstance(parsed.get("code"), int):
            last_code = parsed["code"]
        if isinstance(parsed.get("message"), str):
            last_message = parsed["message"]
        data = parsed.get("data")
        candidate = data
        if isinstance(data, dict):
            candidate = data.get("audio_data") or data.get("audio") or data.get("base64") or data
        if isinstance(candidate, str) and candidate:
            try:
                decoded = base64.b64decode(candidate)
            except Exception:
                continue
            if decoded:
                parts.append(decoded)
    if parts:
        return b"".join(parts)
    if raw and not text.lstrip().startswith("{"):
        return raw
    detail = " ".join(bit for bit in (f"code={last_code}" if last_code not in (None, 0, 20000000) else "", last_message) if bit)
    raise TTSServiceError(
        code="TTS_EMPTY",
        message=f"语音合成失败：{detail}" if detail else "语音合成失败，未返回音频",
        status_code=502,
    )


class TTSService:
    NOT_CONFIGURED_MESSAGE = "声音暂时不可用，请先用文字"

    def _ensure_configured(self) -> None:
        if not settings.doubao_realtime_app_id or not settings.doubao_realtime_access_token:
            raise TTSServiceError(
                code="TTS_UNAVAILABLE",
                message=self.NOT_CONFIGURED_MESSAGE,
                status_code=503,
            )

    async def synthesize(self, *, text: str, voice: str | None, user_id: int) -> bytes:
        spoken = (text or "").strip()
        if not spoken:
            raise TTSServiceError(code="TTS_EMPTY_TEXT", message="没有可朗读的内容", status_code=400)
        if len(spoken) > 500:
            spoken = spoken[:500]
        self._ensure_configured()
        speaker = to_http_tts_speaker(voice)
        request_id = uuid4().hex
        payload = {
            "user": {"uid": f"ha-{user_id}"},
            "req_params": {
                "text": spoken,
                "speaker": speaker,
                "audio_params": {
                    "format": "mp3",
                    "sample_rate": 24000,
                    "speech_rate": 0,
                    "loudness_rate": 0,
                },
                "additions": "{}",
            },
        }
        timeout = httpx.Timeout(settings.doubao_tts_timeout_seconds)
        try:
            async with httpx.AsyncClient(timeout=timeout) as client:
                response = await client.post(
                    settings.doubao_tts_synthesize_url,
                    headers={
                        "Content-Type": "application/json",
                        "X-Api-App-Id": settings.doubao_realtime_app_id,
                        "X-Api-Access-Key": settings.doubao_realtime_access_token,
                        "X-Api-Resource-Id": settings.doubao_tts_resource_id,
                        "X-Api-Request-Id": request_id,
                    },
                    json=payload,
                )
        except httpx.HTTPError as exc:
            raise TTSServiceError(
                code="TTS_UPSTREAM",
                message="语音合成暂时不可用，请先看文字",
                status_code=503,
            ) from exc
        if response.status_code >= 400:
            raise TTSServiceError(
                code="TTS_UPSTREAM",
                message="语音合成暂时不可用，请先看文字",
                status_code=503,
            )
        return parse_unidirectional_audio(response.content)


tts_service = TTSService()
