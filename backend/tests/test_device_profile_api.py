from __future__ import annotations

from datetime import UTC, datetime

from fastapi.testclient import TestClient

from app.api.deps import get_current_user
from app.db.database import get_db_session
from app.main import app
from app.schemas.device_profile import (
    DeviceProfileGetResponse,
    DeviceProfileResponse,
)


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


def _patch_lifecycle(monkeypatch) -> None:
    monkeypatch.setattr("app.main.init_db", _noop)
    monkeypatch.setattr("app.main.init_redis", _noop)
    monkeypatch.setattr("app.main.close_db", _noop)
    monkeypatch.setattr("app.main.close_redis", _noop)


def _sample_response() -> DeviceProfileResponse:
    return DeviceProfileResponse(
        user_id=101,
        consents={"app_usage": True},
        facts={
            "name": "张三",
            "home_address": "北京市朝阳区",
            "app_usage": [{"app_name": "微信", "minutes": 120}],
        },
        profile_text="张三的手机数据个人画像",
        generated_at=datetime.now(UTC),
        updated_at=datetime.now(UTC),
    )


def test_get_device_profile_returns_null_when_missing(monkeypatch) -> None:
    _patch_lifecycle(monkeypatch)

    async def _get_profile(**_kwargs):
        return DeviceProfileGetResponse(profile=None)

    monkeypatch.setattr(
        "app.api.device_profile.device_profile_service.get_profile", _get_profile
    )

    _install_overrides()
    try:
        with TestClient(app) as client:
            resp = client.get("/ha/api/v1/user/device-profile")
        assert resp.status_code == 200
        assert resp.json() == {"profile": None}
    finally:
        _clear_overrides()


def test_put_device_profile_returns_generated_portrait(monkeypatch) -> None:
    _patch_lifecycle(monkeypatch)

    captured: dict[str, object] = {}

    async def _put_profile(*, db, user_id, payload):
        captured["user_id"] = user_id
        captured["payload"] = payload
        return _sample_response()

    monkeypatch.setattr(
        "app.api.device_profile.device_profile_service.put_profile", _put_profile
    )

    _install_overrides()
    try:
        with TestClient(app) as client:
            resp = client.put(
                "/ha/api/v1/user/device-profile",
                json={
                    "consents": {"app_usage": True},
                    "name": "张三",
                    "home_address": "北京市朝阳区",
                    "app_usage": [{"app_name": "微信", "minutes": 120}],
                },
            )
        assert resp.status_code == 200
        body = resp.json()
        assert body["user_id"] == 101
        assert body["profile_text"] == "张三的手机数据个人画像"
        assert captured["user_id"] == 101
        assert captured["payload"].app_usage[0].app_name == "微信"
    finally:
        _clear_overrides()


def test_delete_device_profile_returns_204(monkeypatch) -> None:
    _patch_lifecycle(monkeypatch)

    deleted: dict[str, int] = {}

    async def _delete_profile(*, db, user_id):
        deleted["user_id"] = user_id

    monkeypatch.setattr(
        "app.api.device_profile.device_profile_service.delete_profile", _delete_profile
    )

    _install_overrides()
    try:
        with TestClient(app) as client:
            resp = client.delete("/ha/api/v1/user/device-profile")
        assert resp.status_code == 204
        assert deleted["user_id"] == 101
    finally:
        _clear_overrides()
