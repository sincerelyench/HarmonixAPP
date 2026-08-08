from __future__ import annotations

from datetime import UTC, datetime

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
def test_heartbeat_lists_and_sends_bilateral_messages(monkeypatch) -> None:
    monkeypatch.setattr("app.main.init_db", _noop)
    monkeypatch.setattr("app.main.init_redis", _noop)
    monkeypatch.setattr("app.main.close_db", _noop)
    monkeypatch.setattr("app.main.close_redis", _noop)

    now = datetime.now(UTC)
    heartbeat_match = {
        "match_id": 301,
        "peer_user_id": 102,
        "peer_nickname": "Lin",
        "status": "heartbeat",
        "last_message": "今晚方便聊十分钟吗？",
        "last_message_at": now,
    }
    message = {
        "id": 9001,
        "match_id": 301,
        "sender_user_id": 101,
        "content": "今晚方便聊十分钟吗？",
        "created_at": now,
    }
    captured_content: str | None = None

    async def _list_matches(**kwargs):
        assert kwargs["user_id"] == 101
        return [heartbeat_match]

    async def _list_messages(**kwargs):
        assert kwargs == {"db": kwargs["db"], "match_id": 301, "user_id": 101}
        return [message]

    async def _send_message(**kwargs):
        nonlocal captured_content
        assert kwargs["match_id"] == 301
        assert kwargs["sender_user_id"] == 101
        captured_content = kwargs["content"]
        return message

    monkeypatch.setattr("app.api.heartbeat.heartbeat_service.list_matches", _list_matches)
    monkeypatch.setattr("app.api.heartbeat.heartbeat_service.list_messages", _list_messages)
    monkeypatch.setattr("app.api.heartbeat.heartbeat_service.send_message", _send_message)

    _install_overrides()
    try:
        with TestClient(app) as client:
            matches_resp = client.get("/ha/api/v1/heartbeat/matches")
            messages_resp = client.get("/ha/api/v1/heartbeat/301/messages")
            send_resp = client.post(
                "/ha/api/v1/heartbeat/301/messages",
                json={"content": "今晚方便聊十分钟吗？"},
            )

        assert matches_resp.status_code == 200
        assert matches_resp.json()["matches"][0]["peer_user_id"] == 102
        assert messages_resp.status_code == 200
        assert messages_resp.json()["messages"][0]["sender_user_id"] == 101
        assert send_resp.status_code == 200
        assert send_resp.json()["message"]["content"] == "今晚方便聊十分钟吗？"
        assert captured_content == "今晚方便聊十分钟吗？"
    finally:
        _clear_overrides()


def test_heartbeat_ai_suggestion_is_sidecar_not_sent_message(monkeypatch) -> None:
    monkeypatch.setattr("app.main.init_db", _noop)
    monkeypatch.setattr("app.main.init_redis", _noop)
    monkeypatch.setattr("app.main.close_db", _noop)
    monkeypatch.setattr("app.main.close_redis", _noop)

    called_send = False

    async def _suggest_reply(**kwargs):
        assert kwargs["match_id"] == 301
        assert kwargs["user_id"] == 101
        assert kwargs["intent"] == "opening"
        return {
            "match_id": 301,
            "intent": "opening",
            "suggestion": "可以从今晚是否方便轻松聊十分钟开始。",
            "source": "llm_sidecar",
        }

    async def _send_message(**_kwargs):
        nonlocal called_send
        called_send = True
        raise AssertionError("AI suggestion must not send a bilateral message")

    monkeypatch.setattr("app.api.heartbeat.heartbeat_service.suggest_reply", _suggest_reply)
    monkeypatch.setattr("app.api.heartbeat.heartbeat_service.send_message", _send_message)

    _install_overrides()
    try:
        with TestClient(app) as client:
            response = client.post(
                "/ha/api/v1/heartbeat/301/ai-suggestions",
                json={"intent": "opening", "draft": "想约对方聊聊"},
            )

        assert response.status_code == 200
        assert response.json()["suggestion"] == "可以从今晚是否方便轻松聊十分钟开始。"
        assert called_send is False
    finally:
        _clear_overrides()


def test_heartbeat_ai_suggestion_accepts_new_toolbox_intents(monkeypatch) -> None:
    monkeypatch.setattr("app.main.init_db", _noop)
    monkeypatch.setattr("app.main.init_redis", _noop)
    monkeypatch.setattr("app.main.close_db", _noop)
    monkeypatch.setattr("app.main.close_redis", _noop)

    seen_intents: list[str] = []

    async def _suggest_reply(**kwargs):
        seen_intents.append(kwargs["intent"])
        return {
            "match_id": 301,
            "intent": kwargs["intent"],
            "suggestion": "这是一个仅供复制、不会自动发送的草稿建议。",
            "source": "llm_sidecar",
        }

    monkeypatch.setattr("app.api.heartbeat.heartbeat_service.suggest_reply", _suggest_reply)

    _install_overrides()
    try:
        with TestClient(app) as client:
            for intent in ("date_idea", "relationship_advice", "repair", "check_in"):
                response = client.post(
                    "/ha/api/v1/heartbeat/301/ai-suggestions",
                    json={"intent": intent},
                )
                assert response.status_code == 200, intent
                body = response.json()
                assert body["intent"] == intent
                assert body["source"] == "llm_sidecar"

            # An unknown intent must be rejected by request validation.
            bad = client.post(
                "/ha/api/v1/heartbeat/301/ai-suggestions",
                json={"intent": "auto_send"},
            )
            assert bad.status_code == 422

        assert seen_intents == ["date_idea", "relationship_advice", "repair", "check_in"]
    finally:
        _clear_overrides()

