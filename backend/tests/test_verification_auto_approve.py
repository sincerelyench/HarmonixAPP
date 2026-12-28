from __future__ import annotations

from datetime import UTC, datetime

import pytest

from app.models.verification import UserDocument
from app.services.verification_service import VerificationService, verification_service


class _FakeUser:
    def __init__(self) -> None:
        self.id = 101
        self.verification_status = "unverified"
        self.updated_at = None


class _FakeDB:
    """Returns queued objects from scalar() in order; records added rows."""

    def __init__(self, scalar_returns: list[object]) -> None:
        self._returns = list(scalar_returns)
        self.added: list[object] = []

    async def scalar(self, *_args, **_kwargs):
        if self._returns:
            return self._returns.pop(0)
        return None

    async def scalars(self, *_args, **_kwargs):
        return []

    def add(self, obj: object) -> None:
        self.added.append(obj)

    async def commit(self) -> None:
        return None

    async def refresh(self, _obj: object) -> None:
        return None


@pytest.mark.smoke
@pytest.mark.asyncio
async def test_upload_document_auto_approves_when_enabled(monkeypatch) -> None:
    user = _FakeUser()
    db = _FakeDB([user])

    async def _fake_upload(_self, object_name, payload, content_type, **_kwargs):
        return "http://minio/x"

    monkeypatch.setattr(VerificationService, "_upload_object", _fake_upload)
    monkeypatch.setattr(VerificationService, "_auto_approve_enabled", staticmethod(lambda: True))

    doc = await verification_service.upload_document(
        db=db,
        user_id=101,
        doc_type="appearance",
        filename="a.jpg",
        content_type="image/jpeg",
        payload=b"x",
    )

    assert doc.status == "approved"
    assert doc.reviewer_note == "演示环境自动通过"
    assert user.verification_status == "verified"


@pytest.mark.asyncio
async def test_upload_document_stays_pending_when_disabled(monkeypatch) -> None:
    user = _FakeUser()
    db = _FakeDB([user])

    async def _fake_upload(_self, object_name, payload, content_type, **_kwargs):
        return "http://minio/x"

    monkeypatch.setattr(VerificationService, "_upload_object", _fake_upload)
    monkeypatch.setattr(VerificationService, "_auto_approve_enabled", staticmethod(lambda: False))

    doc = await verification_service.upload_document(
        db=db,
        user_id=101,
        doc_type="photo",
        filename="a.jpg",
        content_type="image/jpeg",
        payload=b"x",
    )

    assert doc.status == "pending"
    assert user.verification_status == "unverified"


def _make_doc() -> UserDocument:
    now = datetime.now(UTC)
    doc = UserDocument(
        user_id=101,
        doc_type="photo",
        file_url="http://minio/x",
        status="pending",
        reviewer_note=None,
        created_at=now,
        updated_at=now,
    )
    doc.id = 5
    return doc


@pytest.mark.asyncio
async def test_review_document_marks_user_verified_on_approve() -> None:
    doc = _make_doc()
    user = _FakeUser()
    # scalar order: doc lookup, user lookup, approved-exists probe (truthy).
    db = _FakeDB([doc, user, 5])

    result = await verification_service.review_document(
        db=db, doc_id=5, status="approved", reviewer_note="ok"
    )

    assert result.status == "approved"
    assert user.verification_status == "verified"


@pytest.mark.asyncio
async def test_review_document_reverts_user_unverified_on_reject() -> None:
    doc = _make_doc()
    user = _FakeUser()
    user.verification_status = "verified"
    # No approved docs remain -> probe returns None.
    db = _FakeDB([doc, user, None])

    result = await verification_service.review_document(
        db=db, doc_id=5, status="rejected", reviewer_note="模糊"
    )

    assert result.status == "rejected"
    assert user.verification_status == "unverified"
