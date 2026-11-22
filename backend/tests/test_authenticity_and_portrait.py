"""Portrait text and authenticity status stay honest."""

from __future__ import annotations

import pytest

from app.services.authenticity_catalog import StoredDoc, section_status
from app.services.face_compare import compare_person
from app.services.media_bytes import sniff_media
from app.services.personality_portrait import compose_personality_portrait
from app.services.verification_service import VerificationService, verification_service


def test_portrait_quotes_the_user_and_does_not_score() -> None:
    text = compose_personality_portrait(user_lines=["我希望找一个能一起做饭的人"])
    assert text is not None
    assert "一起做饭" in text
    assert "不打匹配分" in text
    assert compose_personality_portrait(user_lines=["太短"]) is None


def test_portrait_includes_companion_days_and_archive_understanding() -> None:
    text = compose_personality_portrait(
        user_lines=["建档时我说想要稳定的回应"],
        companion_lines=["这周陪聊里我提到周末会自己做饭给朋友"],
        understood_notes=["档案里理解到你在亲密关系里希望被稳定回应，而不是只靠猜"],
    )
    assert text is not None
    assert "日常陪伴里，你已经说过这些话" in text
    assert "周末会自己做饭给朋友" in text
    assert "档案里已经理解到这些" in text
    assert "希望被稳定回应" in text
    assert "不打匹配分" in text
    assert compose_personality_portrait(understood_notes=["secure", "耐心"]) is None


def test_photo_section_needs_count_and_video_and_never_says_passed() -> None:
    only_photo = [StoredDoc("photo", "approved")]
    assert section_status(only_photo, "photos") == "未提交"
    ready = [StoredDoc("photo", "approved"), StoredDoc("photo_liveness", "pending")]
    assert section_status(ready, "photos") == "已提交待审"
    matched = [
        StoredDoc("photo", "approved", reviewer_note="人脸比对确认是同一人"),
        StoredDoc("photo_liveness", "approved", reviewer_note="人脸比对确认是同一人"),
    ]
    assert section_status(matched, "photos") == "比对通过"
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


def test_face_compare_without_a_service_is_not_a_pass(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr("app.services.face_compare.settings.face_compare_url", "")
    result = compare_person([b"photo"], b"video")
    assert result["matched"] is False
    assert result["available"] is False
    jpeg = b"\xff\xd8\xff" + b"\x00" * 16
    assert sniff_media(jpeg) == "image/jpeg"
    assert sniff_media(b"not-a-file!!!!") is None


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
