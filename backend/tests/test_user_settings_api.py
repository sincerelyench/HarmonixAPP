from __future__ import annotations

from datetime import UTC, datetime

from fastapi.testclient import TestClient

from app.api.deps import get_current_user
from app.db.database import get_db_session
from app.main import app
from app.schemas.user import UserSettingsResponse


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


def _default_settings() -> UserSettingsResponse:
    return UserSettingsResponse(
        user_id=101,
        notify_new_match=True,
        notify_message=True,
        notify_system=True,
        privacy_discoverable=True,
        privacy_show_avatar_to_unmatched=True,
        privacy_show_online_status=True,
        updated_at=datetime.now(UTC),
    )


def test_get_user_settings_returns_defaults(monkeypatch) -> None:
    _patch_lifecycle(monkeypatch)

    async def _get_settings(**_kwargs):
        return _default_settings()

    monkeypatch.setattr(
        "app.api.user.user_settings_service.get_settings", _get_settings
    )

    _install_overrides()
    try:
        with TestClient(app) as client:
            resp = client.get("/ha/api/v1/user/settings")
        assert resp.status_code == 200
        body = resp.json()
        assert body["user_id"] == 101
        assert body["notify_new_match"] is True
        assert body["privacy_discoverable"] is True
    finally:
        _clear_overrides()


def test_patch_user_settings_persists_subset(monkeypatch) -> None:
    _patch_lifecycle(monkeypatch)

    captured: dict[str, object] = {}

    async def _patch_settings(*, db, user_id, payload):
        captured["payload"] = payload
        merged = _default_settings()
        merged.notify_message = False
        merged.privacy_show_online_status = False
        return merged

    monkeypatch.setattr(
        "app.api.user.user_settings_service.patch_settings", _patch_settings
    )

    _install_overrides()
    try:
        with TestClient(app) as client:
            resp = client.patch(
                "/ha/api/v1/user/settings",
                json={"notify_message": False, "privacy_show_online_status": False},
            )
        assert resp.status_code == 200
        body = resp.json()
        assert body["notify_message"] is False
        assert body["privacy_show_online_status"] is False
        # Only the provided keys should be forwarded (exclude_unset).
        assert captured["payload"] == {
            "notify_message": False,
            "privacy_show_online_status": False,
        }
    finally:
        _clear_overrides()


def test_delete_current_user_returns_204(monkeypatch) -> None:
    _patch_lifecycle(monkeypatch)

    deleted: dict[str, int] = {}

    async def _delete_user(*, db, user_id):
        deleted["user_id"] = user_id

    monkeypatch.setattr(
        "app.api.user.user_modeling_service.delete_user", _delete_user
    )

    _install_overrides()
    try:
        with TestClient(app) as client:
            resp = client.delete("/ha/api/v1/user/me")
        assert resp.status_code == 204
        assert deleted["user_id"] == 101
    finally:
        _clear_overrides()


def test_delete_current_user_missing_returns_404(monkeypatch) -> None:
    _patch_lifecycle(monkeypatch)

    async def _delete_user(*, db, user_id):
        raise ValueError("User not found")

    monkeypatch.setattr(
        "app.api.user.user_modeling_service.delete_user", _delete_user
    )

    _install_overrides()
    try:
        with TestClient(app) as client:
            resp = client.delete("/ha/api/v1/user/me")
        assert resp.status_code == 404
        assert resp.json()["detail"]["code"] == "USER_NOT_FOUND"
    finally:
        _clear_overrides()
