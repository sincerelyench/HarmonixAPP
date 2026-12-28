from types import SimpleNamespace

import pytest

from app.schemas.match import CandidateProfile
from app.services.harmony_chat_service import harmony_chat_service
from app.services.harmony_rules import (
    PHOTO_PRESENTATION,
    PHOTO_PRESENTATION_LABEL,
    apply_heartbeat_end,
    harmony_tab_visible,
    present_match_photo,
)


def test_harmony_tab_hidden_only_during_active_heartbeat() -> None:
    assert harmony_tab_visible(has_active_heartbeat=False) is True
    assert harmony_tab_visible(has_active_heartbeat=True) is False


def test_success_and_exit_close_heartbeat_without_touching_score() -> None:
    for reason in ("success", "exit"):
        match = SimpleNamespace(
            id=7, status="heartbeat", score=0.91, close_reason=None
        )
        low = SimpleNamespace(id=1, heartbeat_match_id=7)
        high = SimpleNamespace(id=2, heartbeat_match_id=7)
        apply_heartbeat_end(match, [low, high], reason)
        assert match.status == "closed"
        assert match.close_reason == reason
        assert match.score == 0.91
        assert low.heartbeat_match_id is None
        assert high.heartbeat_match_id is None


def test_end_rejects_non_heartbeat_and_unknown_reason() -> None:
    match = SimpleNamespace(id=7, status="mutual", close_reason=None)
    with pytest.raises(ValueError, match="当前不是心动"):
        apply_heartbeat_end(match, [], "success")
    match.status = "heartbeat"
    with pytest.raises(ValueError, match="结束原因无效"):
        apply_heartbeat_end(match, [], "refund")


def test_locked_photo_drops_url_but_keeps_unretouched_label() -> None:
    locked = present_match_photo(
        CandidateProfile(photo_url="https://cdn.example/a.jpg"),
        unlocked=False,
    )
    assert locked.photo_url is None
    assert locked.photo_presentation == PHOTO_PRESENTATION
    assert locked.photo_presentation_label == PHOTO_PRESENTATION_LABEL

    open_photo = present_match_photo(
        CandidateProfile(photo_url="https://cdn.example/a.jpg"),
        unlocked=True,
    )
    assert open_photo.photo_url == "https://cdn.example/a.jpg"
    assert open_photo.photo_presentation == PHOTO_PRESENTATION


def test_missing_photo_is_not_labeled_unretouched() -> None:
    profile = present_match_photo(CandidateProfile(), unlocked=False)
    assert profile.photo_url is None
    assert profile.photo_presentation is None
    assert profile.photo_presentation_label is None


class _FakeDB:
    def __init__(self, match):
        self.match = match
        self.added = []
        self.committed = 0

    async def scalar(self, *_args, **_kwargs):
        return self.match

    def add(self, row) -> None:
        row.id = 11
        self.added.append(row)

    async def commit(self) -> None:
        self.committed += 1

    async def scalars(self, *_args, **_kwargs):
        return iter(self.added)


@pytest.mark.asyncio
async def test_chat_request_does_not_change_match_status() -> None:
    match = SimpleNamespace(
        id=3,
        user_low=101,
        user_high=102,
        status="pending",
        score=0.8,
        chat_requested_by_low=False,
        chat_requested_by_high=False,
        updated_at=None,
    )
    db = _FakeDB(match)
    saved = await harmony_chat_service.request_chat(db=db, match_id=3, user_id=101)
    assert saved.status == "pending"
    assert saved.score == 0.8
    assert saved.chat_requested_by_low is True
    assert harmony_chat_service.chat_open(saved) is True


@pytest.mark.asyncio
async def test_harmony_send_stores_only_the_user_message() -> None:
    match = SimpleNamespace(
        id=3,
        user_low=101,
        user_high=102,
        status="mutual",
        chat_requested_by_low=True,
        chat_requested_by_high=False,
    )
    db = _FakeDB(match)
    row = await harmony_chat_service.send_message(
        db=db, match_id=3, user_id=102, content="  你好，想认识一下  "
    )
    assert row.sender_user_id == 102
    assert row.content == "你好，想认识一下"
    assert row.id == 11
    assert db.added[0].content == row.content


@pytest.mark.asyncio
async def test_harmony_chat_rejects_heartbeat_stage() -> None:
    match = SimpleNamespace(
        id=3,
        user_low=101,
        user_high=102,
        status="heartbeat",
        chat_requested_by_low=False,
        chat_requested_by_high=False,
    )
    db = _FakeDB(match)
    with pytest.raises(ValueError, match="心动中"):
        await harmony_chat_service.request_chat(db=db, match_id=3, user_id=101)
