"""Portrait text and authenticity status stay honest."""

from __future__ import annotations

import pytest

from app.services.authenticity_catalog import StoredDoc, section_status
from app.services.personality_portrait import compose_personality_portrait
from app.services.verification_service import VerificationService, verification_service


def test_portrait_quotes_the_user_and_does_not_score() -> None:
    text = compose_personality_portrait(user_lines=["我希望找一个能一起做饭的人"])
    assert text is not None
    assert "一起做饭" in text
    assert "不打匹配分" in text
    assert compose_personality_portrait(user_lines=["太短"]) is None


def test_photo_section_needs_count_and_video_and_never_says_passed() -> None:
    only_photo = [StoredDoc("photo", "approved")]
    assert section_status(only_photo, "photos") == "未提交"
    ready = [StoredDoc("photo", "approved"), StoredDoc("photo_liveness", "pending")]
    assert section_status(ready, "photos") == "已提交待审"
    too_many = [StoredDoc("photo", "pending") for _ in range(16)]
    too_many.append(StoredDoc("photo_liveness", "pending"))
    assert section_status(too_many, "photos") == "未提交"
    assert section_status([StoredDoc("education_chsi", "pending")], "education") == "未提交"
    assert (
        section_status(
            [StoredDoc("education_chsi", "pending"), StoredDoc("education_chsi_code", "pending")],
            "education",
        )
        == "已提交待审"
    )


def test_auto_approve_stays_off_unless_the_flag_is_set(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(
        "app.services.verification_service.settings.verification_auto_approve",
        False,
    )
    assert VerificationService._auto_approve_enabled() is False
    monkeypatch.setattr(
        "app.services.verification_service.settings.verification_auto_approve",
        True,
    )
    assert VerificationService._auto_approve_enabled() is True


class _FakeUser:
    def __init__(self) -> None:
        self.id = 101
        self.verification_status = "unverified"
        self.updated_at = None


class _FakeDB:
    def __init__(self, scalar_returns: list[object]) -> None:
        self._returns = list(scalar_returns)

    async def scalar(self, *_args, **_kwargs):
        if self._returns:
            return self._returns.pop(0)
        return None


@pytest.mark.asyncio
async def test_sixteenth_photo_is_rejected(monkeypatch: pytest.MonkeyPatch) -> None:
    async def _fake_upload(_self, object_name, payload, content_type, **_kwargs):
        return "http://minio/x"

    monkeypatch.setattr(VerificationService, "_upload_object", _fake_upload)
    db = _FakeDB([_FakeUser(), 15])
    with pytest.raises(ValueError, match="照片最多 15 张"):
        await verification_service.upload_document(
            db=db,
            user_id=101,
            doc_type="photo",
            filename="a.jpg",
            content_type="image/jpeg",
            payload=b"x",
        )
