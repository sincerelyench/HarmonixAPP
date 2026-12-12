from datetime import datetime

from pydantic import BaseModel, Field, model_validator
from typing import Literal


class CandidateProfile(BaseModel):
    """B1: shared profile fields rendered on match / received-interest cards.

    All fields are deterministic. `matched_preferences` and `risk_flags` are
    computed by rule (no LLM) so the deterministic ranking/decision boundary
    is preserved. Missing source data stays null/empty rather than fabricated.
    """

    nickname: str | None = None
    age: int | None = None
    occupation: str | None = None
    location: str | None = None
    photo_url: str | None = None
    # Product attestation when a photo exists. Not a face-detection result.
    photo_presentation: str | None = None
    photo_presentation_label: str | None = None
    # Deterministic, city-based only: "同城" / "异地" / null when unknown.
    distance_label: str | None = None
    verification_status: str = "unverified"
    matched_preferences: list[str] = Field(default_factory=list)
    risk_flags: list[str] = Field(default_factory=list)


class MatchItem(BaseModel):
    id: int
    candidate_user_id: int
    score: float | None = None
    status: str
    score_breakdown: dict[str, float] | None = None
    ai_reason_text: str | None = None
    # P1-5: Priority ordering and wait deadline
    interest_priority: int | None = None
    wait_deadline: datetime | None = None
    # EI: whether the CURRENT user has already expressed interest in / declined this
    # candidate, so the client can move it out of the fresh-candidate list.
    confirmed_by_me: bool = False
    declined_by_me: bool = False
    # B1: extended candidate profile for richer match cards.
    profile: CandidateProfile = Field(default_factory=CandidateProfile)
    # Monetization: photo visible when A/C membership active or B per-candidate unlock.
    photo_unlocked: bool = False
    # 合拍 chat request by the current user. Does not change ``status``.
    chat_requested_by_me: bool = False


class MatchListResponse(BaseModel):
    user_id: int
    matches: list[MatchItem]


class MatchConfirmResponse(BaseModel):
    match_id: int
    status: str


class HarmonyChatStateResponse(BaseModel):
    match_id: int
    status: str
    chat_requested_by_me: bool
    chat_open: bool
    notice: str


class HarmonyChatMessageItem(BaseModel):
    id: int
    match_id: int
    sender_user_id: int
    content: str
    created_at: datetime


class HarmonyChatMessageListResponse(BaseModel):
    match_id: int
    messages: list[HarmonyChatMessageItem]
    chat_open: bool
    notice: str


class HarmonyChatSendRequest(BaseModel):
    content: str = Field(min_length=1, max_length=2000)


class MatchDeclineResponse(BaseModel):
    match_id: int
    status: str


class MatchPriorityRequest(BaseModel):
    priority: int


class MatchPriorityResponse(BaseModel):
    match_id: int
    interest_priority: int


# P1-6: Response for received-interests endpoint
class ReceivedInterestItem(BaseModel):
    match_id: int
    requester_user_id: int  # the user who expressed interest (not the current user)
    score: float | None = None
    ai_reason_text: str | None = None
    status: str
    wait_deadline: datetime | None = None
    # B1: extended requester profile. Kept as an independent contract from the
    # main match list — same shape, but populated for the *requester*, not a candidate.
    profile: CandidateProfile = Field(default_factory=CandidateProfile)


class ReceivedInterestsResponse(BaseModel):
    user_id: int
    received: list[ReceivedInterestItem]


# EI: matches where the CURRENT user has expressed interest, plus how the other
# side has responded so far (waiting / mutual / declined) and whether they have
# yet seen the interest.
class ExpressedInterestItem(BaseModel):
    match_id: int
    target_user_id: int  # the user the current user expressed interest in
    score: float | None = None
    ai_reason_text: str | None = None
    status: str
    wait_deadline: datetime | None = None
    # Other side's response: mutual (both confirmed), declined, or still waiting.
    other_confirmed: bool = False
    other_declined: bool = False
    # Whether the other side has viewed this expressed interest (read receipt).
    seen_by_other: bool = False
    # Reason the other side gave when they declined, shown to this user.
    # Empty when they declined without a reason. Does not change match status.
    rejection_reason: str | None = None
    profile: CandidateProfile = Field(default_factory=CandidateProfile)


class ExpressedInterestsResponse(BaseModel):
    user_id: int
    expressed: list[ExpressedInterestItem]


# M5: Match feedback
class MatchFeedbackRequest(BaseModel):
    feedback_text: str | None = None
    feedback_tags: list[str] | None = None


class MatchFeedbackResponse(BaseModel):
    match_id: int
    feedback_saved: bool


class MatchRequestVerificationResponse(BaseModel):
    match_id: int
    requested_by: int
    target_user_id: int
    message: str = "已向对方发送认证提醒"


class FeedbackTagsResponse(BaseModel):
    tags: list[str]


class MatchPreferencesPatch(BaseModel):
    min_age: int | None = Field(default=None, ge=18, le=100)
    max_age: int | None = Field(default=None, ge=18, le=100)
    preferred_gender: Literal["male", "female", "any"] | None = Field(default=None)
    preferred_locations: list[str] | None = Field(default=None, max_length=20)
    dealbreakers: list[str] | None = Field(default=None, max_length=20)
    priority_tags: list[str] | None = Field(default=None, max_length=20)

    @model_validator(mode="after")
    def _validate_age_range(self) -> "MatchPreferencesPatch":
        if self.min_age is not None and self.max_age is not None and self.min_age > self.max_age:
            raise ValueError("min_age must be less than or equal to max_age")
        return self


class MatchPreferencesResponse(BaseModel):
    user_id: int
    min_age: int | None = None
    max_age: int | None = None
    preferred_gender: str | None = None
    preferred_locations: list[str]
    dealbreakers: list[str]
    priority_tags: list[str]
    updated_at: datetime | None = None


class MatchEmptyGapReason(BaseModel):
    dimension: str
    summary: str
    from_data: bool = False


class MatchEmptyInsightResponse(BaseModel):
    """合拍空状态洞察：符合你要求的人数 + 你不符合对方的维度汇总。

    不返回具体名单。LLM 不参与计数/排序/状态。
    """

    user_id: int
    fits_you_count: int
    fits_you_count_label: str
    gap_reasons: list[MatchEmptyGapReason] = Field(default_factory=list)
    understanding_shallow: bool = True
    source: Literal["preferences+candidates", "placeholder"] = "placeholder"
    source_note: str = ""
    pool_size: int = 0
    notice: str = (
        "合拍空状态洞察：确定性偏好过滤 + 对方偏好反推；名单不返回；LLM 不打分。"
    )
