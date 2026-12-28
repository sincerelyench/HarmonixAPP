from __future__ import annotations

from types import SimpleNamespace

import pytest

from app.config import Settings, get_settings
from app.services.match_engine import match_engine_service
from app.utils.embedding import EmbeddingService
from app.utils.profile_embedding import (
    build_profile_embedding_text,
    profile_embedding_cache_key,
)

settings = get_settings()


def test_profile_embedding_serialization_is_order_independent() -> None:
    onboarding_traits = [
        {"trait_key": "values", "trait_text": "真诚, 成长", "trait_value": None},
        {"trait_key": "extroversion", "trait_text": None, "trait_value": 0.6},
    ]
    refreshed_traits = [
        SimpleNamespace(
            trait_key="extroversion",
            trait_text=None,
            trait_value=0.6,
        ),
        SimpleNamespace(
            trait_key="values",
            trait_text="真诚, 成长",
            trait_value=None,
        ),
    ]

    assert build_profile_embedding_text(onboarding_traits) == build_profile_embedding_text(
        refreshed_traits
    )


def test_embedding_rejects_zero_vector() -> None:
    with pytest.raises(ValueError, match="zero vector"):
        EmbeddingService._l2_normalize([0.0, 0.0])


class _RecallDB:
    def __init__(self, embedding, scalar_rows: list[object]) -> None:
        self.embedding = embedding
        self.scalar_rows = scalar_rows
        self.scalars_calls = 0

    async def scalar(self, *_args, **_kwargs):
        return self.embedding

    async def scalars(self, *_args, **_kwargs):
        index = self.scalars_calls
        self.scalars_calls += 1
        row = self.scalar_rows[index]
        if isinstance(row, Exception):
            raise row
        return row


@pytest.mark.asyncio
async def test_model_mismatch_uses_plain_fallback(caplog) -> None:
    db = _RecallDB(
        SimpleNamespace(
            embedding=[0.1] * settings.doubao_embedding_dim,
            embedding_dim=settings.doubao_embedding_dim,
            model_name="legacy",
            schema_version=1,
        ),
        [[202, 203]],
    )

    rows = await match_engine_service._recall_candidates(
        db=db,
        user_id=101,
        limit=10,
    )

    assert rows == [202, 203]
    assert "reason=model_mismatch" in caplog.text
    assert "embedding_rebuild_candidate" in caplog.text


@pytest.mark.asyncio
async def test_ann_exception_uses_plain_fallback(caplog) -> None:
    db = _RecallDB(
        SimpleNamespace(
            embedding=[0.1] * settings.doubao_embedding_dim,
            embedding_dim=settings.doubao_embedding_dim,
            model_name=settings.doubao_embedding_model,
            schema_version=1,
        ),
        [RuntimeError("ANN unavailable"), [204]],
    )

    rows = await match_engine_service._recall_candidates(
        db=db,
        user_id=101,
        limit=10,
    )

    assert rows == [204]
    assert "reason=ann_error" in caplog.text


def test_profile_embedding_cache_key_includes_model() -> None:
    old_key = profile_embedding_cache_key(101, "doubao-embedding-vision-250615")
    new_key = profile_embedding_cache_key(101, "doubao-embedding-vision-251215")
    # 换模型后缓存键必须不同，否则 TTL 内旧向量会以新 model_name 写库。
    assert old_key != new_key
    assert new_key == "embedding:doubao-embedding-vision-251215:101"


def test_doubao_embedding_default_model_migrated_to_251215(monkeypatch) -> None:
    monkeypatch.delenv("DOUBAO_EMBEDDING_MODEL", raising=False)
    monkeypatch.delenv("doubao_embedding_model", raising=False)
    config = Settings(_env_file=None)
    assert config.doubao_embedding_model == "doubao-embedding-vision-251215"
