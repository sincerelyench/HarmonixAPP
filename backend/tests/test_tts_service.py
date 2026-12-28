from __future__ import annotations

import base64
import json

import pytest

from app.services import tts_service as tts_mod
from app.services.tts_service import (
    TTSService,
    TTSServiceError,
    speaker_for_user_gender,
    to_http_tts_speaker,
)


@pytest.fixture
def restore_tts_settings():
    settings = tts_mod.settings
    snapshot = {
        "doubao_realtime_app_id": settings.doubao_realtime_app_id,
        "doubao_realtime_access_token": settings.doubao_realtime_access_token,
        "doubao_tts_resource_id": settings.doubao_tts_resource_id,
        "doubao_tts_synthesize_url": settings.doubao_tts_synthesize_url,
        "doubao_realtime_tts_speaker": settings.doubao_realtime_tts_speaker,
    }
    yield
    for key, value in snapshot.items():
        setattr(settings, key, value)


def test_to_http_tts_speaker_maps_jupiter() -> None:
    assert to_http_tts_speaker("zh_female_vv_jupiter_bigtts") == "zh_female_vv_uranus_bigtts"
    assert to_http_tts_speaker("zh_male_yunzhou_jupiter_bigtts") == "zh_male_m191_uranus_bigtts"
    assert to_http_tts_speaker("") == "zh_female_vv_uranus_bigtts"


def test_speaker_for_user_gender() -> None:
    assert speaker_for_user_gender("male") == "zh_female_vv_jupiter_bigtts"
    assert speaker_for_user_gender("女") == "zh_male_yunzhou_jupiter_bigtts"
    assert speaker_for_user_gender(None) == "zh_female_vv_jupiter_bigtts"


@pytest.mark.asyncio
async def test_synthesize_requires_config(restore_tts_settings) -> None:
    service = TTSService()
    tts_mod.settings.doubao_realtime_app_id = ""
    tts_mod.settings.doubao_realtime_access_token = ""

    with pytest.raises(TTSServiceError) as exc_info:
        await service.synthesize(text="你好")

    assert exc_info.value.code == "TTS_UNAVAILABLE"
    assert exc_info.value.status_code == 503


@pytest.mark.asyncio
async def test_synthesize_parses_ndjson_audio(restore_tts_settings, monkeypatch) -> None:
    service = TTSService()
    tts_mod.settings.doubao_realtime_app_id = "app"
    tts_mod.settings.doubao_realtime_access_token = "token"
    tts_mod.settings.doubao_tts_resource_id = "seed-tts-2.0"

    pcm = b"fake-mp3-bytes"
    lines = [
        json.dumps({"code": 0, "data": {"audio": base64.b64encode(pcm).decode("ascii")}}),
        json.dumps({"code": 20000000, "message": "OK"}),
    ]
    raw = ("\n".join(lines) + "\n").encode("utf-8")

    class _Resp:
        status_code = 200
        content = raw

    class _Client:
        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return None

        async def post(self, *args, **kwargs):
            self.kwargs = kwargs
            return _Resp()

    captured: dict[str, object] = {}

    def _client_factory(*args, **kwargs):
        client = _Client()

        async def _post(*a, **kw):
            captured["headers"] = kw.get("headers")
            captured["json"] = kw.get("json")
            return _Resp()

        client.post = _post  # type: ignore[method-assign]
        return client

    monkeypatch.setattr(tts_mod.httpx, "AsyncClient", _client_factory)

    out = await service.synthesize(text="你好啊", voice="zh_female_vv_jupiter_bigtts", user_id=101)
    assert out == pcm
    body = captured["json"]
    assert isinstance(body, dict)
    assert body["req_params"]["speaker"] == "zh_female_vv_uranus_bigtts"
    headers = captured["headers"]
    assert isinstance(headers, dict)
    assert headers["X-Api-App-Id"] == "app"
    assert headers["X-Api-Resource-Id"] == "seed-tts-2.0"
