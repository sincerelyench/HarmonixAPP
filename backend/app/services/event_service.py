"""
event_service.py — thin helper for inserting rows into the `events` audit table.

Usage:
    await event_service.log(db, event_type="match.created", user_id=1,
                            target_user_id=2, meta={"match_id": 42})

The call is fire-and-log: failures are caught and only emit a warning so that
they never break the calling transaction.
"""

from __future__ import annotations

import logging
from datetime import UTC, datetime
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.event import Event

logger = logging.getLogger(__name__)


class EventService:
    async def log(
        self,
        db: AsyncSession,
        event_type: str,
        *,
        user_id: int | None = None,
        target_user_id: int | None = None,
        meta: dict[str, Any] | None = None,
    ) -> None:
        try:
            db.add(
                Event(
                    event_type=event_type,
                    user_id=user_id,
                    target_user_id=target_user_id,
                    event_meta=meta,
                    created_at=datetime.now(UTC),
                )
            )
            await db.flush()
        except Exception as exc:
            logger.warning(
                "event.log_failed event_type=%s user_id=%s error=%s",
                event_type,
                user_id,
                exc,
            )


event_service = EventService()
