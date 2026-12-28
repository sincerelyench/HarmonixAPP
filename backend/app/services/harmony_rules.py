"""Deterministic 合拍 / 心动 display rules.

LLM must not score, rank, or move match status. These helpers only describe
tab visibility, photo paywall presentation, and the heartbeat → closed end.
"""

from __future__ import annotations

from app.schemas.match import CandidateProfile

# Product attestation shown on photos. This is not a face-detection result.
PHOTO_PRESENTATION = "unretouched_confirmed"
PHOTO_PRESENTATION_LABEL = "已确认无美颜，与真人一致"

HEARTBEAT_END_SUCCESS = "success"
HEARTBEAT_END_EXIT = "exit"
HEARTBEAT_END_REASONS = frozenset({HEARTBEAT_END_SUCCESS, HEARTBEAT_END_EXIT})

HARMONY_CHAT_STATUSES = frozenset({"pending", "mutual"})


def harmony_tab_visible(*, has_active_heartbeat: bool) -> bool:
    """Hide 合拍 while a heartbeat is active. Show it again when none is."""
    return not has_active_heartbeat


def apply_heartbeat_end(match, parties, reason: str) -> None:
    """Move heartbeat → closed. Does not touch score or call an LLM.

    ``success`` is 成功结束. ``exit`` is 一方退出. Either clears the active
    heartbeat pointer so 合拍 can show again.
    """
    if reason not in HEARTBEAT_END_REASONS:
        raise ValueError("结束原因无效，只能是成功结束或一方退出")
    if getattr(match, "status", None) != "heartbeat":
        raise ValueError("当前不是心动，不能结束")
    match.status = "closed"
    match.close_reason = reason
    match_id = match.id
    for user in parties:
        if user is not None and getattr(user, "heartbeat_match_id", None) == match_id:
            user.heartbeat_match_id = None


def present_match_photo(profile: CandidateProfile, *, unlocked: bool) -> CandidateProfile:
    """Keep the unretouched label when a photo exists. Drop the URL until paid."""
    has_photo = bool(profile.photo_url) or profile.photo_presentation == PHOTO_PRESENTATION
    updated = profile.model_copy()
    if has_photo:
        updated.photo_presentation = PHOTO_PRESENTATION
        updated.photo_presentation_label = PHOTO_PRESENTATION_LABEL
    else:
        updated.photo_presentation = None
        updated.photo_presentation_label = None
    if not unlocked:
        updated.photo_url = None
    return updated
