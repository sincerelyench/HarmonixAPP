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


@pytest.mark.smoke
def test_get_onboard_session_restores_canonical_session(monkeypatch) -> None:
    monkeypatch.setattr("app.main.init_db", _noop)
    monkeypatch.setattr("app.main.init_redis", _noop)
    monkeypatch.setattr("app.main.close_db", _noop)
    monkeypatch.setattr("app.main.close_redis", _noop)

    restored_session = SimpleNamespace(
        session_id="onboard_canonical_1",
        covered_topics=["self_awareness", "relationship_vision"],
        can_extract=True,
        phase="deepening",
        message_count=2,
        insights=[
            {
                "topic": "relationship_vision",
                "dimension": "理想关系",
                "text": "你很看重关系里的稳定和安全感",
            }
        ],
        history=[
            {"role": "assistant", "content": "你好呀，我们慢慢聊。"},
            {"role": "user", "content": "我比较在意关系里的安全感。"},
            {"role": "assistant", "content": "那你通常怎么判断自己是否被理解？"},
        ],
    )

    async def _get_or_create_session(*_args, **_kwargs):
        return restored_session, "那你通常怎么判断自己是否被理解？"

    monkeypatch.setattr("app.api.user.onboard_chat_service.get_or_create_session", _get_or_create_session)

    _install_overrides()
    try:
        with TestClient(app) as client:
            resp = client.get("/ha/api/v1/user/onboard-session")
        assert resp.status_code == 200
        data = resp.json()
        assert data["session_id"] == "onboard_canonical_1"
        assert data["phase"] == "deepening"
        assert data["can_extract"] is True
        assert data["insights"][0]["dimension"] == "理想关系"
        assert data["history"][2]["content"] == "那你通常怎么判断自己是否被理解？"
    finally:
        _clear_overrides()


@pytest.mark.smoke
def test_onboard_user_prefers_canonical_history_for_extraction(monkeypatch) -> None:
    monkeypatch.setattr("app.main.init_db", _noop)
    monkeypatch.setattr("app.main.init_redis", _noop)
    monkeypatch.setattr("app.main.close_db", _noop)
    monkeypatch.setattr("app.main.close_redis", _noop)

    canonical_history = "用户: 我最近压力很大\n\nAI: 你通常怎么应对压力？\n\n用户: 我会先自己消化。"

    async def _load_history_for_extraction(**_kwargs):
        return canonical_history

    async def _run_onboarding(**kwargs):
        assert kwargs["chat_history"] == canonical_history
        return [
            {
                "trait_key": "communication_style",
                "trait_text": "reserved",
                "confidence": 0.8,
            }
        ]

    async def _delete_session(_user_id: int) -> None:
        return None

    monkeypatch.setattr("app.api.user.onboard_chat_service.load_history_for_extraction", _load_history_for_extraction)
    monkeypatch.setattr("app.api.user.user_modeling_service.run_onboarding", _run_onboarding)
    monkeypatch.setattr("app.api.user.onboard_chat_service.delete_session", _delete_session)

    _install_overrides()
    try:
        with TestClient(app) as client:
            resp = client.post(
                "/ha/api/v1/user/onboard",
                json={"chat_history": "太短"},
            )
        assert resp.status_code == 200
        data = resp.json()
        assert data["user_id"] == 101
        assert data["traits"][0]["trait_key"] == "communication_style"
    finally:
        _clear_overrides()
