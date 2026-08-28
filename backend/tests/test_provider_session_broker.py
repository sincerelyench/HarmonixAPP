from __future__ import annotations

import pytest

from app.services.provider_session_broker import ProviderSessionIssue, provider_session_broker, settings


@pytest.fixture
def restore_provider_settings():
    snapshot = {
        "doubao_realtime_ws_url": settings.doubao_realtime_ws_url,
        "doubao_realtime_ws_uri": settings.doubao_realtime_ws_uri,
        "doubao_realtime_app_id": settings.doubao_realtime_app_id,
        "doubao_realtime_app_key": settings.doubao_realtime_app_key,
        "doubao_realtime_access_token": settings.doubao_realtime_access_token,
        "doubao_realtime_resource_id": settings.doubao_realtime_resource_id,
        "doubao_realtime_dialog_model": settings.doubao_realtime_dialog_model,
        "doubao_sauc_asr_ws_url": settings.doubao_sauc_asr_ws_url,
        "doubao_sauc_asr_api_key": settings.doubao_sauc_asr_api_key,
        "doubao_sauc_asr_resource_id": settings.doubao_sauc_asr_resource_id,
    }
    yield
    settings.doubao_realtime_ws_url = snapshot["doubao_realtime_ws_url"]
    settings.doubao_realtime_ws_uri = snapshot["doubao_realtime_ws_uri"]
    settings.doubao_realtime_app_id = snapshot["doubao_realtime_app_id"]
    settings.doubao_realtime_app_key = snapshot["doubao_realtime_app_key"]
    settings.doubao_realtime_access_token = snapshot["doubao_realtime_access_token"]
    settings.doubao_realtime_resource_id = snapshot["doubao_realtime_resource_id"]
    settings.doubao_realtime_dialog_model = snapshot["doubao_realtime_dialog_model"]
    settings.doubao_sauc_asr_ws_url = snapshot["doubao_sauc_asr_ws_url"]
    settings.doubao_sauc_asr_api_key = snapshot["doubao_sauc_asr_api_key"]
    settings.doubao_sauc_asr_resource_id = snapshot["doubao_sauc_asr_resource_id"]


@pytest.mark.asyncio
async def test_issue_session_requires_complete_provider_config(restore_provider_settings) -> None:
    settings.doubao_realtime_ws_url = ""
    settings.doubao_realtime_ws_uri = "/api/v3/realtime/dialogue"
    settings.doubao_realtime_app_id = "app"
    settings.doubao_realtime_app_key = "key"
    settings.doubao_realtime_access_token = "token"
    settings.doubao_realtime_resource_id = "volc.speech.dialog"

    with pytest.raises(ProviderSessionIssue) as exc_info:
        await provider_session_broker.issue_session(user_id=101, mode="companion", provider="doubao-realtime", match_id=None)

    assert exc_info.value.code == "PROVIDER_NOT_CONFIGURED"
    assert exc_info.value.status_code == 503


@pytest.mark.asyncio
async def test_issue_session_listening_record_requires_sauc_config(restore_provider_settings) -> None:
    settings.doubao_realtime_ws_url = "wss://openspeech.bytedance.com"
    settings.doubao_realtime_ws_uri = "/api/v3/realtime/dialogue"
    settings.doubao_realtime_app_id = "app"
    settings.doubao_realtime_app_key = "key"
    settings.doubao_realtime_access_token = "token"
    settings.doubao_realtime_resource_id = "volc.speech.dialog"
    settings.doubao_sauc_asr_ws_url = ""
    settings.doubao_sauc_asr_api_key = "sauc_api_key"
    settings.doubao_sauc_asr_resource_id = "volc.seedasr.sauc.duration"

    with pytest.raises(ProviderSessionIssue) as exc_info:
        await provider_session_broker.issue_session(
            user_id=101, mode="listening_record", provider="doubao-realtime", match_id=None,
        )

    assert exc_info.value.code == "PROVIDER_NOT_CONFIGURED"
    assert exc_info.value.status_code == 503


@pytest.mark.asyncio
async def test_issue_session_returns_sdk_payload_fields(restore_provider_settings) -> None:
    settings.doubao_realtime_ws_url = "wss://openspeech.bytedance.com"
    settings.doubao_realtime_ws_uri = "/api/v3/realtime/dialogue"
    settings.doubao_realtime_app_id = "app_123"
    settings.doubao_realtime_app_key = "key_123"
    settings.doubao_realtime_access_token = "token_123"
    settings.doubao_realtime_resource_id = "volc.speech.dialog"
    settings.doubao_realtime_dialog_model = "dialog-model-abc"

    session = await provider_session_broker.issue_session(
        user_id=101,
        mode="companion",
        provider="doubao-realtime",
        match_id=None,
    )

    assert session.connection_mode == "client_managed_sdk"
    assert session.ws_url == "wss://openspeech.bytedance.com"
    assert session.ws_uri == "/api/v3/realtime/dialogue"
    assert session.app_id == "app_123"
    assert session.app_key == "key_123"
    assert session.access_token == "token_123"
    assert session.resource_id == "volc.speech.dialog"
    assert session.start_engine_payload is not None
    assert session.start_engine_payload["dialog"]["bot_name"] == "合拍语音助手"
    assert session.start_engine_payload["dialog"]["extra"]["model"] == "dialog-model-abc"
    assert session.start_engine_payload["asr"]["audio_info"]["sample_rate"] == 16000
    assert session.start_engine_payload["tts"]["speaker"] == "zh_female_vv_jupiter_bigtts"
    assert session.start_engine_payload["tts"]["audio_config"]["sample_rate"] == 24000
    assert session.start_engine_payload["tts"]["audio_config"]["format"] == "pcm_s16le"
    assert session.session_token is None
    assert session.expires_at is None


@pytest.mark.asyncio
async def test_issue_session_onboarding_uses_transport_safe_voice_preset(restore_provider_settings) -> None:
    settings.doubao_realtime_ws_url = "wss://openspeech.bytedance.com"
    settings.doubao_realtime_ws_uri = "/api/v3/realtime/dialogue"
    settings.doubao_realtime_app_id = "app_123"
    settings.doubao_realtime_app_key = "key_123"
    settings.doubao_realtime_access_token = "token_123"
    settings.doubao_realtime_resource_id = "volc.speech.dialog"
    settings.doubao_realtime_dialog_model = "dialog-model-abc"

    session = await provider_session_broker.issue_session(
        user_id=101,
        mode="onboarding",
        provider="doubao-realtime",
        match_id=None,
    )

    assert session.start_engine_payload is not None
    assert session.start_engine_payload["dialog"]["bot_name"] == "合拍语音助手"
    assert session.start_engine_payload["dialog"]["extra"]["input_mod"] == "default"
    assert session.start_engine_payload["asr"]["extra"]["end_smooth_window_ms"] == 1800
    assert session.start_engine_payload["tts"]["speaker"] == "zh_female_vv_jupiter_bigtts"
    assert session.start_engine_payload["tts"]["audio_config"]["speech_rate"] == 0


@pytest.mark.asyncio
async def test_issue_session_listening_record_returns_sauc_asr_params(restore_provider_settings) -> None:
    settings.doubao_realtime_ws_url = "wss://openspeech.bytedance.com"
    settings.doubao_realtime_ws_uri = "/api/v3/realtime/dialogue"
    settings.doubao_realtime_app_id = "app_123"
    settings.doubao_realtime_app_key = "key_123"
    settings.doubao_realtime_access_token = "token_123"
    settings.doubao_realtime_resource_id = "volc.speech.dialog"
    settings.doubao_realtime_dialog_model = "dialog-model-abc"
    settings.doubao_sauc_asr_ws_url = "wss://openspeech.bytedance.com/api/v3/sauc/bigmodel_async"
    settings.doubao_sauc_asr_api_key = "sauc_api_key_456"
    settings.doubao_sauc_asr_resource_id = "volc.seedasr.sauc.duration"

    session = await provider_session_broker.issue_session(
        user_id=101,
        mode="listening_record",
        provider="doubao-realtime",
        match_id=None,
    )

    assert session.connection_mode == "direct_websocket_asr"
    assert session.ws_url == "wss://openspeech.bytedance.com/api/v3/sauc/bigmodel_async"
    assert session.ws_uri is None
    assert session.api_key == "sauc_api_key_456"
    assert session.app_id is None
    assert session.app_key is None
    assert session.access_token is None
    assert session.resource_id == "volc.seedasr.sauc.duration"
    assert session.start_engine_payload is None


@pytest.mark.asyncio
async def test_issue_session_three_modes_different_transport(restore_provider_settings) -> None:
    settings.doubao_realtime_ws_url = "wss://openspeech.bytedance.com"
    settings.doubao_realtime_ws_uri = "/api/v3/realtime/dialogue"
    settings.doubao_realtime_app_id = "app_123"
    settings.doubao_realtime_app_key = "key_123"
    settings.doubao_realtime_access_token = "token_123"
    settings.doubao_realtime_resource_id = "volc.speech.dialog"
    settings.doubao_realtime_dialog_model = "dialog-model-abc"
    settings.doubao_sauc_asr_ws_url = "wss://openspeech.bytedance.com/api/v3/sauc/bigmodel_async"
    settings.doubao_sauc_asr_api_key = "sauc_api_key_456"
    settings.doubao_sauc_asr_resource_id = "volc.seedasr.sauc.duration"

    companion = await provider_session_broker.issue_session(
        user_id=101,
        mode="companion",
        provider="doubao-realtime",
        match_id=None,
    )
    listening = await provider_session_broker.issue_session(
        user_id=101,
        mode="listening_record",
        provider="doubao-realtime",
        match_id=None,
    )
    onboarding = await provider_session_broker.issue_session(
        user_id=101,
        mode="onboarding",
        provider="doubao-realtime",
        match_id=None,
    )

    # companion and onboarding still share the realtime SDK transport, but
    # onboarding uses a longer ASR end-smooth window for wait-for-user turn taking.
    assert companion.connection_mode == "client_managed_sdk"
    assert onboarding.connection_mode == "client_managed_sdk"
    assert companion.start_engine_payload is not None
    assert onboarding.start_engine_payload is not None
    assert companion.start_engine_payload["asr"]["extra"]["end_smooth_window_ms"] == 1200
    assert onboarding.start_engine_payload["asr"]["extra"]["end_smooth_window_ms"] == 1800

    # listening_record uses a different transport (SAUC streaming ASR)
    assert listening.connection_mode == "direct_websocket_asr"
    assert listening.start_engine_payload is None
