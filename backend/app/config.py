from functools import lru_cache
from typing import Literal

from pydantic import AliasChoices, Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env", env_file_encoding="utf-8", extra="ignore"
    )

    app_env: Literal["development", "staging", "production"] = "development"
    log_level: str = "INFO"
    api_prefix: str = "/api/v1"
    cors_origins: list[str] = Field(default_factory=lambda: ["http://localhost:5173"])

    database_url: str = "postgresql+asyncpg://harmonix:harmonix@localhost:5432/harmonix"
    redis_url: str = "redis://localhost:6379/0"

    llm_endpoint: str = Field(
        validation_alias=AliasChoices(
            "LLM_ENDPOINT",
            "QWEN_ENDPOINT",
            "DASHSCOPE_ENDPOINT",
        )
    )
    llm_api_key: str = Field(
        validation_alias=AliasChoices(
            "LLM_API_KEY",
            "QWEN_API_KEY",
            "DASHSCOPE_API_KEY",
        )
    )
    llm_model: str = Field(
        default="qwen-plus",
        validation_alias=AliasChoices(
            "LLM_MODEL",
            "QWEN_MODEL",
        )
    )
    embedding_endpoint: str | None = Field(
        default=None,
        validation_alias=AliasChoices(
            "EMBEDDING_ENDPOINT",
            "QWEN_EMBEDDING_ENDPOINT",
            "DASHSCOPE_EMBEDDING_ENDPOINT",
        ),
    )
    embedding_api_key: str | None = Field(
        default=None,
        validation_alias=AliasChoices(
            "EMBEDDING_API_KEY",
            "QWEN_EMBEDDING_API_KEY",
            "DASHSCOPE_EMBEDDING_API_KEY",
        ),
    )
    embedding_model: str | None = Field(
        default=None,
        validation_alias=AliasChoices(
            "EMBEDDING_MODEL",
            "QWEN_EMBEDDING_MODEL",
            "DASHSCOPE_EMBEDDING_MODEL",
        )
    )
    embedding_vector_dim: int = Field(
        default=1024,
        validation_alias=AliasChoices("EMBEDDING_VECTOR_DIM"),
    )
    minio_endpoint: str = "localhost:9000"
    minio_access_key: str = "minioadmin"
    minio_secret_key: str = "minioadmin"
    minio_bucket: str = "harmonix-docs"
    minio_secure: bool = False

    admin_review_key: str = "change-me"

    # ASR (Automatic Speech Recognition) — optional; used by POST /ai/speech-to-text
    # If asr_api_key is empty the endpoint returns 503 with a user-friendly message.
    asr_api_key: str = Field(
        default="",
        validation_alias=AliasChoices(
            "ASR_API_KEY",
            "WHISPER_API_KEY",
        ),
    )
    asr_endpoint: str | None = Field(
        default=None,
        validation_alias=AliasChoices(
            "ASR_ENDPOINT",
            "WHISPER_ENDPOINT",
        ),
    )
    asr_model: str = Field(
        default="whisper-1",
        validation_alias=AliasChoices(
            "ASR_MODEL",
            "WHISPER_MODEL",
        ),
    )

    # WeChat Mini Program credentials
    wechat_app_id: str = ""
    wechat_app_secret: str = ""

    # JWT session tokens
    jwt_secret: str = "change-me-jwt-secret"
    jwt_algorithm: str = "HS256"
    jwt_expire_seconds: int = 60 * 60 * 24 * 30  # 30 days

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
