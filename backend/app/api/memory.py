"""
Memory API:
  GET /memory/{user_id}           — list active memories for a user (own or admin)
  DELETE /memory/{user_id}/{id}   — soft-delete a specific memory record
"""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, ConfigDict
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db.database import get_db_session
from app.services.memory_service import memory_service
from app.utils.logging import get_logger

router = APIRouter(prefix="/memory", tags=["memory"])
logger = get_logger(__name__)


# ── Response schemas ───────────────────────────────────────────────────────────

class MemoryRecord(BaseModel):
    """Public representation of a single UserMemory row."""
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    match_id: int | None
    layer: str
    memory_type: str
    name: str
    description: str
    # content is intentionally omitted from the list response to keep payloads small.
    source: str
    confidence: float
    created_at: str   # ISO-8601 string; avoids datetime serialisation edge cases
    updated_at: str
    last_validated_at: str | None
    expires_at: str | None


class MemoryListResponse(BaseModel):
    user_id: int
    total: int
    memories: list[MemoryRecord]


# ── Endpoints ──────────────────────────────────────────────────────────────────

@router.get("/{user_id}", response_model=MemoryListResponse)
async def list_memories(
    user_id: int,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_session)],
    layer: Annotated[str | None, Query(description="Filter by layer: user | relationship | private")] = None,
    memory_type: Annotated[str | None, Query(description="Filter by type: preference | feedback | context | reference")] = None,
) -> MemoryListResponse:
    """
    Return all active (non-deleted, non-expired) memories for *user_id*.

    Access control: users may only fetch their own memories.
    """
    if current_user_id != user_id:
        raise HTTPException(
            status_code=403,
            detail={"code": "FORBIDDEN", "message": "不能查看他人的记忆记录"},
        )

    logger.info(
        "memory.list_request user_id=%s layer=%s type=%s",
        user_id, layer, memory_type,
    )

    try:
        rows = await memory_service.list_memories(user_id, db, layer=layer, memory_type=memory_type)
    except Exception as exc:
        logger.error("memory.list_failed user_id=%s error=%s", user_id, exc)
        raise HTTPException(status_code=500, detail={"code": "INTERNAL_ERROR", "message": "获取记忆失败"})

    def _to_record(mem) -> MemoryRecord:
        return MemoryRecord(
            id=mem.id,
            user_id=mem.user_id,
            match_id=mem.match_id,
            layer=mem.layer,
            memory_type=mem.memory_type,
            name=mem.name,
            description=mem.description,
            source=mem.source,
            confidence=mem.confidence,
            created_at=mem.created_at.isoformat() if mem.created_at else "",
            updated_at=mem.updated_at.isoformat() if mem.updated_at else "",
            last_validated_at=mem.last_validated_at.isoformat() if mem.last_validated_at else None,
            expires_at=mem.expires_at.isoformat() if mem.expires_at else None,
        )

    records = [_to_record(m) for m in rows]
    return MemoryListResponse(user_id=user_id, total=len(records), memories=records)


@router.delete("/{user_id}/{memory_id}", status_code=204)
async def delete_memory(
    user_id: int,
    memory_id: int,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> None:
    """
    Soft-delete a specific memory record.

    Users can delete their own memories to exercise data rights.
    The record is marked is_deleted=1; it is never hard-deleted.
    """
    if current_user_id != user_id:
        raise HTTPException(
            status_code=403,
            detail={"code": "FORBIDDEN", "message": "不能删除他人的记忆记录"},
        )

    from sqlalchemy import select
    from app.models.user import UserMemory

    result = await db.execute(
        select(UserMemory).where(
            UserMemory.id == memory_id,
            UserMemory.user_id == user_id,
        )
    )
    mem = result.scalars().first()
    if mem is None:
        raise HTTPException(
            status_code=404,
            detail={"code": "NOT_FOUND", "message": "记忆记录不存在"},
        )

    mem.is_deleted = 1
    await db.commit()

    logger.info("memory.deleted user_id=%s memory_id=%s", user_id, memory_id)
