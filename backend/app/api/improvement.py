"""Attraction & relationship improvement coach API."""

from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db.database import get_db_session
from app.services.improvement_coach_service import (
    improvement_coach_service,
    opening_message_from_history,
    task_progress,
)
from app.utils.logging import get_logger

router = APIRouter(prefix="/improvement", tags=["improvement"])
logger = get_logger(__name__)


class ImprovementChatRequest(BaseModel):
    message: str
    session_id: str | None = None


class ImprovementConfirmRequest(BaseModel):
    session_id: str = Field(min_length=1, max_length=64)
    selected_keys: list[str] | None = None


class ImprovementTaskUpdateRequest(BaseModel):
    session_id: str = Field(min_length=1, max_length=64)
    status: Literal["pending", "done"] | None = None
    feedback: str | None = Field(default=None, max_length=500)


class ImprovementSessionResponse(BaseModel):
    session_id: str
    phase: str
    message_count: int
    proposed_focus: list[dict[str, str]]
    plan_items: list[str]
    modules: list[dict[str, Any]]
    tasks: list[dict[str, Any]] = Field(default_factory=list)
    progress: dict[str, int] = Field(default_factory=lambda: {"total": 0, "done": 0, "pending": 0})
    history: list[dict[str, str]]
    opening_message: str | None = None


def _session_not_found() -> HTTPException:
    return HTTPException(
        status_code=404,
        detail={"code": "IMPROVEMENT_SESSION_NOT_FOUND", "message": "提升会话不存在"},
    )


@router.post("/chat")
async def improvement_chat(
    payload: ImprovementChatRequest,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> StreamingResponse:
    if not payload.message.strip():
        raise HTTPException(
            status_code=422,
            detail={"code": "EMPTY_MESSAGE", "message": "消息不能为空"},
        )

    # Ownership must fail with HTTP 404 before StreamingResponse starts
    # (async generators raise too late for FastAPI status codes).
    if payload.session_id:
        existing = await improvement_coach_service.get_session(payload.session_id)
        if existing is not None and existing.user_id != current_user_id:
            raise _session_not_found()

    generator = improvement_coach_service.stream_chat_turn(
        user_id=current_user_id,
        user_message=payload.message.strip(),
        session_id=payload.session_id,
        db=db,
    )
    return StreamingResponse(
        generator,
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@router.get("/session", response_model=ImprovementSessionResponse)
async def get_or_create_improvement_session(
    current_user_id: Annotated[int, Depends(get_current_user)],
    session_id: str | None = None,
) -> ImprovementSessionResponse:
    try:
        session = await improvement_coach_service.get_or_create_with_opening(
            user_id=current_user_id,
            session_id=session_id,
        )
    except ValueError as exc:
        if str(exc) == "IMPROVEMENT_SESSION_NOT_FOUND":
            raise _session_not_found() from exc
        raise
    tasks = session.tasks or []
    return ImprovementSessionResponse(
        session_id=session.session_id,
        phase=session.phase,
        message_count=session.message_count,
        proposed_focus=session.proposed_focus,
        plan_items=session.plan_items,
        modules=session.modules,
        tasks=tasks,
        progress=task_progress(tasks),
        history=session.history,
        opening_message=opening_message_from_history(session.history),
    )


@router.post("/confirm")
async def confirm_improvement_plan(
    payload: ImprovementConfirmRequest,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> dict[str, Any]:
    try:
        return await improvement_coach_service.confirm_plan(
            user_id=current_user_id,
            session_id=payload.session_id,
            selected_keys=payload.selected_keys,
            db=db,
        )
    except ValueError as exc:
        code = str(exc)
        if code == "IMPROVEMENT_SESSION_NOT_FOUND":
            raise _session_not_found() from exc
        if code == "NO_FOCUS_TO_CONFIRM":
            raise HTTPException(
                status_code=422,
                detail={"code": code, "message": "还没有可确认的提升方向，请先多聊几轮"},
            ) from exc
        if code == "IMPROVEMENT_AI_UNAVAILABLE":
            raise HTTPException(
                status_code=503,
                detail={"code": code, "message": "AI 暂时不可用，无法生成任务，请稍后重试"},
            ) from exc
        raise HTTPException(
            status_code=400,
            detail={"code": "CONFIRM_FAILED", "message": code},
        ) from exc


@router.patch("/tasks/{task_id}")
async def update_improvement_task(
    task_id: str,
    payload: ImprovementTaskUpdateRequest,
    current_user_id: Annotated[int, Depends(get_current_user)],
) -> dict[str, Any]:
    if payload.status is None and payload.feedback is None:
        raise HTTPException(
            status_code=422,
            detail={"code": "EMPTY_UPDATE", "message": "请提供 status 或 feedback"},
        )
    try:
        return await improvement_coach_service.update_task(
            user_id=current_user_id,
            session_id=payload.session_id,
            task_id=task_id,
            status=payload.status,
            feedback=payload.feedback,
        )
    except ValueError as exc:
        code = str(exc)
        if code == "IMPROVEMENT_SESSION_NOT_FOUND":
            raise _session_not_found() from exc
        if code == "IMPROVEMENT_TASK_NOT_FOUND":
            raise HTTPException(
                status_code=404,
                detail={"code": code, "message": "任务不存在"},
            ) from exc
        if code == "IMPROVEMENT_NOT_IN_COACHING":
            raise HTTPException(
                status_code=422,
                detail={"code": code, "message": "请先确认提升计划后再跟进任务"},
            ) from exc
        if code == "IMPROVEMENT_TASK_STATUS_INVALID":
            raise HTTPException(
                status_code=422,
                detail={"code": code, "message": "任务状态无效"},
            ) from exc
        raise HTTPException(
            status_code=400,
            detail={"code": "TASK_UPDATE_FAILED", "message": code},
        ) from exc
