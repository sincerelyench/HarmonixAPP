from __future__ import annotations

from dataclasses import dataclass
from datetime import UTC, datetime

from fastapi.testclient import TestClient

from app.api.deps import get_current_user
from app.db.database import get_db_session
from app.main import app


async def _noop() -> None:
    return None


class _DummyDB:
    pass


@dataclass
class _Candidate:
    id: int
    session_id: str
    source_mode: str
    trait_key: str
    proposed_value_text: str | None
    proposed_value_number: float | None
    confidence: float
    evidence_snippet: str
    status: str
    first_seen_at: datetime
    last_seen_at: datetime
    updated_at: datetime


def _install_overrides() -> None:
    async def _current_user_override() -> int:
        return 101

    async def _db_override():
        yield _DummyDB()

    app.dependency_overrides[get_current_user] = _current_user_override
    app.dependency_overrides[get_db_session] = _db_override


def _clear_overrides() -> None:
    app.dependency_overrides.clear()


def test_list_trait_refresh_candidates(monkeypatch) -> None:
    monkeypatch.setattr("app.main.init_db", _noop)
    monkeypatch.setattr("app.main.init_redis", _noop)
    monkeypatch.setattr("app.main.close_db", _noop)
    monkeypatch.setattr("app.main.close_redis", _noop)

    async def _list_candidates(**_kwargs):
        now = datetime.now(UTC)
        return [
            _Candidate(
                id=1,
                session_id="s1",
                source_mode="companion",
                trait_key="communication_style",
                proposed_value_text="direct",
                proposed_value_number=None,
                confidence=0.81,
                evidence_snippet="用户说喜欢直接沟通。",
                status="pending",
                first_seen_at=now,
                last_seen_at=now,
                updated_at=now,
            )
        ]

    monkeypatch.setattr("app.api.trait_refresh.trait_refresh_service.list_candidates", _list_candidates)

    _install_overrides()
    try:
        with TestClient(app) as client:
            resp = client.get("/ha/api/v1/user/trait-refresh-candidates?status=pending")
        assert resp.status_code == 200
        data = resp.json()
        assert data["user_id"] == 101
        assert data["total"] == 1
        assert data["candidates"][0]["trait_key"] == "communication_style"
        assert data["candidates"][0]["status"] == "pending"
    finally:
        _clear_overrides()


def test_confirm_trait_refresh_candidate(monkeypatch) -> None:
    monkeypatch.setattr("app.main.init_db", _noop)
    monkeypatch.setattr("app.main.init_redis", _noop)
    monkeypatch.setattr("app.main.close_db", _noop)
    monkeypatch.setattr("app.main.close_redis", _noop)

    async def _confirm_candidate(**_kwargs):
        return _Candidate(
            id=12,
            session_id="s2",
            source_mode="listening_record",
            trait_key="lifestyle",
            proposed_value_text="balanced",
            proposed_value_number=None,
            confidence=0.78,
            evidence_snippet="用户强调工作与生活平衡。",
            status="confirmed",
            first_seen_at=datetime.now(UTC),
            last_seen_at=datetime.now(UTC),
            updated_at=datetime.now(UTC),
        )

    monkeypatch.setattr("app.api.trait_refresh.trait_refresh_service.confirm_candidate", _confirm_candidate)

    _install_overrides()
    try:
        with TestClient(app) as client:
            resp = client.post("/ha/api/v1/user/trait-refresh-candidates/12/confirm")
        assert resp.status_code == 200
        assert resp.json() == {"id": 12, "status": "confirmed"}
    finally:
        _clear_overrides()


def test_reject_trait_refresh_candidate_not_found(monkeypatch) -> None:
    monkeypatch.setattr("app.main.init_db", _noop)
    monkeypatch.setattr("app.main.init_redis", _noop)
    monkeypatch.setattr("app.main.close_db", _noop)
    monkeypatch.setattr("app.main.close_redis", _noop)

    async def _reject_candidate(**_kwargs):
        return None

    monkeypatch.setattr("app.api.trait_refresh.trait_refresh_service.reject_candidate", _reject_candidate)

    _install_overrides()
    try:
        with TestClient(app) as client:
            resp = client.post("/ha/api/v1/user/trait-refresh-candidates/999/reject")
        assert resp.status_code == 404
        assert resp.json()["detail"]["code"] == "NOT_FOUND"
    finally:
        _clear_overrides()


def test_apply_trait_refresh_candidate(monkeypatch) -> None:
    monkeypatch.setattr("app.main.init_db", _noop)
    monkeypatch.setattr("app.main.init_redis", _noop)
    monkeypatch.setattr("app.main.close_db", _noop)
    monkeypatch.setattr("app.main.close_redis", _noop)

    async def _apply_candidate(**_kwargs):
        return _Candidate(
            id=21,
            session_id="s3",
            source_mode="companion",
            trait_key="communication_style",
            proposed_value_text="direct",
            proposed_value_number=None,
            confidence=0.86,
            evidence_snippet="用户明确表示偏好直接沟通。",
            status="applied",
            first_seen_at=datetime.now(UTC),
            last_seen_at=datetime.now(UTC),
            updated_at=datetime.now(UTC),
        )

    monkeypatch.setattr("app.api.trait_refresh.trait_refresh_service.apply_candidate", _apply_candidate)

    _install_overrides()
    try:
        with TestClient(app) as client:
            resp = client.post("/ha/api/v1/user/trait-refresh-candidates/21/apply")
        assert resp.status_code == 200
        assert resp.json() == {"id": 21, "status": "applied"}
    finally:
        _clear_overrides()


def test_apply_trait_refresh_candidate_requires_confirmed(monkeypatch) -> None:
    monkeypatch.setattr("app.main.init_db", _noop)
    monkeypatch.setattr("app.main.init_redis", _noop)
    monkeypatch.setattr("app.main.close_db", _noop)
    monkeypatch.setattr("app.main.close_redis", _noop)

    async def _apply_candidate(**_kwargs):
        raise ValueError("CANDIDATE_NOT_CONFIRMED")

    monkeypatch.setattr("app.api.trait_refresh.trait_refresh_service.apply_candidate", _apply_candidate)

    _install_overrides()
    try:
        with TestClient(app) as client:
            resp = client.post("/ha/api/v1/user/trait-refresh-candidates/22/apply")
        assert resp.status_code == 409
        assert resp.json()["detail"]["code"] == "CANDIDATE_NOT_CONFIRMED"
    finally:
        _clear_overrides()


def test_summarize_trait_refresh_candidates(monkeypatch) -> None:
    monkeypatch.setattr("app.main.init_db", _noop)
    monkeypatch.setattr("app.main.init_redis", _noop)
    monkeypatch.setattr("app.main.close_db", _noop)
    monkeypatch.setattr("app.main.close_redis", _noop)

    now = datetime.now(UTC)

    async def _summarize_candidates(**_kwargs):
        return [
            {
                "trait_key": "communication_style",
                "pending_count": 2,
                "confirmed_count": 1,
                "latest_candidate": _Candidate(
                    id=31,
                    session_id="s4",
                    source_mode="companion",
                    trait_key="communication_style",
                    proposed_value_text="direct",
                    proposed_value_number=None,
                    confidence=0.88,
                    evidence_snippet="用户说：我更喜欢把话说清楚。",
                    status="pending",
                    first_seen_at=now,
                    last_seen_at=now,
                    updated_at=now,
                ),
            }
        ]

    monkeypatch.setattr("app.api.trait_refresh.trait_refresh_service.summarize_candidates", _summarize_candidates)

    _install_overrides()
    try:
        with TestClient(app) as client:
            resp = client.get("/ha/api/v1/user/trait-refresh-candidates/summary")
        assert resp.status_code == 200
        data = resp.json()
        assert data["user_id"] == 101
        assert len(data["groups"]) == 1
        assert data["groups"][0]["trait_key"] == "communication_style"
        assert data["groups"][0]["pending_count"] == 2
        assert data["groups"][0]["latest_candidate"]["id"] == 31
    finally:
        _clear_overrides()
