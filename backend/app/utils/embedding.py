import logging

from openai import AsyncAzureOpenAI, AsyncOpenAI

from app.config import get_settings
from app.db.redis import cache_get_json, cache_set_json

settings = get_settings()
logger = logging.getLogger(__name__)


def _normalize_openai_base(endpoint: str) -> str:
    normalized = endpoint.rstrip("/")
    if "/openai/v1" in normalized:
        return normalized.split("/openai/v1", 1)[0] + "/openai/v1"
    return normalized + "/openai/v1"


class EmbeddingService:
    def __init__(self) -> None:
        endpoint_raw = (
            settings.embedding_endpoint
            or settings.llm_response_endpoint
        )
        api_key = (
            settings.embedding_api_key
            or settings.llm_response_api_key
        )

        if not endpoint_raw or not api_key:
            raise ValueError(
                "Embedding endpoint/api key are required (or fallback to response endpoint/api key)"
            )

        endpoint = endpoint_raw.rstrip("/")
        if "services.ai.azure.com" in endpoint and "/api/projects/" in endpoint:
            base = _normalize_openai_base(endpoint)
            self._client = AsyncOpenAI(
                base_url=f"{base}/",
                api_key=api_key,
            )
        else:
            self._client = AsyncAzureOpenAI(
                azure_endpoint=endpoint,
                api_key=api_key,
                api_version=settings.azure_openai_api_version,
            )
        self._model = settings.embedding_model

    async def get_embedding(
        self, text: str, cache_key: str | None = None
    ) -> list[float]:
        if cache_key is not None:
            cached = await cache_get_json(cache_key)
            if isinstance(cached, list):
                return [float(v) for v in cached]

        request_kwargs: dict[str, str] = {"input": text}
        if self._model:
            request_kwargs["model"] = self._model

        response = await self._client.embeddings.create(**request_kwargs)
        vector = [float(v) for v in response.data[0].embedding]

        if len(vector) != settings.embedding_vector_dim:
            raise ValueError(
                "embedding dimension mismatch: got "
                f"{len(vector)}, expected {settings.embedding_vector_dim}. "
                "Check EMBEDDING_VECTOR_DIM or embedding model."
            )

        if cache_key is not None:
            await cache_set_json(cache_key, vector, ttl_seconds=60 * 60 * 24)
        return vector


embedding_service = EmbeddingService()
