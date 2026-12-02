from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field, AliasChoices, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


_REPO_ENV_FILE = Path(__file__).resolve().parents[2] / ".env"


def _env_alias(*names: str) -> AliasChoices:
    """Build AliasChoices preferring the original name but also accepting any given upper-case alias."""
    return AliasChoices(*names)


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(_REPO_ENV_FILE), env_file_encoding="utf-8", extra="ignore"
    )

    app_env: Literal["development", "staging", "production"] = Field(
        default="development",
        validation_alias=_env_alias("app_env", "APP_ENV"),
    )
    log_level: str = Field(default="INFO", validation_alias=_env_alias("log_level", "LOG_LEVEL"))
    api_prefix: str = Field(default="/ha/api/v1", validation_alias=_env_alias("api_prefix", "API_PREFIX"))
    cors_origins: list[str] = Field(
        default_factory=lambda: ["http://localhost:5173"],
        validation_alias=_env_alias("cors_origins", "CORS_ORIGINS"),
    )

    database_url: str = Field(
        default="postgresql+asyncpg://harmonix:harmonix@localhost:5432/harmonix",
        validation_alias=_env_alias("database_url", "DATABASE_URL"),
    )
    redis_url: str = Field(
        default="redis://localhost:6379/0",
        validation_alias=_env_alias("redis_url", "REDIS_URL"),
    )

    # Doubao Ark (chat + embeddings)
    doubao_base_url: str = Field(
        default="https://ark.cn-beijing.volces.com/api/v3",
        validation_alias=_env_alias("doubao_base_url", "DOUBAO_BASE_URL"),
    )
    doubao_api_key: str = Field(
        default="", validation_alias=_env_alias("doubao_api_key", "DOUBAO_API_KEY")
    )
    doubao_llm_model: str = Field(
        default="doubao-seed-2-1-pro-260915",
        validation_alias=_env_alias("doubao_llm_model", "DOUBAO_LLM_MODEL"),
    )
    doubao_embedding_model: str = Field(
        default="doubao-embedding-vision-250615",
        validation_alias=_env_alias("doubao_embedding_model", "DOUBAO_EMBEDDING_MODEL"),
    )
    doubao_embedding_uri: str = Field(
        default="/embeddings",
        validation_alias=_env_alias("doubao_embedding_uri", "DOUBAO_EMBEDDING_URI"),
    )
    doubao_embedding_dim: int = Field(
        default=2048, validation_alias=_env_alias("doubao_embedding_dim", "DOUBAO_EMBEDDING_DIM")
    )
    # Object storage: MinIO for local/dev when COS_* secrets are empty.
    # When COS_SECRET_ID + COS_SECRET_KEY are set, verification_service uses Tencent COS.
    minio_endpoint: str = Field(
        default="localhost:9000", validation_alias=_env_alias("minio_endpoint", "MINIO_ENDPOINT")
    )
    minio_access_key: str = Field(
        default="minioadmin", validation_alias=_env_alias("minio_access_key", "MINIO_ACCESS_KEY")
    )
    minio_secret_key: str = Field(
        default="minioadmin", validation_alias=_env_alias("minio_secret_key", "MINIO_SECRET_KEY")
    )
    minio_bucket: str = Field(
        default="harmonix-docs", validation_alias=_env_alias("minio_bucket", "MINIO_BUCKET")
    )
    minio_secure: bool = Field(
        default=False, validation_alias=_env_alias("minio_secure", "MINIO_SECURE")
    )

    # Tencent Cloud COS (prod). Empty secrets → MinIO fallback.
    cos_secret_id: str = Field(
        default="", validation_alias=_env_alias("cos_secret_id", "COS_SECRET_ID")
    )
    cos_secret_key: str = Field(
        default="", validation_alias=_env_alias("cos_secret_key", "COS_SECRET_KEY")
    )
    cos_region: str = Field(
        default="ap-guangzhou", validation_alias=_env_alias("cos_region", "COS_REGION")
    )
    cos_bucket: str = Field(
        default="harmonix-docs", validation_alias=_env_alias("cos_bucket", "COS_BUCKET")
    )
    cos_scheme: str = Field(
        default="https", validation_alias=_env_alias("cos_scheme", "COS_SCHEME")
    )
    cos_cdn_domain: str = Field(
        default="", validation_alias=_env_alias("cos_cdn_domain", "COS_CDN_DOMAIN")
    )
    cos_private_bucket: str = Field(
        default="", validation_alias=_env_alias("cos_private_bucket", "COS_PRIVATE_BUCKET")
    )

    admin_review_key: str = Field(
        default="change-me", validation_alias=_env_alias("admin_review_key", "ADMIN_REVIEW_KEY")
    )
    # When true, verification documents are auto-approved on upload.
    # Leave this off unless a real reviewer path is intentionally bypassed.
    # Development no longer implies 已通过 — 我的 only shows 未提交 / 已提交待审.
    verification_auto_approve: bool = Field(
        default=False,
        validation_alias=_env_alias("verification_auto_approve", "VERIFICATION_AUTO_APPROVE"),
    )
    # Optional face-compare HTTP service. Empty means photos stay 已提交待审.
    # A pass requires the service to return JSON {"matched": true}.
    face_compare_url: str = Field(
        default="",
        validation_alias=_env_alias("face_compare_url", "FACE_COMPARE_URL"),
    )
    face_compare_key: str = Field(
        default="",
        validation_alias=_env_alias("face_compare_key", "FACE_COMPARE_KEY"),
    )

    # Doubao Speech file ASR (used by POST /ai/speech-to-text)
    doubao_speech_api_key: str = Field(
        default="", validation_alias=_env_alias("doubao_speech_api_key", "DOUBAO_SPEECH_API_KEY")
    )
    doubao_speech_resource_id: str = Field(
        default="volc.seedasr.sauc.duration",
        validation_alias=_env_alias("doubao_speech_resource_id", "DOUBAO_SPEECH_RESOURCE_ID"),
    )
    doubao_speech_recognize_url: str = Field(
        default="https://openspeech.bytedance.com/api/v3/auc/bigmodel/recognize/flash",
        validation_alias=_env_alias(
            "doubao_speech_recognize_url", "DOUBAO_SPEECH_RECOGNIZE_URL"
        ),
    )
    doubao_speech_timeout_seconds: float = Field(
        default=25.0,
        validation_alias=_env_alias(
            "doubao_speech_timeout_seconds", "DOUBAO_SPEECH_TIMEOUT_SECONDS"
        ),
    )

    # WeChat Mini Program credentials
    wechat_app_id: str = Field(
        default="", validation_alias=_env_alias("wechat_app_id", "WECHAT_APP_ID")
    )
    wechat_app_secret: str = Field(
        default="", validation_alias=_env_alias("wechat_app_secret", "WECHAT_APP_SECRET")
    )
    # Allowlisted demo wx_login codes (101–115 / demo_*) even when WECHAT_* is set.
    # Production defaults off; set ALLOW_DEMO_LOGIN=true so /ha web + iOS Debug
    # quick-switch keep working alongside real miniprogram jscode2session.
    allow_demo_login: bool = Field(
        default=False,
        validation_alias=_env_alias("allow_demo_login", "ALLOW_DEMO_LOGIN"),
    )

    # JWT session tokens
    jwt_secret: str = Field(
        default="change-me-jwt-secret",
        validation_alias=_env_alias("jwt_secret", "JWT_SECRET"),
    )
    jwt_algorithm: str = Field(
        default="HS256", validation_alias=_env_alias("jwt_algorithm", "JWT_ALGORITHM")
    )
    jwt_expire_seconds: int = Field(
        default=60 * 60 * 24 * 30,  # 30 days
        validation_alias=_env_alias("jwt_expire_seconds", "JWT_EXPIRE_SECONDS"),
    )

    # Realtime voice websocket (iOS migration)
    realtime_enabled: bool = Field(
        default=True, validation_alias=_env_alias("realtime_enabled", "REALTIME_ENABLED")
    )
    realtime_max_audio_bytes: int = Field(
        default=5 * 1024 * 1024,
        validation_alias=_env_alias("realtime_max_audio_bytes", "REALTIME_MAX_AUDIO_BYTES"),
    )
    realtime_min_turn_interval_ms: int = Field(
        default=700,
        validation_alias=_env_alias(
            "realtime_min_turn_interval_ms", "REALTIME_MIN_TURN_INTERVAL_MS"
        ),
    )
    realtime_session_ttl_seconds: int = Field(
        default=60 * 30,
        validation_alias=_env_alias(
            "realtime_session_ttl_seconds", "REALTIME_SESSION_TTL_SECONDS"
        ),
    )
    realtime_max_history_messages: int = Field(
        default=30,
        validation_alias=_env_alias(
            "realtime_max_history_messages", "REALTIME_MAX_HISTORY_MESSAGES"
        ),
    )
    # Optional provider direct-connect metadata for voice bootstrap.
    doubao_realtime_ws_url: str = Field(
        default="", validation_alias=_env_alias("doubao_realtime_ws_url", "DOUBAO_REALTIME_WS_URL")
    )
    doubao_realtime_ws_uri: str = Field(
        default="/api/v3/realtime/dialogue",
        validation_alias=_env_alias("doubao_realtime_ws_uri", "DOUBAO_REALTIME_WS_URI"),
    )
    doubao_realtime_app_id: str = Field(
        default="", validation_alias=_env_alias("doubao_realtime_app_id", "DOUBAO_REALTIME_APP_ID")
    )
    doubao_realtime_app_key: str = Field(
        default="", validation_alias=_env_alias("doubao_realtime_app_key", "DOUBAO_REALTIME_APP_KEY")
    )
    doubao_realtime_access_token: str = Field(
        default="",
        validation_alias=_env_alias("doubao_realtime_access_token", "DOUBAO_REALTIME_ACCESS_TOKEN"),
    )
    doubao_realtime_resource_id: str = Field(
        default="volc.speech.dialog",
        validation_alias=_env_alias("doubao_realtime_resource_id", "DOUBAO_REALTIME_RESOURCE_ID"),
    )
    doubao_realtime_dialog_model: str = Field(
        default="1.2.1.1",
        validation_alias=_env_alias("doubao_realtime_dialog_model", "DOUBAO_REALTIME_DIALOG_MODEL"),
    )
    # Canonical Doubao TTS speaker across iOS realtime + web/ha2 TTS.
    # Must stay aligned with iOS VoiceToneOption.default (vv).
    doubao_realtime_tts_speaker: str = Field(
        default="zh_female_vv_jupiter_bigtts",
        validation_alias=_env_alias(
            "doubao_realtime_tts_speaker",
            "DOUBAO_REALTIME_TTS_SPEAKER",
            "DOUBAO_TTS_SPEAKER",
        ),
    )
    # Unidirectional HTTP TTS (miniprogram / non-realtime clients).
    # Uses same App-Id / Access-Token as realtime; resource differs from dialog WS.
    doubao_tts_synthesize_url: str = Field(
        default="https://openspeech.bytedance.com/api/v3/tts/unidirectional",
        validation_alias=_env_alias(
            "doubao_tts_synthesize_url",
            "DOUBAO_TTS_SYNTHESIZE_URL",
        ),
    )
    doubao_tts_resource_id: str = Field(
        default="seed-tts-2.0",
        validation_alias=_env_alias(
            "doubao_tts_resource_id",
            "DOUBAO_TTS_RESOURCE_ID",
            "DOUBAO_REALTIME_TTS_RESOURCE_ID",
        ),
    )
    doubao_tts_timeout_seconds: float = Field(
        default=30.0,
        validation_alias=_env_alias(
            "doubao_tts_timeout_seconds",
            "DOUBAO_TTS_TIMEOUT_SECONDS",
        ),
    )

    # SAUC streaming ASR (listening_record mode, 大模型流式语音识别)
    doubao_sauc_asr_ws_url: str = Field(
        default="", validation_alias=_env_alias("doubao_sauc_asr_ws_url", "DOUBAO_SAUC_ASR_WS_URL")
    )
    doubao_sauc_asr_api_key: str = Field(
        default="",
        validation_alias=_env_alias("doubao_sauc_asr_api_key", "DOUBAO_SAUC_ASR_API_KEY"),
    )
    doubao_sauc_asr_resource_id: str = Field(
        default="volc.seedasr.sauc.duration",
        validation_alias=_env_alias(
            "doubao_sauc_asr_resource_id", "DOUBAO_SAUC_ASR_RESOURCE_ID"
        ),
    )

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
