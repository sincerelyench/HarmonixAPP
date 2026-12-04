"""
Bots API for Someone SPA / Personal Agent invent.
  POST /bots/invent — polish custom bot metadata from a free-form requirement

LLM traits/naming only — never match scoring or state transitions.
"""

from typing import Annotated, Any

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db.database import get_db_session
from app.services.bot_invent_service import invent_bot
from app.utils.errors import raise_http_error
from app.utils.logging import get_logger
from app.utils.rate_limit import allow_request, hour_bucket

router = APIRouter(prefix="/bots", tags=["bots"])
logger = get_logger(__name__)


class InventBotRequest(BaseModel):
    requirement: str = Field(..., min_length=2, max_length=500)


class InventedBot(BaseModel):
    title: str
    subtitle: str
    opening: str
    system_prompt: str
    requirement: str


class InventBotResponse(BaseModel):
    bot: InventedBot
    polished: bool


@router.post("/invent", response_model=InventBotResponse)
async def invent_custom_bot(
    payload: InventBotRequest,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> InventBotResponse:
    """
    Create metadata for a custom Personal Agent from a user requirement.
    Seed / first chat turn is started by the client via POST /companion/chat
    with agent_brief=requirement (not this endpoint).
    """
    _ = db  # auth + future persistence; invent itself is stateless
    allowed, _remaining = await allow_request(
        f"bots_invent:{current_user_id}:{hour_bucket()}",
        limit=30,
        window_seconds=3600,
    )
    if not allowed:
        raise_http_error(
            status_code=429,
            code="RATE_LIMIT_BOTS_INVENT",
            message="创建助手太频繁了，请稍后再试",
        )

    requirement = payload.requirement.strip()
    logger.info(
        "bots.invent_request user_id=%s req_len=%s",
        current_user_id,
        len(requirement),
    )
    fields, polished = await invent_bot(requirement)
    bot = InventedBot(**fields)
    return InventBotResponse(bot=bot, polished=polished)
