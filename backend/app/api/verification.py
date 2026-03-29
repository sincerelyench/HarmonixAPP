import hmac

from fastapi import APIRouter, Depends, File, Header, UploadFile
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.db.database import get_db_session
from app.schemas.verification import (
    DocType,
    VerificationReviewRequest,
    VerificationReviewResponse,
    VerificationStatusResponse,
    VerificationUploadResponse,
)
from app.services.verification_service import verification_service
from app.utils.errors import raise_http_error

router = APIRouter(prefix="/verify", tags=["verification"])
settings = get_settings()

_MAX_FILE_BYTES = 10 * 1024 * 1024  # 10 MB


@router.post("/upload", response_model=VerificationUploadResponse)
async def upload_document(
    user_id: int,
    doc_type: DocType,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db_session),
) -> VerificationUploadResponse:
    # H5: Enforce file size limit before reading the full payload.
    payload = await file.read(_MAX_FILE_BYTES + 1)
    if len(payload) > _MAX_FILE_BYTES:
        raise_http_error(
            status_code=413,
            code="VERIFY_FILE_TOO_LARGE",
            message=f"File too large. Maximum allowed size is {_MAX_FILE_BYTES // (1024 * 1024)} MB.",
        )
    if not payload:
        raise_http_error(
            status_code=400,
            code="VERIFY_FILE_EMPTY",
            message="Uploaded file is empty",
        )

    try:
        doc = await verification_service.upload_document(
            db=db,
            user_id=user_id,
            doc_type=doc_type,
            filename=file.filename or "document.bin",
            content_type=file.content_type or "application/octet-stream",
            payload=payload,
        )
    except ValueError as exc:
        raise_http_error(
            status_code=400,
            code="VERIFY_UPLOAD_FAILED",
            message=str(exc),
        )

    return VerificationUploadResponse(
        doc_id=doc.id,
        user_id=doc.user_id,
        doc_type=doc.doc_type,
        file_url=doc.file_url,
        status=doc.status,
    )


@router.get("/status/{user_id}", response_model=VerificationStatusResponse)
async def get_status(
    user_id: int,
    db: AsyncSession = Depends(get_db_session),
) -> VerificationStatusResponse:
    try:
        documents = await verification_service.get_status(db=db, user_id=user_id)
    except ValueError as exc:
        raise_http_error(
            status_code=404,
            code="VERIFY_STATUS_NOT_FOUND",
            message=str(exc),
        )

    return VerificationStatusResponse(user_id=user_id, documents=documents)


@router.patch("/{doc_id}/review", response_model=VerificationReviewResponse)
async def review_document(
    doc_id: int,
    payload: VerificationReviewRequest,
    x_admin_key: str = Header(default="", alias="X-Admin-Key"),
    db: AsyncSession = Depends(get_db_session),
) -> VerificationReviewResponse:
    # M11: Use hmac.compare_digest to prevent timing-based key enumeration.
    if not hmac.compare_digest(x_admin_key, settings.admin_review_key):
        raise_http_error(
            status_code=403,
            code="VERIFY_ADMIN_KEY_INVALID",
            message="Invalid admin key",
        )

    try:
        doc = await verification_service.review_document(
            db=db,
            doc_id=doc_id,
            status=payload.status,
            reviewer_note=payload.reviewer_note,
        )
    except ValueError as exc:
        raise_http_error(
            status_code=404,
            code="VERIFY_REVIEW_FAILED",
            message=str(exc),
        )

    return VerificationReviewResponse(
        doc_id=doc.id,
        status=doc.status,
        reviewer_note=doc.reviewer_note,
    )
