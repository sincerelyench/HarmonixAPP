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


def test_relationship_profile_get_and_patch(monkeypatch) -> None:
    monkeypatch.setattr("app.main.init_db", _noop)
    monkeypatch.setattr("app.main.init_redis", _noop)
    monkeypatch.setattr("app.main.close_db", _noop)
    monkeypatch.setattr("app.main.close_redis", _noop)

    now = datetime.now(UTC)
    base_profile = {
        "user_id": 101,
        "self_profile": ["表达直接", "重视安全感"],
        "ideal_partner_profile": ["情绪稳定", "愿意沟通"],
        "relationship_priorities": ["长期承诺", "生活节奏匹配"],
        "growth_plan": ["练习表达需求", "保持稳定见面节奏"],
        "source": "user_edit",
        "updated_at": now,
    }
    updated_profile = {
        **base_profile,
        "relationship_priorities": ["长期承诺", "同城优先"],
    }
    captured_payload: dict | None = None

    async def _get_profile(**kwargs):
        assert kwargs["user_id"] == 101
        return base_profile

    async def _patch_profile(**kwargs):
        nonlocal captured_payload
        assert kwargs["user_id"] == 101
        captured_payload = kwargs["payload"]
        return updated_profile

    monkeypatch.setattr("app.api.user.relationship_profile_service.get_profile", _get_profile)
    monkeypatch.setattr("app.api.user.relationship_profile_service.patch_profile", _patch_profile)

    _install_overrides()
    try:
        with TestClient(app) as client:
            get_resp = client.get("/ha/api/v1/user/relationship-profile")
            patch_resp = client.patch(
                "/ha/api/v1/user/relationship-profile",
                json={"relationship_priorities": ["长期承诺", "同城优先"]},
            )

        assert get_resp.status_code == 200
        assert get_resp.json()["ideal_partner_profile"] == ["情绪稳定", "愿意沟通"]
        assert patch_resp.status_code == 200
        assert patch_resp.json()["relationship_priorities"] == ["长期承诺", "同城优先"]
        assert captured_payload == {"relationship_priorities": ["长期承诺", "同城优先"]}
    finally:
        _clear_overrides()
