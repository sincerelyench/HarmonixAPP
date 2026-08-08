from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.api.deps import get_current_user
from app.db.database import get_db_session
from app.main import app


async def _noop() -> None:
    return None


class _DummyDB:
    pass


def _patch_lifespan(monkeypatch) -> None:
    monkeypatch.setattr("app.main.init_db", _noop)
    monkeypatch.setattr("app.main.init_redis", _noop)
    monkeypatch.setattr("app.main.close_db", _noop)
    monkeypatch.setattr("app.main.close_redis", _noop)


def _install_overrides() -> None:
    async def _current_user_override() -> int:
        return 101

    async def _db_override():
        yield _DummyDB()

    app.dependency_overrides[get_current_user] = _current_user_override
    app.dependency_overrides[get_db_session] = _db_override


def _clear_overrides() -> None:
    app.dependency_overrides.clear()


@pytest.mark.smoke
def test_get_expressed_interests_returns_tracking_fields(monkeypatch) -> None:
    _patch_lifespan(monkeypatch)

    async def _get_expressed_interests(**kwargs):
        assert kwargs["user_id"] == 101
        return [
            {
                "match_id": 301,
                "target_user_id": 202,
                "score": 0.9,
                "ai_reason_text": "沟通方式和关系期待都很接近。",
                "status": "pending",
                "wait_deadline": None,
                "other_confirmed": False,
                "other_declined": False,
                "seen_by_other": True,
                "profile": {"nickname": "小航", "verification_status": "verified"},
            }
        ]

    monkeypatch.setattr(
        "app.api.match.match_engine_service.get_expressed_interests",
        _get_expressed_interests,
    )

    _install_overrides()
    try:
        with TestClient(app) as client:
            resp = client.get("/ha/api/v1/match/expressed-interests")
        assert resp.status_code == 200
        data = resp.json()
        assert data["user_id"] == 101
        assert data["expressed"][0]["target_user_id"] == 202
        assert data["expressed"][0]["seen_by_other"] is True
        assert data["expressed"][0]["other_confirmed"] is False
        assert data["expressed"][0]["profile"]["nickname"] == "小航"
    finally:
        _clear_overrides()


def test_decline_match_routes_to_service(monkeypatch) -> None:
    _patch_lifespan(monkeypatch)

    async def _decline_interest(**kwargs):
        assert kwargs["user_id"] == 101
        assert kwargs["match_id"] == 301
        return "pending"

    monkeypatch.setattr(
        "app.api.match.match_engine_service.decline_interest",
        _decline_interest,
    )

    _install_overrides()
    try:
        with TestClient(app) as client:
            resp = client.post("/ha/api/v1/match/301/decline")
        assert resp.status_code == 200
        assert resp.json() == {"match_id": 301, "status": "pending"}
    finally:
        _clear_overrides()