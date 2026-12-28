"""按画像内容、模型和序列化版本增量重算 embedding。"""

from __future__ import annotations

import argparse
import asyncio
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert

from app.ai.gateway import ai_gateway
from app.config import get_settings
from app.db.database import SessionLocal
from app.db.redis import cache_delete
from app.models.user import UserEmbedding, UserTrait
from app.utils.profile_embedding import (
    EMBEDDING_SCHEMA_VERSION,
    build_profile_embedding_text,
    profile_embedding_cache_key,
    profile_embedding_content_hash,
)

settings = get_settings()


async def rebuild_embeddings(
    *,
    user_id: int | None,
    limit: int | None,
    force: bool,
) -> tuple[int, int]:
    rebuilt = 0
    skipped = 0
    async with SessionLocal() as db:
        user_stmt = select(UserTrait.user_id).distinct().order_by(UserTrait.user_id)
        if user_id is not None:
            user_stmt = user_stmt.where(UserTrait.user_id == user_id)
        if limit is not None:
            user_stmt = user_stmt.limit(limit)
        user_ids = list(await db.scalars(user_stmt))

        for current_user_id in user_ids:
            traits = list(
                await db.scalars(
                    select(UserTrait)
                    .where(UserTrait.user_id == current_user_id)
                    .order_by(UserTrait.trait_key)
                )
            )
            content = build_profile_embedding_text(traits)
            content_hash = profile_embedding_content_hash(content)
            existing = await db.scalar(
                select(UserEmbedding).where(
                    UserEmbedding.user_id == current_user_id
                )
            )
            is_current = (
                existing is not None
                and existing.model_name == settings.doubao_embedding_model
                and existing.embedding_dim == settings.doubao_embedding_dim
                and existing.content_hash == content_hash
                and existing.schema_version == EMBEDDING_SCHEMA_VERSION
            )
            if is_current and not force:
                skipped += 1
                continue

            vector = await ai_gateway.embed_text(
                purpose="embedding.profile",
                text=content,
                cache_key=None,
            )
            now = datetime.now(UTC)
            await db.execute(
                pg_insert(UserEmbedding)
                .values(
                    user_id=current_user_id,
                    embedding=vector,
                    model_name=settings.doubao_embedding_model,
                    embedding_dim=len(vector),
                    content_hash=content_hash,
                    schema_version=EMBEDDING_SCHEMA_VERSION,
                    updated_at=now,
                )
                .on_conflict_do_update(
                    index_elements=["user_id"],
                    set_={
                        "embedding": vector,
                        "model_name": settings.doubao_embedding_model,
                        "embedding_dim": len(vector),
                        "content_hash": content_hash,
                        "schema_version": EMBEDDING_SCHEMA_VERSION,
                        "updated_at": now,
                    },
                )
            )
            await db.commit()
            await cache_delete(
                profile_embedding_cache_key(current_user_id, settings.doubao_embedding_model),
                f"matches:{current_user_id}",
            )
            rebuilt += 1
            print(f"已重算用户 {current_user_id} 的 embedding")

    return rebuilt, skipped


def _parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="增量重算用户画像 embedding")
    parser.add_argument("--user-id", type=int, default=None)
    parser.add_argument("--limit", type=int, default=None)
    parser.add_argument("--force", action="store_true")
    return parser.parse_args()


async def _main() -> None:
    args = _parse_args()
    rebuilt, skipped = await rebuild_embeddings(
        user_id=args.user_id,
        limit=args.limit,
        force=args.force,
    )
    print(f"完成：重算 {rebuilt}，跳过 {skipped}")


if __name__ == "__main__":
    asyncio.run(_main())
