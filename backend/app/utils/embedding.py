import logging
import math
from typing import Any

import httpx

from app.config import get_settings
from app.db.redis import cache_get_json, cache_set_json

settings = get_settings()
logger = logging.getLogger(__name__)


def _normalize_openai_base(endpoint: str) -> str:
    normalized = endpoint.rstrip("/")
    if normalized.endswith("/v1"):
        normalized = normalized[: -len("/v1")]
    return normalized


class EmbeddingService:
    def __init__(self) -> None:
        endpoint = settings.doubao_base_url.rstrip("/")
        self._base_url = _normalize_openai_base(endpoint)
        self._api_key = settings.doubao_api_key or "missing-api-key"
        uri = settings.doubao_embedding_uri or "/embeddings"
        if not uri.startswith("/"):
            uri = "/" + uri
        self._embedding_uri = uri
        self._model = settings.doubao_embedding_model

    def _is_multimodal_uri(self) -> bool:
        return self._embedding_uri.endswith("/multimodal")

    def _build_request(self, text: str) -> dict[str, Any]:
        if self._is_multimodal_uri():
            return {
                "model": self._model,
                "encoding_format": "float",
                "input": [{"type": "text", "text": text}],
            }
        return {
            "model": self._model,
            "input": text,
            "dimensions": settings.doubao_embedding_dim,
        }

    @staticmethod
    def _extract_embedding(payload: dict[str, Any]) -> list[float]:
        data = payload.get("data")
        if isinstance(data, list) and data:
            first = data[0]
            if isinstance(first, dict) and isinstance(first.get("embedding"), list):
                return [float(v) for v in first["embedding"]]
        if isinstance(data, dict) and isinstance(data.get("embedding"), list):
            return [float(v) for v in data["embedding"]]
        raise ValueError("embedding payload missing data.embedding")

    @staticmethod
    def _l2_normalize(vector: list[float]) -> list[float]:
        if not vector or any(not math.isfinite(value) for value in vector):
            raise ValueError("embedding contains empty or non-finite values")
        norm = math.sqrt(sum(v * v for v in vector))
        if norm <= 0:
            raise ValueError("embedding must not be a zero vector")
        return [v / norm for v in vector]

    async def get_embedding(
        self, text: str, cache_key: str | None = None
    ) -> list[float]:
        if cache_key is not None:
            cached = await cache_get_json(cache_key)
            if isinstance(cached, list):
                return [float(v) for v in cached]

        url = f"{self._base_url}{self._embedding_uri}"
        headers = {
            "Authorization": f"Bearer {self._api_key}",
            "Content-Type": "application/json",
        }
        body = self._build_request(text)
        async with httpx.AsyncClient(timeout=20) as client:
            response = await client.post(url, headers=headers, json=body)
        response.raise_for_status()
        payload = response.json()
        if not isinstance(payload, dict):
            raise ValueError("embedding payload is not a json object")

        vector = self._extract_embedding(payload)
        vector = self._l2_normalize(vector)

        if len(vector) != settings.doubao_embedding_dim:
            raise ValueError(
                "embedding dimension mismatch: got "
                f"{len(vector)}, expected {settings.doubao_embedding_dim}. "
                "Check DOUBAO_EMBEDDING_DIM or embedding model."
            )

        if cache_key is not None:
            await cache_set_json(cache_key, vector, ttl_seconds=60 * 60 * 24)
        return vector


embedding_service = EmbeddingService()
