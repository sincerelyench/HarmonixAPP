from __future__ import annotations

import pytest

from app.services.asr_service import ASRService, ASRServiceError, settings


@pytest.fixture
def restore_asr_settings():
    snapshot = {
        "doubao_speech_api_key": settings.doubao_speech_api_key,
        "doubao_speech_resource_id": settings.doubao_speech_resource_id,
        "doubao_speech_recognize_url": settings.doubao_speech_recognize_url,
    }
    yield
    settings.doubao_speech_api_key = snapshot["doubao_speech_api_key"]
    settings.doubao_speech_resource_id = snapshot["doubao_speech_resource_id"]
    settings.doubao_speech_recognize_url = snapshot["doubao_speech_recognize_url"]


@pytest.mark.asyncio
async def test_transcribe_requires_config(restore_asr_settings) -> None:
    service = ASRService()
    settings.doubao_speech_api_key = ""
    settings.doubao_speech_resource_id = ""

    with pytest.raises(ASRServiceError) as exc_info:
        await service.transcribe_oneshot(
            audio_bytes=b"demo",
            content_type="audio/m4a",
            filename="speech.m4a",
            user_id=101,
        )

    assert exc_info.value.code == "ASR_UNAVAILABLE"
    assert exc_info.value.status_code == 503


@pytest.mark.asyncio
async def test_transcribe_extracts_text_from_utterances(restore_asr_settings) -> None:
    service = ASRService()
    settings.doubao_speech_api_key = "api_key"
    settings.doubao_speech_resource_id = "resource_id"

    captured: dict[str, object] = {}

    async def _fake_request(*, headers, body):
        captured["headers"] = headers
        captured["body"] = body
        return {
            "result": {
                "utterances": [
                    {"text": "你好"},
                    {"text": "世界"},
                ]
            }
        }

    service._request = _fake_request  # type: ignore[method-assign]

    text = await service.transcribe_oneshot(
        audio_bytes=b"demo-bytes",
        content_type="audio/m4a",
        filename="speech.m4a",
        user_id=105,
    )

    assert text == "你好世界"
    headers = captured["headers"]
    body = captured["body"]
    assert isinstance(headers, dict)
    assert isinstance(body, dict)
    assert headers["X-Api-Key"] == "api_key"
    assert headers["X-Api-Resource-Id"] == "resource_id"
    assert body["audio"]["format"] == "m4a"
    assert body["user"]["uid"] == "105"


@pytest.mark.asyncio
async def test_transcribe_prefers_result_text_over_utterances(restore_asr_settings) -> None:
    """Doubao often returns full result.text plus per-utterance text — must not concat both."""
    service = ASRService()
    settings.doubao_speech_api_key = "api_key"
    settings.doubao_speech_resource_id = "resource_id"

    async def _fake_request(*, headers, body):
        return {
            "result": {
                "text": "你好世界",
                "utterances": [
                    {"text": "你好"},
                    {"text": "世界"},
                ],
            }
        }

    service._request = _fake_request  # type: ignore[method-assign]

    text = await service.transcribe_oneshot(
        audio_bytes=b"demo-bytes",
        content_type="audio/m4a",
        filename="speech.m4a",
        user_id=105,
    )

    assert text == "你好世界"


def test_detect_audio_format_unknown_defaults_to_wav() -> None:
    assert ASRService._detect_audio_format("", "speech.bin") == "wav"
    assert ASRService._detect_audio_format("application/octet-stream", "clip") == "wav"
    assert ASRService._detect_audio_format("audio/unknown", "file.xyz") == "wav"


def test_detect_audio_format_maps_ogg_webm_to_ogg_opus() -> None:
    assert ASRService._detect_audio_format("audio/webm", "speech.webm") == "ogg_opus"
    assert ASRService._detect_audio_format("audio/ogg", "speech.ogg") == "ogg_opus"
    assert ASRService._detect_audio_format("audio/opus", "speech.opus") == "ogg_opus"
    assert ASRService._detect_audio_format("", "speech.webm") == "ogg_opus"
    assert ASRService._detect_audio_format("", "speech.ogg") == "ogg_opus"
