"""Critical-path smoke tests for Harmonix shared backend.

No live Doubao / WeChat / COS. Uses TestClient + service fakes.
Marked @pytest.mark.smoke for `make verify` / scripts/verify_smoke.sh.
"""

from __future__ import annotations

from pathlib import Path
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

from app.api.deps import get_current_user
from app.db.database import get_db_session
from app.main import app
from app.schemas.match import MatchItem
from app.schemas.user import UserTraitItem
from app.services import auth_service
from app.services.decision_engine import decision_engine_service
from app.services.match_engine import match_engine_service
from app.utils.scoring import WEIGHTS, compute_score


async def _noop() -> None:
    return None


class _DummyDB:
    pass


def _patch_lifespan(monkeypatch) -> None:
    monkeypatch.setattr("app.main.init_db", _noop)
    monkeypatch.setattr("app.main.init_redis", _noop)
    monkeypatch.setattr("app.main.close_db", _noop)
    monkeypatch.setattr("app.main.close_redis", _noop)


def _install_overrides(user_id: int = 101) -> None:
    async def _current_user_override() -> int:
        return user_id

    async def _db_override():
        yield _DummyDB()

    app.dependency_overrides[get_current_user] = _current_user_override
    app.dependency_overrides[get_db_session] = _db_override


def _clear_overrides() -> None:
    app.dependency_overrides.clear()


# ── Auth / JWT ───────────────────────────────────────────────────────────────


@pytest.mark.smoke
def test_smoke_jwt_roundtrip() -> None:
    token = auth_service._issue_jwt(101)
    assert auth_service.decode_jwt(token) == 101


@pytest.mark.smoke
def test_smoke_wx_login_dev_openid_path(monkeypatch) -> None:
    """Dev login uses a stable openid code (mocked); no demo personas."""
    _patch_lifespan(monkeypatch)

    async def _wx_login(*, code: str, db):
        assert code == "device-openid-keep"
        return "dev.jwt.token", 42, False, "dev_openid"

    monkeypatch.setattr("app.api.auth.auth_service.wx_login", _wx_login)

    _install_overrides()
    try:
        with TestClient(app) as client:
            resp = client.post(
                "/ha/api/v1/auth/wx_login", json={"code": "device-openid-keep"}
            )
        assert resp.status_code == 200
        data = resp.json()
        assert data["user_id"] == 42
        assert data["access_token"] == "dev.jwt.token"
        assert data["is_new_user"] is False
        assert data["identity_mode"] == "dev_openid"
    finally:
        _clear_overrides()


# ── Onboarding ───────────────────────────────────────────────────────────────


@pytest.mark.smoke
def test_smoke_onboard_session_contract(monkeypatch) -> None:
    _patch_lifespan(monkeypatch)

    restored = SimpleNamespace(
        session_id="smoke_onboard_1",
        covered_topics=["work_identity"],
        can_extract=False,
        phase="exploration",
        message_count=1,
        history=[{"role": "assistant", "content": "你好"}],
    )

    async def _get_or_create_session(*_a, **_k):
        return restored, "你好"

    monkeypatch.setattr(
        "app.api.user.onboard_chat_service.get_or_create_session",
        _get_or_create_session,
    )

    _install_overrides()
    try:
        with TestClient(app) as client:
            resp = client.get("/ha/api/v1/user/onboard-session")
        assert resp.status_code == 200
        data = resp.json()
        assert data["session_id"] == "smoke_onboard_1"
        assert "can_extract" in data
        assert data["phase"] == "exploration"
    finally:
        _clear_overrides()


@pytest.mark.smoke
def test_smoke_onboard_ai_unavailable_is_explicit(monkeypatch) -> None:
    """Critical path must not silently fake traits — 503 USER_ONBOARD_AI_UNAVAILABLE."""
    _patch_lifespan(monkeypatch)

    async def _allow(*_a, **_k):
        return True, 9

    async def _load_history(**_k):
        return "用户: 我在上海做品牌，重视真诚沟通和长期关系规划。" * 2

    async def _run_onboarding(**_k):
        raise ValueError("doubao unavailable")

    monkeypatch.setattr("app.utils.rate_limit.allow_request", _allow)
    monkeypatch.setattr(
        "app.api.user.onboard_chat_service.load_history_for_extraction",
        _load_history,
    )
    monkeypatch.setattr(
        "app.api.user.user_modeling_service.run_onboarding",
        _run_onboarding,
    )

    _install_overrides()
    try:
        with TestClient(app) as client:
            resp = client.post(
                "/ha/api/v1/user/onboard",
                json={"chat_history": "用户: 我在上海做品牌，重视真诚沟通和长期关系规划。" * 2},
            )
        assert resp.status_code == 503
        detail = resp.json()["detail"]
        assert detail["code"] == "USER_ONBOARD_AI_UNAVAILABLE"
    finally:
        _clear_overrides()


# ── Matches ranked + confirm → mutual ────────────────────────────────────────


@pytest.mark.smoke
def test_smoke_matches_return_ranked_with_breakdown(monkeypatch) -> None:
    _patch_lifespan(monkeypatch)

    async def _get_matches(**_k):
        return [
            MatchItem(
                id=1,
                candidate_user_id=102,
                score=0.91,
                status="pending",
                score_breakdown={"attachment_style": 0.9, "communication_style": 0.85},
                ai_reason_text="沟通方式和关系期待接近",
            ),
            MatchItem(
                id=2,
                candidate_user_id=103,
                score=0.82,
                status="pending",
                score_breakdown={"attachment_style": 0.7, "communication_style": 0.8},
                ai_reason_text="生活方式互补",
            ),
        ]

    monkeypatch.setattr(
        "app.api.match.match_engine_service.get_matches",
        _get_matches,
    )

    _install_overrides()
    try:
        with TestClient(app) as client:
            resp = client.get("/ha/api/v1/match/")
        assert resp.status_code == 200
        data = resp.json()
        assert data["user_id"] == 101
        scores = [m["score"] for m in data["matches"]]
        assert scores == sorted(scores, reverse=True)
        assert data["matches"][0]["score_breakdown"]
        assert set(WEIGHTS.keys())  # deterministic weights still defined
    finally:
        _clear_overrides()


@pytest.mark.smoke
@pytest.mark.asyncio
async def test_smoke_confirm_interest_pending_to_mutual(monkeypatch) -> None:
    match = SimpleNamespace(
        id=301,
        user_low=101,
        user_high=102,
        status="pending",
        confirmed_by_low=False,
        confirmed_by_high=False,
        wait_deadline=None,
        updated_at=None,
    )

    class _DB:
        async def scalar(self, *_a, **_k):
            return match

        async def commit(self) -> None:
            return None

    async def _log(*_a, **_k):
        return None

    async def _cache_delete(*_a, **_k):
        return None

    monkeypatch.setattr(
        "app.services.match_engine.event_service.log",
        _log,
    )
    monkeypatch.setattr("app.services.match_engine.cache_delete", _cache_delete)

    db = _DB()
    status_one = await match_engine_service.confirm_interest(db=db, match_id=301, user_id=101)
    assert status_one == "pending"
    assert match.confirmed_by_low is True

    status_two = await match_engine_service.confirm_interest(db=db, match_id=301, user_id=102)
    assert status_two == "mutual"
    assert match.status == "mutual"
    assert match.wait_deadline is not None


@pytest.mark.smoke
@pytest.mark.asyncio
async def test_smoke_heartbeat_mutual_to_heartbeat(monkeypatch) -> None:
    match = SimpleNamespace(
        id=301,
        user_low=101,
        user_high=102,
        status="mutual",
        score=0.88,
        score_breakdown={"attachment_style": 0.9},
        updated_at=None,
    )
    u_low = SimpleNamespace(
        id=101,
        onboarding_stage="active",
        heartbeat_match_id=None,
        updated_at=None,
    )
    u_high = SimpleNamespace(
        id=102,
        onboarding_stage="active",
        heartbeat_match_id=None,
        updated_at=None,
    )

    class _DB:
        def __init__(self) -> None:
            self._q: list[object] = []

        async def scalar(self, *_a, **_k):
            if not self._q:
                # First confirm (101): match + both users.
                # Second confirm (102): same, then _enter_heartbeat reloads both users.
                if u_low.heartbeat_match_id is None:
                    self._q = [match, u_low, u_high]
                else:
                    self._q = [match, u_low, u_high, u_low, u_high]
            return self._q.pop(0)

        async def scalars(self, *_a, **_k):
            return iter([])

        async def commit(self) -> None:
            return None

    async def _log(*_a, **_k):
        return None

    async def _cache_delete(*_a, **_k):
        return None

    monkeypatch.setattr(
        "app.services.decision_engine.event_service.log",
        _log,
    )
    monkeypatch.setattr("app.services.decision_engine.cache_delete", _cache_delete)

    async def _no_other_heartbeat(*_a, **_k):
        return None

    monkeypatch.setattr(
        decision_engine_service,
        "_active_heartbeat_match_id",
        _no_other_heartbeat,
    )

    db = _DB()
    first = await decision_engine_service.confirm_heartbeat(
        db=db, match_id=301, user_id=101
    )
    assert first.status == "mutual"
    assert 101 in first.confirmed_user_ids
    assert match.status == "mutual"

    second = await decision_engine_service.confirm_heartbeat(
        db=db, match_id=301, user_id=102
    )
    assert second.status == "heartbeat"
    assert match.status == "heartbeat"
    assert sorted(second.confirmed_user_ids) == [101, 102]


@pytest.mark.smoke
@pytest.mark.asyncio
async def test_smoke_heartbeat_rejects_second_partner(monkeypatch) -> None:
    """A user already in heartbeat cannot confirm another match."""
    match = SimpleNamespace(
        id=302,
        user_low=101,
        user_high=103,
        status="mutual",
        score=0.9,
        score_breakdown={},
        updated_at=None,
    )
    u_low = SimpleNamespace(
        id=101,
        onboarding_stage="active",
        heartbeat_match_id=301,
        updated_at=None,
    )
    u_high = SimpleNamespace(
        id=103,
        onboarding_stage="active",
        heartbeat_match_id=None,
        updated_at=None,
    )

    class _DB:
        async def scalar(self, *_a, **_k):
            # FOR UPDATE match, then both users for eligibility.
            if not hasattr(self, "_n"):
                self._n = 0
            seq = [match, u_low, u_high]
            i = self._n
            self._n += 1
            return seq[i] if i < len(seq) else None

        async def scalars(self, *_a, **_k):
            return iter([])

        async def commit(self) -> None:
            return None

    async def _other_hb(_db, user_id: int):
        return 301 if user_id == 101 else None

    monkeypatch.setattr(
        "app.services.decision_engine.event_service.log",
        lambda *_a, **_k: None,
    )
    monkeypatch.setattr("app.services.decision_engine.cache_delete", lambda *_a, **_k: None)
    monkeypatch.setattr(
        decision_engine_service,
        "_active_heartbeat_match_id",
        _other_hb,
    )

    with pytest.raises(ValueError, match="只能有一个心动对象"):
        await decision_engine_service.confirm_heartbeat(db=_DB(), match_id=302, user_id=101)


# ── Deterministic scoring boundary ───────────────────────────────────────────


@pytest.mark.smoke
def test_smoke_scoring_is_deterministic_not_llm() -> None:
    a = [
        UserTraitItem(trait_key="extroversion", trait_value=0.7, confidence=0.9),
        UserTraitItem(trait_key="attachment_style", trait_text="secure", confidence=0.9),
        UserTraitItem(trait_key="communication_style", trait_text="direct", confidence=0.9),
        UserTraitItem(trait_key="love_language", trait_text="words", confidence=0.9),
        UserTraitItem(trait_key="conflict_style", trait_text="collaborative", confidence=0.9),
        UserTraitItem(trait_key="financial_attitude", trait_text="balanced", confidence=0.9),
        UserTraitItem(trait_key="marriage_priority", trait_value=0.8, confidence=0.9),
    ]
    b = [
        UserTraitItem(trait_key="extroversion", trait_value=0.6, confidence=0.9),
        UserTraitItem(trait_key="attachment_style", trait_text="secure", confidence=0.9),
        UserTraitItem(trait_key="communication_style", trait_text="direct", confidence=0.9),
        UserTraitItem(trait_key="love_language", trait_text="time", confidence=0.9),
        UserTraitItem(trait_key="conflict_style", trait_text="collaborative", confidence=0.9),
        UserTraitItem(trait_key="financial_attitude", trait_text="balanced", confidence=0.9),
        UserTraitItem(trait_key="marriage_priority", trait_value=0.7, confidence=0.9),
    ]
    s1, bd1 = compute_score(a, b)
    s2, bd2 = compute_score(a, b)
    assert s1 == s2
    assert bd1 == bd2
    assert abs(sum(WEIGHTS.values()) - 1.0) < 1e-9
    assert set(bd1.keys()) == set(WEIGHTS.keys())


# ── Verification ownership ───────────────────────────────────────────────────


@pytest.mark.smoke
def test_smoke_verify_status_forbidden_for_other_user(monkeypatch) -> None:
    _patch_lifespan(monkeypatch)
    _install_overrides(user_id=101)
    try:
        with TestClient(app) as client:
            resp = client.get("/ha/api/v1/verify/status/999")
        assert resp.status_code == 403
        assert resp.json()["detail"]["code"] == "VERIFY_STATUS_FORBIDDEN"
    finally:
        _clear_overrides()


# ── Demo personas removed (HX-19) ────────────────────────────────────────────


@pytest.mark.smoke
def test_smoke_demo_quick_users_removed_from_web_and_seed() -> None:
    repo = Path(__file__).resolve().parents[2]
    app_tsx = (repo / "frontend" / "src" / "App.tsx").read_text(encoding="utf-8")
    assert "[101, 102, 103, 104, 105]" not in app_tsx

    seed = (repo / "backend" / "scripts" / "seed_demo.py").read_text(encoding="utf-8")
    assert "PURGE ONLY" in seed or "purge" in seed.lower()
    assert '"nickname": "苏菲亚"' not in seed
    for uid in (101, 102, 103, 104, 105):
        assert f'"id": {uid}' not in seed and f"'id': {uid}" not in seed
