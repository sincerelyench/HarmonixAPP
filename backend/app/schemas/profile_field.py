"""Pydantic contracts for V1.1 structured onboarding turns and profile fields."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.services.profile_fields import (
    ProfileFieldValidationError,
    check_inference_guard,
    get_field_meta,
    normalize_field_value,
    validate_consent_scope,
    validate_source_type,
    validate_status,
    validate_visibility,
)

SourceType = Literal["D", "C", "D+C", "F", "C_derived"]
FieldStatus = Literal[
    "unknown", "candidate", "confirmed", "disputed", "skipped", "not_applicable"
]
Visibility = Literal["private", "match_summary", "profile_card"]
NextAction = Literal[
    "ask", "follow_up_example", "confirm", "skip", "alt_topic", "safety", "complete"
]


class _StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


def _validate_field_key(value: str) -> str:
    get_field_meta(value)
    return value


class CandidateSignal(_StrictModel):
    field_key: str
    value: Any
    source_type: SourceType = "D"
    evidence_turn_ids: list[str] = Field(default_factory=list)
    evidence_text: str | None = None
    confidence: float | None = Field(default=None, ge=0.0, le=1.0)
    inferred_from: list[str] = Field(default_factory=list)
    reason: str | None = None

    @field_validator("field_key")
    @classmethod
    def _field_key(cls, value: str) -> str:
        return _validate_field_key(value)

    @model_validator(mode="after")
    def _validate_signal(self) -> "CandidateSignal":
        self.source_type = validate_source_type(self.source_type)  # type: ignore[assignment]
        self.value = normalize_field_value(self.field_key, self.value)
        check_inference_guard(
            self.field_key,
            inferred_from=self.inferred_from,
            evidence_text=self.evidence_text,
        )
        if self.source_type != "C" and not self.evidence_turn_ids and not self.evidence_text:
            raise ValueError("来源 D/D+C/F/C_derived 必须提供 evidence_turn_ids 或 evidence_text")
        return self


class CoverageUpdate(_StrictModel):
    field_key: str
    value: Any = None
    status: FieldStatus
    source_type: SourceType = "D"
    evidence_turn_ids: list[str] = Field(default_factory=list)
    consent_scope: list[str] | None = None
    visibility: Visibility | None = None
    inferred_from: list[str] = Field(default_factory=list)
    evidence_text: str | None = None
    note: str | None = None

    @field_validator("field_key")
    @classmethod
    def _field_key(cls, value: str) -> str:
        return _validate_field_key(value)

    @field_validator("consent_scope")
    @classmethod
    def _consent_scope(cls, value: list[str] | None) -> list[str] | None:
        if value is None:
            return None
        return validate_consent_scope(value)

    @model_validator(mode="after")
    def _validate_update(self) -> "CoverageUpdate":
        self.status = validate_status(self.status)  # type: ignore[assignment]
        self.source_type = validate_source_type(self.source_type)  # type: ignore[assignment]
        if self.visibility is not None:
            self.visibility = validate_visibility(self.visibility)  # type: ignore[assignment]
        if self.status in {"candidate", "confirmed"}:
            if self.value is None:
                raise ValueError(f"状态 {self.status} 必须提供 value")
            self.value = normalize_field_value(self.field_key, self.value)
        elif self.status in {"skipped", "not_applicable", "unknown"}:
            self.value = None
        check_inference_guard(
            self.field_key,
            inferred_from=self.inferred_from,
            evidence_text=self.evidence_text,
        )
        if self.source_type != "C" and not self.evidence_turn_ids and not self.evidence_text:
            raise ValueError("来源 D/D+C/F/C_derived 必须提供 evidence_turn_ids 或 evidence_text")
        return self


class ConfirmationItem(_StrictModel):
    field_key: str
    prompt: str = Field(min_length=1, max_length=1000)
    proposed_value: Any = None
    reason: str | None = None

    @field_validator("field_key")
    @classmethod
    def _field_key(cls, value: str) -> str:
        return _validate_field_key(value)


class ProfileTurnOutput(_StrictModel):
    assistant_message: str = Field(min_length=1, max_length=4000)
    next_action: NextAction
    candidate_signals: list[CandidateSignal]
    coverage_updates: list[CoverageUpdate]
    confirmation_items: list[ConfirmationItem]
    safety_flag: bool


def validate_turn_output(
    raw: dict[str, Any] | ProfileTurnOutput,
    *,
    current_turn_id: str | None = None,
) -> ProfileTurnOutput:
    """Validate raw LLM JSON against the V1.1 contract.

    Service injects the current turn id as evidence when the model omits it,
    so every persisted signal remains traceable to a real conversation turn.
    """
    if isinstance(raw, ProfileTurnOutput):
        return raw
    if not isinstance(raw, dict):
        raise ProfileFieldValidationError("结构化输出必须是 JSON 对象")

    payload = dict(raw)
    signals_raw = payload.get("candidate_signals")
    if isinstance(signals_raw, list):
        injected_signals: list[Any] = []
        for item in signals_raw:
            if isinstance(item, dict):
                item = dict(item)
                if (
                    current_turn_id
                    and item.get("source_type", "D") in {"D", "D+C", "C_derived"}
                ):
                    # Never trust model-invented turn ids: bind evidence to the
                    # real current turn supplied by the server.
                    item["evidence_turn_ids"] = [current_turn_id]
            injected_signals.append(item)
        payload["candidate_signals"] = injected_signals

    updates_raw = payload.get("coverage_updates")
    if isinstance(updates_raw, list):
        injected_updates: list[Any] = []
        for item in updates_raw:
            if isinstance(item, dict):
                item = dict(item)
                if (
                    current_turn_id
                    and item.get("source_type", "D") in {"D", "D+C", "C_derived"}
                ):
                    item["evidence_turn_ids"] = [current_turn_id]
            injected_updates.append(item)
        payload["coverage_updates"] = injected_updates

    try:
        return ProfileTurnOutput.model_validate(payload)
    except Exception as exc:
        raise ProfileFieldValidationError(f"结构化输出校验失败: {exc}") from exc


# ── API request / response models ────────────────────────────────────────────


class FieldStateOut(_StrictModel):
    field_key: str
    question_no: str
    label: str
    profile_layer: str
    required: bool
    sensitive: bool
    skippable: bool
    value: Any = None
    status: str
    source_type: str | None = None
    evidence_turn_ids: list[str] = Field(default_factory=list)
    updated_at: datetime | None = None
    consent_scope: list[str] = Field(default_factory=list)
    visibility: str


class CoverageMatrixResponse(_StrictModel):
    user_id: int
    version: str
    total_fields: int
    required_fields: int
    optional_fields: int
    counts: dict[str, int]
    layer_counts: dict[str, dict[str, int]]
    missing_required: list[str]
    fields: list[FieldStateOut]
    entry_topics: list[dict[str, Any]] = Field(default_factory=list)
    next_question: dict[str, Any] | None = None


class FieldUpdateRequest(_StrictModel):
    action: Literal[
        "set",
        "confirm",
        "correct",
        "skip",
        "not_applicable",
        "dispute",
        "delete",
    ]
    value: Any = None
    source_type: SourceType | None = None
    evidence_turn_ids: list[str] = Field(default_factory=list)
    consent_scope: list[str] | None = None
    visibility: Visibility | None = None
    note: str | None = None


class ConsentUpdateRequest(_StrictModel):
    allowed_scopes: list[str] | None = None
    add_scopes: list[str] = Field(default_factory=list)
    remove_scopes: list[str] = Field(default_factory=list)
    ai_processing_allowed: bool | None = None


class ConsentResponse(_StrictModel):
    user_id: int
    allowed_scopes: list[str]
    revoked_scopes: list[str]
    ai_processing_allowed: bool
    updated_at: datetime | None = None


class TurnAuthorization(_StrictModel):
    allowed_scopes: list[str] = Field(
        default_factory=lambda: ["onboarding", "matching", "ai_coaching"]
    )
    allow_sensitive: bool = True


class ProfileTurnRequest(_StrictModel):
    message: str = Field(min_length=1, max_length=4000)
    session_id: str | None = None
    entry_key: str | None = None
    current_field_key: str | None = None
    recent_messages: list[dict[str, Any]] = Field(default_factory=list)
    turn_id: str | None = None
    authorization: TurnAuthorization | None = None

    @field_validator("current_field_key")
    @classmethod
    def _current_field(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _validate_field_key(value)


class ProfileTurnResponse(_StrictModel):
    user_id: int
    session_id: str | None
    turn_id: str | None
    assistant_message: str
    next_action: str
    candidate_signals: list[dict[str, Any]]
    coverage_updates: list[dict[str, Any]]
    confirmation_items: list[dict[str, Any]]
    safety_flag: bool
    next_question: dict[str, Any]
    coverage_counts: dict[str, int]
    applied: bool
    validation_error: str | None = None
    discarded_reason: str | None = None


class EntryTopicsResponse(_StrictModel):
    entry_topics: list[dict[str, Any]]


class MatchableFieldsResponse(_StrictModel):
    user_id: int
    usable_fields: list[dict[str, Any]]
    unknown_fields: list[str]
    rules: dict[str, Any]
