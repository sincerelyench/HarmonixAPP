from __future__ import annotations

from datetime import UTC, datetime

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


def test_match_preferences_get_and_patch(monkeypatch) -> None:
    monkeypatch.setattr("app.main.init_db", _noop)
    monkeypatch.setattr("app.main.init_redis", _noop)
    monkeypatch.setattr("app.main.close_db", _noop)
    monkeypatch.setattr("app.main.close_redis", _noop)

    now = datetime.now(UTC)
    base_preferences = {
        "user_id": 101,
        "min_age": 26,
        "max_age": 36,
        "preferred_locations": ["上海", "杭州"],
        "dealbreakers": ["不接受异地"],
        "priority_tags": ["情绪稳定", "家庭观一致"],
        "updated_at": now,
    }
    updated_preferences = {
        **base_preferences,
        "max_age": 38,
        "priority_tags": ["情绪稳定", "沟通直接"],
    }
    captured_payload: dict | None = None

    async def _get_preferences(**kwargs):
        assert kwargs["user_id"] == 101
        return base_preferences

    async def _patch_preferences(**kwargs):
        nonlocal captured_payload
        assert kwargs["user_id"] == 101
        captured_payload = kwargs["payload"]
        return updated_preferences

    monkeypatch.setattr("app.api.match.match_preferences_service.get_preferences", _get_preferences)
    monkeypatch.setattr("app.api.match.match_preferences_service.patch_preferences", _patch_preferences)

    _install_overrides()
    try:
        with TestClient(app) as client:
            get_resp = client.get("/ha/api/v1/match/preferences")
            patch_resp = client.patch(
                "/ha/api/v1/match/preferences",
                json={"max_age": 38, "priority_tags": ["情绪稳定", "沟通直接"]},
            )

        assert get_resp.status_code == 200
        assert get_resp.json()["preferred_locations"] == ["上海", "杭州"]
        assert patch_resp.status_code == 200
        assert patch_resp.json()["max_age"] == 38
        assert captured_payload == {"max_age": 38, "priority_tags": ["情绪稳定", "沟通直接"]}
    finally:
        _clear_overrides()
