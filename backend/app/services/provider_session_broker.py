from dataclasses import dataclass
from datetime import datetime
from typing import Any

from app.config import get_settings
from app.utils.logging import get_logger

settings = get_settings()
logger = get_logger(__name__)


class ProviderSessionIssue(Exception):
    def __init__(self, *, code: str, message: str, status_code: int = 503) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.status_code = status_code


@dataclass(slots=True)
class ProviderSession:
    provider: str
    connection_mode: str
    ws_url: str | None
    ws_uri: str | None
    api_key: str | None
    app_id: str | None
    app_key: str | None
    access_token: str | None
    resource_id: str | None
    session_token: str | None
    expires_at: datetime | None
    provider_session_id: str | None
    start_engine_payload: dict[str, Any] | None


class ProviderSessionBroker:
    """
    Provider session bootstrap adapter.

    This service intentionally does not own conversation state or memory logic.
    It only returns provider connection metadata for direct client connections.
    """

    async def issue_session(
        self,
        *,
        user_id: int,
        mode: str,
        provider: str,
        match_id: int | None,
    ) -> ProviderSession:
        del match_id

        if mode == "listening_record":
            return await self._issue_sauc_session(user_id=user_id, provider=provider)

        ws_url = settings.doubao_realtime_ws_url or None
        ws_uri = settings.doubao_realtime_ws_uri or None
        app_id = settings.doubao_realtime_app_id or None
        app_key = settings.doubao_realtime_app_key or None
        access_token = settings.doubao_realtime_access_token or None
        resource_id = settings.doubao_realtime_resource_id or None
        connection_mode = "client_managed_sdk"

        if not ws_url or not ws_uri or not app_id or not app_key or not access_token or not resource_id:
            logger.info(
                "voice.provider.issue_session.failed",
                extra={
                    "fields": {
                        "event_name": "voice.provider.issue_session.failed",
                        "user_id": user_id,
                        "mode": mode,
                        "provider": provider,
                        "outcome": "failed",
                        "error_code": "PROVIDER_NOT_CONFIGURED",
                    }
                },
            )
            raise ProviderSessionIssue(
                code="PROVIDER_NOT_CONFIGURED",
                message="语音服务未配置，请联系管理员配置豆包实时语音参数",
                status_code=503,
            )

        start_engine_payload = self._build_start_engine_payload(user_id=user_id, mode=mode)

        logger.info(
            "voice.provider.issue_session.succeeded",
            extra={
                "fields": {
                    "event_name": "voice.provider.issue_session.succeeded",
                    "user_id": user_id,
                    "mode": mode,
                    "provider": provider,
                    "connection_mode": connection_mode,
                    "resource_id": resource_id,
                    "provider_session_id": None,
                    "outcome": "succeeded",
                }
            },
        )
        return ProviderSession(
            provider=provider,
            connection_mode=connection_mode,
            ws_url=ws_url,
            ws_uri=ws_uri,
            api_key=None,
            app_id=app_id,
            app_key=app_key,
            access_token=access_token,
            resource_id=resource_id,
            session_token=None,
            expires_at=None,
            provider_session_id=None,
            start_engine_payload=start_engine_payload,
        )

    async def _issue_sauc_session(
        self,
        *,
        user_id: int,
        provider: str,
    ) -> ProviderSession:
        ws_url = settings.doubao_sauc_asr_ws_url or None
        api_key = settings.doubao_sauc_asr_api_key or None
        resource_id = settings.doubao_sauc_asr_resource_id or None
        connection_mode = "direct_websocket_asr"

        if not ws_url or not api_key or not resource_id:
            logger.info(
                "voice.provider.issue_session.failed",
                extra={
                    "fields": {
                        "event_name": "voice.provider.issue_session.failed",
                        "user_id": user_id,
                        "mode": "listening_record",
                        "provider": provider,
                        "outcome": "failed",
                        "error_code": "PROVIDER_NOT_CONFIGURED",
                    }
                },
            )
            raise ProviderSessionIssue(
                code="PROVIDER_NOT_CONFIGURED",
                message="流式语音识别服务未配置，请联系管理员配置豆包流式ASR参数",
                status_code=503,
            )

        logger.info(
            "voice.provider.issue_session.succeeded",
            extra={
                "fields": {
                    "event_name": "voice.provider.issue_session.succeeded",
                    "user_id": user_id,
                    "mode": "listening_record",
                    "provider": provider,
                    "connection_mode": connection_mode,
                    "resource_id": resource_id,
                    "provider_session_id": None,
                    "outcome": "succeeded",
                }
            },
        )
        return ProviderSession(
            provider=provider,
            connection_mode=connection_mode,
            ws_url=ws_url,
            ws_uri=None,
            api_key=api_key,
            app_id=None,
            app_key=None,
            access_token=None,
            resource_id=resource_id,
            session_token=None,
            expires_at=None,
            provider_session_id=None,
            start_engine_payload=None,
        )

    def _build_start_engine_payload(self, *, user_id: int, mode: str) -> dict[str, Any]:
        bot_name = "合拍语音助手"
        input_mod = "default"
        speech_rate = 0
        loudness_rate = 0
        dialog_model = settings.doubao_realtime_dialog_model
        # Onboarding ("AI 倾听模式"): wait longer after pauses before AI replies.
        end_smooth_window_ms = 1800 if mode == "onboarding" else 1200

        return {
            "dialog": {
                "bot_name": bot_name,
                "extra": {
                    # Official doc marks dialog.extra.model as required.
                    # Keep backend-owned config so production can switch safely.
                    "model": dialog_model,
                    "input_mod": input_mod,
                },
            },
            "asr": {
                "audio_info": {
                    "format": "pcm",
                    "sample_rate": 16000,
                    "channel": 1,
                },
                "extra": {
                    "end_smooth_window_ms": end_smooth_window_ms,
                    "enable_custom_vad": True,
                },
            },
            "tts": {
                # Canonical speaker = iOS VoiceToneOption.default (vv).
                # pcm_s16le required: Doubao "pcm" is float32; unset defaults to OGG Opus.
                # Either mismatch plays as static/noise on iOS Int16 players.
                "speaker": settings.doubao_realtime_tts_speaker,
                "audio_config": {
                    "format": "pcm_s16le",
                    "sample_rate": 24000,
                    "channel": 1,
                    "speech_rate": speech_rate,
                    "loudness_rate": loudness_rate,
                },
            },
            "client": {
                "uid": str(user_id),
            },
        }


provider_session_broker = ProviderSessionBroker()
