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

    llm_response_endpoint: str = Field(
        validation_alias=AliasChoices(
            "LLM_RESPONSE_ENDPOINT",
            "AZURE_OPENAI_RESPONSE_ENDPOINT",
            "AZURE_RESPONSES_ENDPOINT",
            "AZURE_OPENAI_ENDPOINT",
            "AZURE_COGNITIVE_ENDPOINT",
            "AZURE_AI_ENDPOINT",
        )
    )
    llm_response_api_key: str = Field(
        validation_alias=AliasChoices(
            "LLM_RESPONSE_API_KEY",
            "AZURE_OPENAI_RESPONSE_API_KEY",
            "AZURE_RESPONSES_API_KEY",
            "AZURE_OPENAI_API_KEY",
            "AZURE_COGNITIVE_API_KEY",
            "AZURE_AI_API_KEY",
        )
    )
    llm_response_model: str | None = Field(
        default=None,
        validation_alias=AliasChoices(
            "LLM_RESPONSE_MODEL",
            "AZURE_OPENAI_RESPONSE_MODEL",
            "AZURE_RESPONSES_MODEL",
            "AZURE_OPENAI_CHAT_MODEL",
            "AZURE_OPENAI_MODEL",
            "AZURE_OPENAI_DEPLOYMENT",
            "AZURE_COGNITIVE_CHAT_MODEL",
            "AZURE_AI_CHAT_MODEL",
        )
    )
    embedding_endpoint: str | None = Field(
        default=None,
        validation_alias=AliasChoices(
            "EMBEDDING_ENDPOINT",
            "AZURE_OPENAI_EMBEDDING_ENDPOINT",
            "AZURE_EMBEDDING_ENDPOINT",
        ),
    )
    embedding_api_key: str | None = Field(
        default=None,
        validation_alias=AliasChoices(
            "EMBEDDING_API_KEY",
            "AZURE_OPENAI_EMBEDDING_API_KEY",
            "AZURE_EMBEDDING_API_KEY",
        ),
    )
    embedding_model: str | None = Field(
        default=None,
        validation_alias=AliasChoices(
            "EMBEDDING_MODEL",
            "AZURE_OPENAI_EMBEDDING_MODEL",
            "AZURE_OPENAI_EMBEDDING_DEPLOYMENT",
            "AZURE_COGNITIVE_EMBEDDING_MODEL",
            "AZURE_AI_EMBEDDING_MODEL",
        )
    )
    embedding_vector_dim: int = Field(
        default=1024,
        validation_alias=AliasChoices("EMBEDDING_VECTOR_DIM"),
    )
    azure_openai_api_version: str = "2024-02-01"

    minio_endpoint: str = "localhost:9000"
    minio_access_key: str = "minioadmin"
    minio_secret_key: str = "minioadmin"
    minio_bucket: str = "harmonix-docs"
    minio_secure: bool = False

    admin_review_key: str = "change-me"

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
