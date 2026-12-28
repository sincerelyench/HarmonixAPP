"""Attraction & relationship improvement coach API."""

from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db.database import get_db_session
from app.services.improvement_coach_service import improvement_coach_service
from app.utils.logging import get_logger

router = APIRouter(prefix="/improvement", tags=["improvement"])
logger = get_logger(__name__)


class ImprovementChatRequest(BaseModel):
    message: str
    session_id: str | None = None


class ImprovementConfirmRequest(BaseModel):
    session_id: str = Field(min_length=1, max_length=64)
    selected_keys: list[str] | None = None


class ImprovementDraftRequest(BaseModel):
    session_id: str = Field(min_length=1, max_length=64)
    selected_keys: list[str] | None = None
    force: bool = False
    # Excerpt that opened 提升计划 (self-talk or a rejection reason). Wording only.
    user_focus: str | None = Field(default=None, max_length=200)


class ImprovementTaskUpdateRequest(BaseModel):
    session_id: str = Field(min_length=1, max_length=64)
    status: Literal["pending", "partial", "blocked", "done"] | None = None
    feedback: str | None = Field(default=None, max_length=500)


class ImprovementSessionResponse(BaseModel):
    session_id: str
    phase: str
    message_count: int
    proposed_focus: list[dict[str, str]]
    plan_items: list[str]
    modules: list[dict[str, Any]]
    tasks: list[dict[str, Any]] = Field(default_factory=list)
    rationale: str = ""
    how_to_execute: str = ""
    expected_outcomes: list[str] = Field(default_factory=list)
    progress: dict[str, int] = Field(
        default_factory=lambda: {
            "total": 0,
            "done": 0,
            "pending": 0,
            "partial": 0,
            "blocked": 0,
        }
    )
    history: list[dict[str, str]]
    opening_message: str | None = None
    today_tasks: list[dict[str, Any]] = Field(default_factory=list)
    day_index: int = 0
    daily_brief: str | None = None


def _session_not_found() -> HTTPException:
    return HTTPException(
        status_code=404,
        detail={"code": "IMPROVEMENT_SESSION_NOT_FOUND", "message": "提升会话不存在"},
    )


def _map_plan_value_error(exc: ValueError) -> HTTPException:
    code = str(exc)
    if code == "IMPROVEMENT_SESSION_NOT_FOUND":
        return _session_not_found()
    if code == "NO_FOCUS_TO_CONFIRM":
        return HTTPException(
            status_code=422,
            detail={"code": code, "message": "还没有可确认的提升方向，请先多聊几轮"},
        )
    if code == "IMPROVEMENT_AI_UNAVAILABLE":
        return HTTPException(
            status_code=503,
            detail={"code": code, "message": "AI 暂时不可用，无法生成计划预览，请稍后重试"},
        )
    if code == "IMPROVEMENT_ALREADY_CONFIRMED":
        return HTTPException(
            status_code=422,
            detail={"code": code, "message": "计划已确认，可在任务区继续练习；如需新计划请新开会话"},
        )
    return HTTPException(
        status_code=400,
        detail={"code": "PLAN_ACTION_FAILED", "message": code},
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
    db: Annotated[AsyncSession, Depends(get_db_session)],
    session_id: str | None = None,
) -> ImprovementSessionResponse:
    try:
        session = await improvement_coach_service.get_or_create_with_opening(
            user_id=current_user_id,
            session_id=session_id,
            db=db,
        )
    except ValueError as exc:
        if str(exc) == "IMPROVEMENT_SESSION_NOT_FOUND":
            raise _session_not_found() from exc
        raise
    view = improvement_coach_service.session_view(session)
    return ImprovementSessionResponse(**view)


@router.post("/draft", response_model=ImprovementSessionResponse)
async def draft_improvement_plan(
    payload: ImprovementDraftRequest,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> ImprovementSessionResponse:
    """Generate plan preview (why/how/benefits + steps) before confirm."""
    try:
        view = await improvement_coach_service.draft_plan(
            user_id=current_user_id,
            session_id=payload.session_id,
            selected_keys=payload.selected_keys,
            db=db,
            force=payload.force,
            user_focus=payload.user_focus,
        )
    except ValueError as exc:
        raise _map_plan_value_error(exc) from exc
    return ImprovementSessionResponse(**view)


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
        raise _map_plan_value_error(exc) from exc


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
