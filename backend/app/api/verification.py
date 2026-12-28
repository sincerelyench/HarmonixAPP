import hmac
from typing import Annotated, cast

from fastapi import APIRouter, Depends, File, Header, UploadFile
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.config import get_settings
from app.db.database import get_db_session
from app.schemas.verification import (
    DocStatus,
    DocType,
    VerificationReviewRequest,
    VerificationReviewResponse,
    VerificationStatusResponse,
    VerificationUploadResponse,
)
from app.services.authenticity_catalog import StoredDoc, build_sections
from app.services.media_bytes import media_allowed, sniff_media
from app.services.verification_service import verification_service
from app.utils.errors import raise_http_error

router = APIRouter(prefix="/verify", tags=["verification"])
settings = get_settings()

_MAX_IMAGE_BYTES = 10 * 1024 * 1024  # 10 MB
_MAX_VIDEO_BYTES = 50 * 1024 * 1024  # 50 MB

_IMAGE = frozenset({"image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"})
_FILE = _IMAGE | frozenset({"application/pdf"})
_VIDEO = frozenset({"video/mp4", "video/quicktime", "video/webm", "video/x-m4v"})
_FACE = _IMAGE | _VIDEO
_TEXT = frozenset({"text/plain"})

_ALLOWED_MIME: dict[str, frozenset[str]] = {
    "photo": _IMAGE,
    "photo_liveness": _VIDEO,
    "work_wecom": _IMAGE,
    "work_badge": _IMAGE,
    "work_social_security": _FILE,
    "property_certificate": _IMAGE,
    "appearance": _IMAGE,
    "vehicle_license": _IMAGE,
    "education_chsi": _FILE,
    "education_chsi_code": _TEXT | _FILE,
    "id_card": _FILE,
    "id_face": _FACE,
    "marriage": _FILE,
    "income_tax_record": _FILE,
    "income_tax_detail": _FILE,
    "degree": _FILE,
    "salary": _FILE,
    "video": _VIDEO,
}


class VerificationDocUrlResponse(BaseModel):
    doc_id: int
    url: str
    expires_in: int = Field(description="Presigned URL lifetime in seconds")


@router.post("/upload", response_model=VerificationUploadResponse)
async def upload_document(
    doc_type: DocType,
    current_user_id: Annotated[int, Depends(get_current_user)],
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db_session),
) -> VerificationUploadResponse:
    max_bytes = _MAX_VIDEO_BYTES if doc_type in {"video", "photo_liveness", "id_face"} else _MAX_IMAGE_BYTES
    payload = await file.read(max_bytes + 1)
    if len(payload) > max_bytes:
        raise_http_error(
            status_code=413,
            code="VERIFY_FILE_TOO_LARGE",
            message=(
                f"File too large. Maximum allowed size is "
                f"{max_bytes // (1024 * 1024)} MB."
            ),
        )
    if not payload:
        raise_http_error(
            status_code=400,
            code="VERIFY_FILE_EMPTY",
            message="Uploaded file is empty",
        )

    content_type = (file.content_type or "application/octet-stream").split(";")[0].strip().lower()
    allowed = _ALLOWED_MIME.get(doc_type)
    text_code = doc_type == "education_chsi_code" and content_type == "text/plain"
    sniffed = None if text_code else sniff_media(payload)
    if text_code:
        content_type = "text/plain"
    elif allowed is None or not media_allowed(allowed, sniffed):
        raise_http_error(
            status_code=400,
            code="VERIFY_MIME_UNSUPPORTED",
            message="文件内容不是这一项要的图片、PDF 或录像，没有保存",
        )
    else:
        content_type = sniffed or content_type

    try:
        doc = await verification_service.upload_document(
            db=db,
            user_id=current_user_id,
            doc_type=doc_type,
            filename=file.filename or "document.bin",
            content_type=content_type,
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
        doc_type=cast(DocType, doc.doc_type),
        file_url=doc.file_url,
        status=cast(DocStatus, doc.status),
    )


@router.get("/status", response_model=VerificationStatusResponse)
async def get_status(
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> VerificationStatusResponse:
    try:
        documents = await verification_service.get_status(db=db, user_id=current_user_id)
    except ValueError as exc:
        raise_http_error(
            status_code=404,
            code="VERIFY_STATUS_NOT_FOUND",
            message=str(exc),
        )

    return VerificationStatusResponse(user_id=current_user_id, documents=documents)


@router.get("/catalog")
async def get_catalog(
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> dict[str, object]:
    """Authenticity sections for 我的. Photos are 比对通过 only after a real face compare."""
    try:
        documents = await verification_service.get_status(db=db, user_id=current_user_id)
    except ValueError as exc:
        raise_http_error(
            status_code=404,
            code="VERIFY_STATUS_NOT_FOUND",
            message=str(exc),
        )
    stored = [
        StoredDoc(
            doc_type=item.doc_type,
            status=item.status,
            doc_id=str(item.doc_id),
            reviewer_note=item.reviewer_note or "",
            file_name=f"已保存的文件 {item.doc_id}",
        )
        for item in documents
    ]
    return {"sections": build_sections(stored)}


@router.get("/status/{user_id}", response_model=VerificationStatusResponse)
async def get_status_by_user(
    user_id: int,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> VerificationStatusResponse:
    """Get verification status for a specific user (own profile only)."""
    if user_id != current_user_id:
        raise_http_error(
            status_code=403,
            code="VERIFY_STATUS_FORBIDDEN",
            message="Cannot view another user's verification documents",
        )
    try:
        documents = await verification_service.get_status(db=db, user_id=user_id)
    except ValueError as exc:
        raise_http_error(
            status_code=404,
            code="VERIFY_STATUS_NOT_FOUND",
            message=str(exc),
        )

    return VerificationStatusResponse(user_id=user_id, documents=documents)


@router.get("/doc/{doc_id}/url", response_model=VerificationDocUrlResponse)
async def get_document_url(
    doc_id: int,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
    x_admin_key: str = Header(default="", alias="X-Admin-Key"),
) -> VerificationDocUrlResponse:
    """Return a short-lived HTTPS URL for WeChat / iOS clients.

    Private COS objects and MinIO objects are presigned (~1h). Public CDN/COS
    URLs are returned as stored.
    """
    expires_in = 3600
    is_admin = bool(x_admin_key) and hmac.compare_digest(
        x_admin_key, settings.admin_review_key
    )
    try:
        url = await verification_service.get_presigned_url(
            db=db,
            doc_id=doc_id,
            requester_user_id=current_user_id,
            expires_seconds=expires_in,
            admin=is_admin,
        )
    except PermissionError:
        raise_http_error(
            status_code=403,
            code="VERIFY_DOC_FORBIDDEN",
            message="Cannot access another user's verification document",
        )
    except ValueError as exc:
        raise_http_error(
            status_code=404,
            code="VERIFY_DOC_NOT_FOUND",
            message=str(exc),
        )

    return VerificationDocUrlResponse(doc_id=doc_id, url=url, expires_in=expires_in)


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
        status=cast(DocStatus, doc.status),
        reviewer_note=doc.reviewer_note,
    )
