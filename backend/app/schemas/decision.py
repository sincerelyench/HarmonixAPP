from pydantic import BaseModel


class DecisionExplanation(BaseModel):
    why_compatible: str
    growth_areas: list[str]
    risk_flags: list[str]


class DecisionAnalysisResponse(BaseModel):
    match_id: int
    status: str
    eligible_for_heartbeat: bool
    rule_checks: dict[str, bool]
    # B3: Expose the numeric score_breakdown so the frontend can render real trait bars
    # instead of hard-coded mock values.
    score: float | None = None
    score_breakdown: dict[str, float] | None = None
    explanation: DecisionExplanation


class HeartbeatConfirmRequest(BaseModel):
    user_id: int


class HeartbeatConfirmResponse(BaseModel):
    match_id: int
    status: str
    confirmed_user_ids: list[int]
