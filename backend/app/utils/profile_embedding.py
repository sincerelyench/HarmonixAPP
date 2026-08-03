from __future__ import annotations

import hashlib
import json
from collections.abc import Iterable, Mapping
from typing import Any

EMBEDDING_SCHEMA_VERSION = 1


def _read(item: Any, key: str) -> Any:
    if isinstance(item, Mapping):
        return item.get(key)
    return getattr(item, key, None)


def build_profile_embedding_text(traits: Iterable[Any]) -> str:
    """将画像特质序列化为跨入口一致、可哈希的文本。"""
    normalized: list[dict[str, Any]] = []
    for item in traits:
        trait_key = str(_read(item, "trait_key") or "").strip()
        if not trait_key:
            continue
        trait_text = _read(item, "trait_text")
        trait_value = _read(item, "trait_value")
        normalized.append(
            {
                "trait_key": trait_key,
                "trait_text": (
                    str(trait_text).strip()
                    if trait_text is not None and str(trait_text).strip()
                    else None
                ),
                "trait_value": float(trait_value) if trait_value is not None else None,
            }
        )
    normalized.sort(key=lambda item: item["trait_key"])
    return json.dumps(
        {
            "schema_version": EMBEDDING_SCHEMA_VERSION,
            "traits": normalized,
        },
        ensure_ascii=False,
        sort_keys=True,
        separators=(",", ":"),
    )


def profile_embedding_content_hash(content: str) -> str:
    return hashlib.sha256(content.encode("utf-8")).hexdigest()
