from typing import Literal

from pydantic import BaseModel, Field


DocType = Literal[
    "photo",
    "photo_liveness",
    "work_wecom",
    "work_badge",
    "work_social_security",
    "property_certificate",
    "appearance",
    "vehicle_license",
    "education_chsi",
    "education_chsi_code",
    "id_card",
    "id_face",
    "marriage",
    "income_tax_record",
    "income_tax_detail",
    # Older clients may still upload these. New 我的 does not offer them.
    "degree",
    "salary",
    "video",
]
DocStatus = Literal["pending", "approved", "rejected"]


class VerificationUploadResponse(BaseModel):
    doc_id: int
    user_id: int
    doc_type: DocType
    file_url: str
    status: DocStatus


class VerificationStatusItem(BaseModel):
    doc_id: int
    doc_type: str
    status: str
    reviewer_note: str | None
    updated_at: str | None


class VerificationStatusResponse(BaseModel):
    user_id: int
    documents: list[VerificationStatusItem]


class VerificationReviewRequest(BaseModel):
    status: Literal["approved", "rejected"]
    reviewer_note: str | None = Field(default=None, max_length=500)


class VerificationReviewResponse(BaseModel):
    doc_id: int
    status: DocStatus
    reviewer_note: str | None
