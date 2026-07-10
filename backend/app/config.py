from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


_REPO_ENV_FILE = Path(__file__).resolve().parents[2] / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(_REPO_ENV_FILE), env_file_encoding="utf-8", extra="ignore"
    )

    app_env: Literal["development", "staging", "production"] = "development"
    log_level: str = "INFO"
    api_prefix: str = "/ha/api/v1"
    cors_origins: list[str] = Field(default_factory=lambda: ["http://localhost:5173"])

    database_url: str = "postgresql+asyncpg://harmonix:harmonix@localhost:5432/harmonix"
    redis_url: str = "redis://localhost:6379/0"

    # Doubao Ark (chat + embeddings)
    doubao_base_url: str = "https://ark.cn-beijing.volces.com/api/v3"
    doubao_api_key: str = ""
    doubao_llm_model: str = "doubao-seed-2-0-pro-260215"
    doubao_embedding_model: str = "doubao-embedding-vision-250615"
    doubao_embedding_uri: str = "/embeddings"
    doubao_embedding_dim: int = 2048
    minio_endpoint: str = "localhost:9000"
    minio_access_key: str = "minioadmin"
    minio_secret_key: str = "minioadmin"
    minio_bucket: str = "harmonix-docs"
    minio_secure: bool = False

    admin_review_key: str = "change-me"
    # When true, verification documents are auto-approved on upload (no manual review).
    # Auto-approve is also implicitly on in development so the demo flow can resolve to 已通过.
    verification_auto_approve: bool = False

    # Doubao Speech file ASR (used by POST /ai/speech-to-text)
    doubao_speech_api_key: str = ""
    doubao_speech_resource_id: str = ""
    doubao_speech_recognize_url: str = "https://openspeech.bytedance.com/api/v3/auc/bigmodel/recognize/flash"
    doubao_speech_timeout_seconds: float = 25.0

    # WeChat Mini Program credentials
    wechat_app_id: str = ""
    wechat_app_secret: str = ""

    # JWT session tokens
    jwt_secret: str = "change-me-jwt-secret"
    jwt_algorithm: str = "HS256"
    jwt_expire_seconds: int = 60 * 60 * 24 * 30  # 30 days

    # Realtime voice websocket (iOS migration)
    realtime_enabled: bool = True
    realtime_max_audio_bytes: int = 5 * 1024 * 1024
    realtime_min_turn_interval_ms: int = 700
    realtime_session_ttl_seconds: int = 60 * 30
    realtime_max_history_messages: int = 30
    # Optional provider direct-connect metadata for voice bootstrap.
    doubao_realtime_ws_url: str = ""
    doubao_realtime_ws_uri: str = "/api/v3/realtime/dialogue"
    doubao_realtime_app_id: str = ""
    doubao_realtime_app_key: str = ""
    doubao_realtime_access_token: str = ""
    doubao_realtime_resource_id: str = "volc.speech.dialog"
    doubao_realtime_dialog_model: str = "1.2.1.1"

    # SAUC streaming ASR (listening_record mode, 大模型流式语音识别)
    doubao_sauc_asr_ws_url: str = ""
    doubao_sauc_asr_api_key: str = ""
    doubao_sauc_asr_resource_id: str = "volc.seedasr.sauc.duration"

    @model_validator(mode="after")
    def _validate_security_baseline(self) -> "Settings":
        if self.app_env != "development" and self.admin_review_key == "change-me":
            raise ValueError(
                "ADMIN_REVIEW_KEY must be changed in non-development environments"
            )
        if self.app_env != "development" and self.jwt_secret == "change-me-jwt-secret":
            raise ValueError(
                "JWT_SECRET must be changed in non-development environments"
            )
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()
