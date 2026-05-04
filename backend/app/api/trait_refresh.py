from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db.database import get_db_session
from app.services.trait_refresh_service import trait_refresh_service

router = APIRouter(prefix="/user/trait-refresh-candidates", tags=["trait-refresh"])


class TraitRefreshCandidateItem(BaseModel):
    id: int
    session_id: str
    source_mode: str
    trait_key: str
    proposed_value_text: str | None
    proposed_value_number: float | None
    confidence: float
    evidence_snippet: str
    status: str
    first_seen_at: str
    last_seen_at: str
    updated_at: str


class TraitRefreshCandidateListResponse(BaseModel):
    user_id: int
    total: int
    candidates: list[TraitRefreshCandidateItem]


class TraitRefreshActionResponse(BaseModel):
    id: int
    status: str


class TraitRefreshSummaryItem(BaseModel):
    trait_key: str
    pending_count: int
    confirmed_count: int
    latest_candidate: TraitRefreshCandidateItem


class TraitRefreshSummaryResponse(BaseModel):
    user_id: int
    groups: list[TraitRefreshSummaryItem]


@router.get("", response_model=TraitRefreshCandidateListResponse)
async def list_trait_refresh_candidates(
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_session)],
    status: Annotated[str | None, Query(description="pending | confirmed | rejected | applied")] = None,
    trait_key: Annotated[str | None, Query(description="Filter by trait key")] = None,
    limit: Annotated[int, Query(ge=1, le=200)] = 100,
) -> TraitRefreshCandidateListResponse:
    rows = await trait_refresh_service.list_candidates(
        user_id=current_user_id,
        db=db,
        status=status,
        trait_key=trait_key,
        limit=limit,
    )

    return TraitRefreshCandidateListResponse(
        user_id=current_user_id,
        total=len(rows),
        candidates=[
            TraitRefreshCandidateItem(
                id=row.id,
                session_id=row.session_id,
                source_mode=row.source_mode,
                trait_key=row.trait_key,
                proposed_value_text=row.proposed_value_text,
                proposed_value_number=row.proposed_value_number,
                confidence=row.confidence,
                evidence_snippet=row.evidence_snippet,
                status=row.status,
                first_seen_at=row.first_seen_at.isoformat(),
                last_seen_at=row.last_seen_at.isoformat(),
                updated_at=row.updated_at.isoformat(),
            )
            for row in rows
        ],
    )


@router.post("/{candidate_id}/confirm", response_model=TraitRefreshActionResponse)
async def confirm_trait_refresh_candidate(
    candidate_id: int,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> TraitRefreshActionResponse:
    row = await trait_refresh_service.confirm_candidate(
        user_id=current_user_id,
        candidate_id=candidate_id,
        db=db,
    )
    if row is None:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "候选记录不存在"})
    return TraitRefreshActionResponse(id=row.id, status=row.status)


@router.post("/{candidate_id}/reject", response_model=TraitRefreshActionResponse)
async def reject_trait_refresh_candidate(
    candidate_id: int,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> TraitRefreshActionResponse:
    row = await trait_refresh_service.reject_candidate(
        user_id=current_user_id,
        candidate_id=candidate_id,
        db=db,
    )
    if row is None:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "候选记录不存在"})
    return TraitRefreshActionResponse(id=row.id, status=row.status)


@router.post("/{candidate_id}/apply", response_model=TraitRefreshActionResponse)
async def apply_trait_refresh_candidate(
    candidate_id: int,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> TraitRefreshActionResponse:
    try:
        row = await trait_refresh_service.apply_candidate(
            user_id=current_user_id,
            candidate_id=candidate_id,
            db=db,
        )
    except ValueError as exc:
        if str(exc) == "CANDIDATE_NOT_CONFIRMED":
            raise HTTPException(status_code=409, detail={"code": "CANDIDATE_NOT_CONFIRMED", "message": "请先确认候选后再应用"})
        raise

    if row is None:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "候选记录不存在"})
    return TraitRefreshActionResponse(id=row.id, status=row.status)


@router.get("/summary", response_model=TraitRefreshSummaryResponse)
async def summarize_trait_refresh_candidates(
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> TraitRefreshSummaryResponse:
    groups = await trait_refresh_service.summarize_candidates(
        user_id=current_user_id,
        db=db,
    )

    return TraitRefreshSummaryResponse(
        user_id=current_user_id,
        groups=[
            TraitRefreshSummaryItem(
                trait_key=g["trait_key"],
                pending_count=g["pending_count"],
                confirmed_count=g["confirmed_count"],
                latest_candidate=TraitRefreshCandidateItem(
                    id=g["latest_candidate"].id,
                    session_id=g["latest_candidate"].session_id,
                    source_mode=g["latest_candidate"].source_mode,
                    trait_key=g["latest_candidate"].trait_key,
                    proposed_value_text=g["latest_candidate"].proposed_value_text,
                    proposed_value_number=g["latest_candidate"].proposed_value_number,
                    confidence=g["latest_candidate"].confidence,
                    evidence_snippet=g["latest_candidate"].evidence_snippet,
                    status=g["latest_candidate"].status,
                    first_seen_at=g["latest_candidate"].first_seen_at.isoformat(),
                    last_seen_at=g["latest_candidate"].last_seen_at.isoformat(),
                    updated_at=g["latest_candidate"].updated_at.isoformat(),
                ),
            )
            for g in groups
        ],
    )
