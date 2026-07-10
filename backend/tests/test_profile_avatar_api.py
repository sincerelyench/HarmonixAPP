from __future__ import annotations

from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

from app.api.deps import get_current_user
from app.db.database import get_db_session
from app.main import app


async def _noop() -> None:
    return None


class _DummyDB:
    pass


def _install_overrides() -> None:
    async def _current_user_override() -> int:
        return 101

    async def _db_override():
        yield _DummyDB()

    app.dependency_overrides[get_current_user] = _current_user_override
    app.dependency_overrides[get_db_session] = _db_override


def _clear_overrides() -> None:
    app.dependency_overrides.clear()


def _patch_lifespan(monkeypatch) -> None:
    monkeypatch.setattr("app.main.init_db", _noop)
    monkeypatch.setattr("app.main.init_redis", _noop)
    monkeypatch.setattr("app.main.close_db", _noop)
    monkeypatch.setattr("app.main.close_redis", _noop)


def _user(**overrides) -> SimpleNamespace:
    base = dict(
        id=101,
        nickname="阿星",
        gender="male",
        age=32,
        location="上海",
        occupation="产品经理",
        avatar_url="http://minio/harmonix/101/avatar/abc.jpg",
        verification_status="verified",
        onboarding_stage="active",
    )
    base.update(overrides)
    return SimpleNamespace(**base)


def test_get_me_returns_new_profile_fields(monkeypatch) -> None:
    _patch_lifespan(monkeypatch)

    async def _get_user_profile(**kwargs):
        assert kwargs["user_id"] == 101
        return _user(), []

    monkeypatch.setattr(
        "app.api.user.user_modeling_service.get_user_profile", _get_user_profile
    )

    _install_overrides()
    try:
        with TestClient(app) as client:
            resp = client.get("/ha/api/v1/user/me")
        assert resp.status_code == 200
        data = resp.json()
        assert data["occupation"] == "产品经理"
        assert data["avatar_url"] == "http://minio/harmonix/101/avatar/abc.jpg"
        assert data["verification_status"] == "verified"
    finally:
        _clear_overrides()


def test_patch_me_accepts_occupation(monkeypatch) -> None:
    _patch_lifespan(monkeypatch)

    captured: dict | None = None

    async def _patch_user_profile(**kwargs):
        nonlocal captured
        captured = kwargs["payload"]
        return _user(occupation="设计师", location="杭州")

    async def _get_user_profile(**kwargs):
        return _user(occupation="设计师", location="杭州"), []

    monkeypatch.setattr(
        "app.api.user.user_modeling_service.patch_user_profile", _patch_user_profile
    )
    monkeypatch.setattr(
        "app.api.user.user_modeling_service.get_user_profile", _get_user_profile
    )

    _install_overrides()
    try:
        with TestClient(app) as client:
            resp = client.patch(
                "/ha/api/v1/user/me",
                json={"occupation": "设计师", "location": "杭州"},
            )
        assert resp.status_code == 200
        assert resp.json()["occupation"] == "设计师"
        assert captured == {"occupation": "设计师", "location": "杭州"}
    finally:
        _clear_overrides()


def test_upload_avatar_happy_path(monkeypatch) -> None:
    _patch_lifespan(monkeypatch)

    async def _upload_avatar(**kwargs):
        assert kwargs["user_id"] == 101
        assert kwargs["content_type"] == "image/png"
        return "http://minio/harmonix/101/avatar/new.png"

    monkeypatch.setattr(
        "app.api.user.verification_service.upload_avatar", _upload_avatar
    )

    _install_overrides()
    try:
        with TestClient(app) as client:
            resp = client.post(
                "/ha/api/v1/user/avatar",
                files={"file": ("a.png", b"\x89PNG fake bytes", "image/png")},
            )
        assert resp.status_code == 200
        assert resp.json()["avatar_url"] == "http://minio/harmonix/101/avatar/new.png"
    finally:
        _clear_overrides()


def test_upload_avatar_rejects_unsupported_type(monkeypatch) -> None:
    _patch_lifespan(monkeypatch)

    _install_overrides()
    try:
        with TestClient(app) as client:
            resp = client.post(
                "/ha/api/v1/user/avatar",
                files={"file": ("a.txt", b"hello", "text/plain")},
            )
        assert resp.status_code == 415
        assert resp.json()["detail"]["code"] == "AVATAR_UNSUPPORTED_TYPE"
    finally:
        _clear_overrides()


def test_upload_avatar_rejects_too_large(monkeypatch) -> None:
    _patch_lifespan(monkeypatch)

    oversized = b"x" * (5 * 1024 * 1024 + 1)

    _install_overrides()
    try:
        with TestClient(app) as client:
            resp = client.post(
                "/ha/api/v1/user/avatar",
                files={"file": ("big.jpg", oversized, "image/jpeg")},
            )
        assert resp.status_code == 413
        assert resp.json()["detail"]["code"] == "AVATAR_FILE_TOO_LARGE"
    finally:
        _clear_overrides()


def test_feedback_tags_returns_canonical_list(monkeypatch) -> None:
    _patch_lifespan(monkeypatch)

    _install_overrides()
    try:
        with TestClient(app) as client:
            resp = client.get("/ha/api/v1/match/feedback-tags")
        assert resp.status_code == 200
        tags = resp.json()["tags"]
        assert isinstance(tags, list)
        assert "性格不符" in tags
        assert "暂时不想恋爱" in tags
        assert len(tags) == 8
    finally:
        _clear_overrides()


@pytest.mark.asyncio
async def test_upload_avatar_service_persists_url(monkeypatch) -> None:
    from app.services.verification_service import verification_service

    stored_user = _user(avatar_url=None)

    class _FakeDB:
        def __init__(self) -> None:
            self.committed = False
            self.refreshed = False

        async def scalar(self, _query):
            return stored_user

        async def commit(self):
            self.committed = True

        async def refresh(self, _obj):
            self.refreshed = True

    async def _fake_upload_to_minio(self, *, object_name, payload, content_type):
        assert object_name.startswith("101/avatar/")
        return "http://minio/harmonix/" + object_name

    monkeypatch.setattr(
        "app.services.verification_service.VerificationService._upload_to_minio",
        _fake_upload_to_minio,
    )

    db = _FakeDB()
    url = await verification_service.upload_avatar(
        db=db,
        user_id=101,
        filename="me.jpg",
        content_type="image/jpeg",
        payload=b"bytes",
    )
    assert url.startswith("http://minio/harmonix/101/avatar/")
    assert stored_user.avatar_url == url
    assert db.committed is True
