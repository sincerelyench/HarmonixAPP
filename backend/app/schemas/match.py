from datetime import datetime

from pydantic import BaseModel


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


class MatchListResponse(BaseModel):
    user_id: int
    matches: list[MatchItem]


class MatchConfirmResponse(BaseModel):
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


class ReceivedInterestsResponse(BaseModel):
    user_id: int
    received: list[ReceivedInterestItem]


# M5: Match feedback
class MatchFeedbackRequest(BaseModel):
    feedback_text: str | None = None
    feedback_tags: list[str] | None = None


class MatchFeedbackResponse(BaseModel):
    match_id: int
    feedback_saved: bool
