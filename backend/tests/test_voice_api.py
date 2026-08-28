from __future__ import annotations

import json
from dataclasses import dataclass
from datetime import UTC, datetime
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

from app.api.voice import _canonical_voice_turn_id
from app.api.deps import get_current_user
from app.db.database import get_db_session
from app.main import app
from app.services.provider_session_broker import ProviderSession, ProviderSessionIssue
from app.services.voice_ledger_service import TurnCommitResult


async def _noop() -> None:
    return None


def test_canonical_voice_turn_ids_are_stable_and_role_specific() -> None:
    user_id = _canonical_voice_turn_id(turn_id="voice-turn-1", role="user")
    assistant_id = _canonical_voice_turn_id(
        turn_id="voice-turn-1",
        role="assistant",
    )

    assert user_id == _canonical_voice_turn_id(
        turn_id="voice-turn-1",
        role="user",
    )
    assert user_id != assistant_id
    assert len(user_id) <= 64


def _parse_sse_meta(sse_text: str) -> dict:
    """Parse SSE response text and return the 'meta' event payload."""
    for line in sse_text.splitlines():
        line = line.strip()
        if not line.startswith("data:"):
            continue
        raw = line[5:].strip()
        if not raw:
            continue
        try:
            event = json.loads(raw)
        except json.JSONDecodeError:
            continue
        if event.get("type") == "meta":
            return event
    raise AssertionError("No meta event found in SSE response")


class _DummyDB:
    async def scalar(self, *_args, **_kwargs):
        return None

    async def scalars(self, *_args, **_kwargs):
        return []


@dataclass
class _FakeSession:
    session_id: str
    user_id: int
    mode: str
    provider: str
    match_id: int | None
    status: str
    started_at: datetime
    finalized_at: datetime | None


def _install_overrides() -> None:
    async def _current_user_override() -> int:
        return 101

    async def _db_override():
        yield _DummyDB()

    app.dependency_overrides[get_current_user] = _current_user_override
    app.dependency_overrides[get_db_session] = _db_override


def _clear_overrides() -> None:
    app.dependency_overrides.clear()


def test_voice_bootstrap(monkeypatch) -> None:
    monkeypatch.setattr("app.main.init_db", _noop)
    monkeypatch.setattr("app.main.init_redis", _noop)
    monkeypatch.setattr("app.main.close_db", _noop)
    monkeypatch.setattr("app.main.close_redis", _noop)

    async def _issue_session(**_kwargs):
        return ProviderSession(
            provider="doubao-realtime",
            connection_mode="client_managed_sdk",
            ws_url="wss://openspeech.bytedance.com",
            ws_uri="/api/v3/realtime/dialogue",
            api_key=None,
            app_id="test_app_id",
            app_key="test_app_key",
            access_token="test_access_token",
            resource_id="volc.speech.dialog",
            session_token=None,
            expires_at=None,
            provider_session_id=None,
            start_engine_payload={
                "dialog": {"bot_name": "合拍语音助手", "extra": {"model": "1.2.1.1", "input_mod": "text"}},
                "asr": {"audio_info": {"format": "pcm", "sample_rate": 16000, "channel": 1}},
                "tts": {"audio_config": {"format": "pcm_s16le", "sample_rate": 24000, "channel": 1}},
            },
        )

    async def _create_session(**_kwargs):
        return _FakeSession(
            session_id="vs_test_1",
            user_id=101,
            mode="companion",
            provider="doubao-realtime",
            match_id=None,
            status="active",
            started_at=datetime.now(UTC),
            finalized_at=None,
        )

    async def _bootstrap_context(**_kwargs):
        return ("- 最近焦虑来自节奏不一致", 3, "")

    monkeypatch.setattr("app.api.voice.provider_session_broker.issue_session", _issue_session)
    monkeypatch.setattr("app.api.voice.voice_ledger_service.create_session", _create_session)
    monkeypatch.setattr("app.api.voice.voice_memory_service.get_bootstrap_context", _bootstrap_context)

    _install_overrides()
    try:
        with TestClient(app) as client:
            resp = client.post(
                "/ha/api/v1/voice/session/bootstrap",
                json={"mode": "companion", "provider": "doubao-realtime", "match_id": None},
            )
        assert resp.status_code == 200
        data = resp.json()
        assert data["session_id"] == "vs_test_1"
        assert data["provider_session"]["provider"] == "doubao-realtime"
        assert data["provider_session"]["connection_mode"] == "client_managed_sdk"
        assert data["provider_session"]["ws_url"] == "wss://openspeech.bytedance.com"
        assert data["provider_session"]["ws_uri"] == "/api/v3/realtime/dialogue"
        assert data["provider_session"]["app_id"] == "test_app_id"
        assert data["provider_session"]["app_key"] == "test_app_key"
        assert data["provider_session"]["access_token"] == "test_access_token"
        assert data["provider_session"]["resource_id"] == "volc.speech.dialog"
        assert data["provider_session"]["start_engine_payload"]["dialog"]["extra"]["model"] == "1.2.1.1"
        assert data["memory_context"]["memory_version"] == 3
    finally:
        _clear_overrides()


@pytest.mark.smoke
def test_voice_bootstrap_provider_not_configured(monkeypatch) -> None:
    monkeypatch.setattr("app.main.init_db", _noop)
    monkeypatch.setattr("app.main.init_redis", _noop)
    monkeypatch.setattr("app.main.close_db", _noop)
    monkeypatch.setattr("app.main.close_redis", _noop)

    async def _issue_session(**_kwargs):
        raise ProviderSessionIssue(
            code="PROVIDER_NOT_CONFIGURED",
            message="语音服务未配置，请联系管理员配置实时语音 Provider",
            status_code=503,
        )

    monkeypatch.setattr("app.api.voice.provider_session_broker.issue_session", _issue_session)

    _install_overrides()
    try:
        with TestClient(app) as client:
            resp = client.post(
                "/ha/api/v1/voice/session/bootstrap",
                json={"mode": "companion", "provider": "doubao-realtime", "match_id": None},
            )
        assert resp.status_code == 503
        detail = resp.json()["detail"]
        assert detail["code"] == "PROVIDER_NOT_CONFIGURED"
    finally:
        _clear_overrides()


def test_voice_open_session(monkeypatch) -> None:
    monkeypatch.setattr("app.main.init_db", _noop)
    monkeypatch.setattr("app.main.init_redis", _noop)
    monkeypatch.setattr("app.main.close_db", _noop)
    monkeypatch.setattr("app.main.close_redis", _noop)

    async def _create_session(**_kwargs):
        return _FakeSession(
            session_id="vs_open_1",
            user_id=101,
            mode="companion",
            provider="doubao-realtime",
            match_id=None,
            status="active",
            started_at=datetime.now(UTC),
            finalized_at=None,
        )

    monkeypatch.setattr("app.api.voice.voice_ledger_service.create_session", _create_session)

    _install_overrides()
    try:
        with TestClient(app) as client:
            resp = client.post(
                "/ha/api/v1/voice/session/open",
                json={"mode": "companion", "match_id": None, "provider": "doubao-realtime"},
            )
        assert resp.status_code == 200
        data = resp.json()
        assert data["session_id"] == "vs_open_1"
        assert data["mode"] == "companion"
        assert data["conversation_context"] is None
    finally:
        _clear_overrides()


@pytest.mark.smoke
def test_voice_open_session_listening_record(monkeypatch) -> None:
    monkeypatch.setattr("app.main.init_db", _noop)
    monkeypatch.setattr("app.main.init_redis", _noop)
    monkeypatch.setattr("app.main.close_db", _noop)
    monkeypatch.setattr("app.main.close_redis", _noop)

    async def _create_session(**_kwargs):
        return _FakeSession(
            session_id="vs_open_listening_1",
            user_id=101,
            mode="listening_record",
            provider="doubao-realtime",
            match_id=None,
            status="active",
            started_at=datetime.now(UTC),
            finalized_at=None,
        )

    monkeypatch.setattr("app.api.voice.voice_ledger_service.create_session", _create_session)

    _install_overrides()
    try:
        with TestClient(app) as client:
            resp = client.post(
                "/ha/api/v1/voice/session/open",
                json={"mode": "listening_record", "match_id": None, "provider": "doubao-realtime"},
            )
        assert resp.status_code == 200
        data = resp.json()
        assert data["session_id"] == "vs_open_listening_1"
        assert data["mode"] == "listening_record"
        assert data["conversation_context"] is None
    finally:
        _clear_overrides()


def test_voice_open_session_onboarding_includes_conversation_context(monkeypatch) -> None:
    monkeypatch.setattr("app.main.init_db", _noop)
    monkeypatch.setattr("app.main.init_redis", _noop)
    monkeypatch.setattr("app.main.close_db", _noop)
    monkeypatch.setattr("app.main.close_redis", _noop)

    @dataclass
    class _OnboardSession:
        session_id: str
        covered_topics: list[str]
        can_extract: bool
        phase: str
        message_count: int
        insights: list[dict[str, str]]

    async def _create_session(**_kwargs):
        return _FakeSession(
            session_id="vs_open_onboarding_1",
            user_id=101,
            mode="onboarding",
            provider="doubao-realtime",
            match_id=None,
            status="active",
            started_at=datetime.now(UTC),
            finalized_at=None,
        )

    async def _get_or_create_onboard_session(**_kwargs):
        return (
            _OnboardSession(
                session_id="onboard_2",
                covered_topics=["work_identity", "relationship_vision"],
                can_extract=False,
                phase="exploration",
                message_count=4,
                insights=[
                    {
                        "topic": "relationship_vision",
                        "dimension": "理想关系",
                        "text": "你期待一段稳定而坦诚的关系",
                    }
                ],
            ),
            "我们继续围绕你的关系期待聊聊。",
        )

    monkeypatch.setattr("app.api.voice.voice_ledger_service.create_session", _create_session)
    monkeypatch.setattr("app.api.voice.onboard_chat_service.get_or_create_session", _get_or_create_onboard_session)

    _install_overrides()
    try:
        with TestClient(app) as client:
            resp = client.post(
                "/ha/api/v1/voice/session/open",
                json={"mode": "onboarding", "match_id": None, "provider": "doubao-realtime"},
            )
        assert resp.status_code == 200
        data = resp.json()
        assert data["session_id"] == "vs_open_onboarding_1"
        assert data["mode"] == "onboarding"
        assert data["conversation_context"]["session_id"] == "onboard_2"
        assert data["conversation_context"]["opening_message"] == "我们继续围绕你的关系期待聊聊。"
        assert data["conversation_context"]["covered_topics"] == ["work_identity", "relationship_vision"]
        assert data["conversation_context"]["insights"][0]["dimension"] == "理想关系"
        assert data["conversation_context"]["phase"] == "exploration"
    finally:
        _clear_overrides()


def test_voice_open_session_onboarding_preserves_empty_opening_message(monkeypatch) -> None:
    monkeypatch.setattr("app.main.init_db", _noop)
    monkeypatch.setattr("app.main.init_redis", _noop)
    monkeypatch.setattr("app.main.close_db", _noop)
    monkeypatch.setattr("app.main.close_redis", _noop)

    @dataclass
    class _OnboardSession:
        session_id: str
        covered_topics: list[str]
        can_extract: bool
        phase: str
        message_count: int

    async def _create_session(**_kwargs):
        return _FakeSession(
            session_id="vs_open_onboarding_empty_opening",
            user_id=101,
            mode="onboarding",
            provider="doubao-realtime",
            match_id=None,
            status="active",
            started_at=datetime.now(UTC),
            finalized_at=None,
        )

    async def _get_or_create_onboard_session(**_kwargs):
        return (
            _OnboardSession(
                session_id="onboard_empty_opening",
                covered_topics=["relationship_vision"],
                can_extract=False,
                phase="exploration",
                message_count=1,
            ),
            "",
        )

    monkeypatch.setattr("app.api.voice.voice_ledger_service.create_session", _create_session)
    monkeypatch.setattr("app.api.voice.onboard_chat_service.get_or_create_session", _get_or_create_onboard_session)

    _install_overrides()
    try:
        with TestClient(app) as client:
            resp = client.post(
                "/ha/api/v1/voice/session/open",
                json={"mode": "onboarding", "match_id": None, "provider": "doubao-realtime"},
            )
        assert resp.status_code == 200
        data = resp.json()
        assert data["conversation_context"]["session_id"] == "onboard_empty_opening"
        assert data["conversation_context"]["opening_message"] == ""
    finally:
        _clear_overrides()


def test_voice_bootstrap_onboarding_includes_conversation_context(monkeypatch) -> None:
    monkeypatch.setattr("app.main.init_db", _noop)
    monkeypatch.setattr("app.main.init_redis", _noop)
    monkeypatch.setattr("app.main.close_db", _noop)
    monkeypatch.setattr("app.main.close_redis", _noop)

    @dataclass
    class _OnboardSession:
        session_id: str
        covered_topics: list[str]
        can_extract: bool
        phase: str
        message_count: int

    async def _issue_session(**_kwargs):
        return ProviderSession(
            provider="doubao-realtime",
            connection_mode="client_managed_sdk",
            ws_url="wss://openspeech.bytedance.com",
            ws_uri="/api/v3/realtime/dialogue",
            api_key=None,
            app_id="test_app_id",
            app_key="test_app_key",
            access_token="test_access_token",
            resource_id="volc.speech.dialog",
            session_token=None,
            expires_at=None,
            provider_session_id=None,
            start_engine_payload={
                "dialog": {"bot_name": "和姐", "extra": {"model": "1.2.1.1", "input_mod": "push_to_talk"}},
                "asr": {"audio_info": {"format": "pcm", "sample_rate": 16000, "channel": 1}},
                "tts": {"audio_config": {"format": "pcm_s16le", "sample_rate": 24000, "channel": 1}},
            },
        )

    async def _create_session(**_kwargs):
        return _FakeSession(
            session_id="vs_onboarding_1",
            user_id=101,
            mode="onboarding",
            provider="doubao-realtime",
            match_id=None,
            status="active",
            started_at=datetime.now(UTC),
            finalized_at=None,
        )

    async def _bootstrap_context(**_kwargs):
        return ("- 最近在适应新节奏", 4, "")

    async def _get_or_create_onboard_session(**_kwargs):
        return (
            _OnboardSession(
                session_id="onboard_1",
                covered_topics=["work_identity"],
                can_extract=False,
                phase="exploration",
                message_count=2,
            ),
            "你好，我们先从你最近的生活节奏开始聊。",
        )

    monkeypatch.setattr("app.api.voice.provider_session_broker.issue_session", _issue_session)
    monkeypatch.setattr("app.api.voice.voice_ledger_service.create_session", _create_session)
    monkeypatch.setattr("app.api.voice.voice_memory_service.get_bootstrap_context", _bootstrap_context)
    monkeypatch.setattr("app.api.voice.onboard_chat_service.get_or_create_session", _get_or_create_onboard_session)

    _install_overrides()
    try:
        with TestClient(app) as client:
            resp = client.post(
                "/ha/api/v1/voice/session/bootstrap",
                json={"mode": "onboarding", "provider": "doubao-realtime", "match_id": None},
            )
        assert resp.status_code == 200
        data = resp.json()
        assert data["mode"] == "onboarding"
        assert data["conversation_context"]["session_id"] == "onboard_1"
        assert data["conversation_context"]["opening_message"] == "你好，我们先从你最近的生活节奏开始聊。"
        assert data["conversation_context"]["covered_topics"] == ["work_identity"]
    finally:
        _clear_overrides()


def test_voice_bootstrap_onboarding_preserves_empty_opening_message(monkeypatch) -> None:
    monkeypatch.setattr("app.main.init_db", _noop)
    monkeypatch.setattr("app.main.init_redis", _noop)
    monkeypatch.setattr("app.main.close_db", _noop)
    monkeypatch.setattr("app.main.close_redis", _noop)

    @dataclass
    class _OnboardSession:
        session_id: str
        covered_topics: list[str]
        can_extract: bool
        phase: str
        message_count: int

    async def _issue_session(**_kwargs):
        return ProviderSession(
            provider="doubao-realtime",
            connection_mode="client_managed_sdk",
            ws_url="wss://openspeech.bytedance.com",
            ws_uri="/api/v3/realtime/dialogue",
            api_key=None,
            app_id="test_app_id",
            app_key="test_app_key",
            access_token="test_access_token",
            resource_id="volc.speech.dialog",
            session_token=None,
            expires_at=None,
            provider_session_id=None,
            start_engine_payload={
                "dialog": {"bot_name": "合拍语音助手", "extra": {"model": "1.2.1.1", "input_mod": "default"}},
                "asr": {"audio_info": {"format": "pcm", "sample_rate": 16000, "channel": 1}},
                "tts": {"audio_config": {"format": "pcm_s16le", "sample_rate": 24000, "channel": 1}},
            },
        )

    async def _create_session(**_kwargs):
        return _FakeSession(
            session_id="vs_bootstrap_onboarding_empty_opening",
            user_id=101,
            mode="onboarding",
            provider="doubao-realtime",
            match_id=None,
            status="active",
            started_at=datetime.now(UTC),
            finalized_at=None,
        )

    async def _bootstrap_context(**_kwargs):
        return ("- memory summary", 5, "")

    async def _get_or_create_onboard_session(**_kwargs):
        return (
            _OnboardSession(
                session_id="onboard_bootstrap_empty_opening",
                covered_topics=["work_identity"],
                can_extract=False,
                phase="exploration",
                message_count=2,
            ),
            "",
        )

    monkeypatch.setattr("app.api.voice.provider_session_broker.issue_session", _issue_session)
    monkeypatch.setattr("app.api.voice.voice_ledger_service.create_session", _create_session)
    monkeypatch.setattr("app.api.voice.voice_memory_service.get_bootstrap_context", _bootstrap_context)
    monkeypatch.setattr("app.api.voice.onboard_chat_service.get_or_create_session", _get_or_create_onboard_session)

    _install_overrides()
    try:
        with TestClient(app) as client:
            resp = client.post(
                "/ha/api/v1/voice/session/bootstrap",
                json={"mode": "onboarding", "provider": "doubao-realtime", "match_id": None},
            )
        assert resp.status_code == 200
        data = resp.json()
        assert data["conversation_context"]["session_id"] == "onboard_bootstrap_empty_opening"
        assert data["conversation_context"]["opening_message"] == ""
    finally:
        _clear_overrides()


def test_voice_turn_conflict(monkeypatch) -> None:
    monkeypatch.setattr("app.main.init_db", _noop)
    monkeypatch.setattr("app.main.init_redis", _noop)
    monkeypatch.setattr("app.main.close_db", _noop)
    monkeypatch.setattr("app.main.close_redis", _noop)

    async def _get_session(**_kwargs):
        return _FakeSession(
            session_id="vs_test_1",
            user_id=101,
            mode="companion",
            provider="doubao-realtime",
            match_id=None,
            status="active",
            started_at=datetime.now(UTC),
            finalized_at=None,
        )

    async def _commit_turn(**_kwargs):
        raise ValueError("TURN_CONFLICT")

    async def _memory_version(**_kwargs):
        return 2

    monkeypatch.setattr("app.api.voice.voice_ledger_service.get_session", _get_session)
    monkeypatch.setattr("app.api.voice.voice_ledger_service.commit_turn", _commit_turn)
    monkeypatch.setattr("app.api.voice.voice_memory_service.get_memory_version", _memory_version)

    _install_overrides()
    try:
        with TestClient(app) as client:
            resp = client.post(
                "/ha/api/v1/voice/turns",
                json={
                    "session_id": "vs_test_1",
                    "turn_id": "turn_1",
                    "sequence_no": 1,
                    "user_transcript_final": "你好",
                    "assistant_response_final": "你好，我在。",
                    "interrupted": False,
                    "started_at": "2026-04-22T10:00:00Z",
                    "ended_at": "2026-04-22T10:00:02Z",
                    "provider_meta": {"latency_ms": 100},
                },
            )
        assert resp.status_code == 409
        assert resp.json()["detail"]["code"] == "TURN_CONFLICT"
    finally:
        _clear_overrides()


def test_voice_turn_commit_success(monkeypatch) -> None:
    monkeypatch.setattr("app.main.init_db", _noop)
    monkeypatch.setattr("app.main.init_redis", _noop)
    monkeypatch.setattr("app.main.close_db", _noop)
    monkeypatch.setattr("app.main.close_redis", _noop)

    async def _get_session(**_kwargs):
        return _FakeSession(
            session_id="vs_test_1",
            user_id=101,
            mode="companion",
            provider="doubao-realtime",
            match_id=None,
            status="active",
            started_at=datetime.now(UTC),
            finalized_at=None,
        )

    mirrored_turns: list[dict] = []
    created_sessions: list[dict] = []

    async def _commit_turn(**_kwargs):
        return TurnCommitResult(accepted=True, extraction_status="pending", created=False)

    async def _memory_version(**_kwargs):
        return 7

    async def _get_conversation_session(**_kwargs):
        return None

    async def _create_conversation_session(**kwargs):
        created_sessions.append(kwargs)
        return _FakeSession(
            session_id=kwargs["session_id"],
            user_id=kwargs["user_id"],
            mode=kwargs["mode"],
            provider="canonical",
            match_id=kwargs["match_id"],
            status="active",
            started_at=datetime.now(UTC),
            finalized_at=None,
        )

    async def _append_turn(**kwargs):
        mirrored_turns.append(kwargs)
        return None

    monkeypatch.setattr("app.api.voice.voice_ledger_service.get_session", _get_session)
    monkeypatch.setattr("app.api.voice.voice_ledger_service.commit_turn", _commit_turn)
    monkeypatch.setattr("app.api.voice.voice_memory_service.get_memory_version", _memory_version)
    monkeypatch.setattr("app.api.voice.conversation_service.get_session", _get_conversation_session)
    monkeypatch.setattr("app.api.voice.conversation_service.create_session", _create_conversation_session)
    monkeypatch.setattr("app.api.voice.conversation_service.append_turn", _append_turn)

    _install_overrides()
    try:
        with TestClient(app) as client:
            resp = client.post(
                "/ha/api/v1/voice/turns",
                json={
                    "session_id": "vs_test_1",
                    "turn_id": "turn_2",
                    "sequence_no": 2,
                    "user_transcript_final": "我有点紧张",
                    "assistant_response_final": "我们可以先慢一点。",
                    "interrupted": False,
                    "started_at": "2026-04-22T10:01:00Z",
                    "ended_at": "2026-04-22T10:01:03Z",
                    "provider_meta": {"latency_ms": 120},
                },
            )
        assert resp.status_code == 200
        data = resp.json()
        assert data["accepted"] is True
        assert data["memory_version"] == 7
        assert len(created_sessions) == 1
        assert created_sessions[0]["session_id"] == "vs_test_1"
        assert created_sessions[0]["metadata_json"]["source"] == "voice_turn"
        assert [turn["role"] for turn in mirrored_turns] == ["user", "assistant"]
        assert all(turn["input_channel"] == "voice" for turn in mirrored_turns)
        assert mirrored_turns[0]["content"] == "我有点紧张"
        assert mirrored_turns[1]["content"] == "我们可以先慢一点。"
    finally:
        _clear_overrides()


def test_voice_turn_commit_duplicate_payload_is_accepted(monkeypatch) -> None:
    monkeypatch.setattr("app.main.init_db", _noop)
    monkeypatch.setattr("app.main.init_redis", _noop)
    monkeypatch.setattr("app.main.close_db", _noop)
    monkeypatch.setattr("app.main.close_redis", _noop)

    async def _get_session(**_kwargs):
        return _FakeSession(
            session_id="vs_test_dup_1",
            user_id=101,
            mode="companion",
            provider="doubao-realtime",
            match_id=None,
            status="active",
            started_at=datetime.now(UTC),
            finalized_at=None,
        )

    async def _commit_turn(**_kwargs):
        return TurnCommitResult(accepted=True, extraction_status="pending", created=False)

    async def _memory_version(**_kwargs):
        return 8

    async def _get_conversation_session(**_kwargs):
        return None

    async def _create_conversation_session(**kwargs):
        return _FakeSession(
            session_id=kwargs["session_id"],
            user_id=kwargs["user_id"],
            mode=kwargs["mode"],
            provider="canonical",
            match_id=kwargs["match_id"],
            status="active",
            started_at=datetime.now(UTC),
            finalized_at=None,
        )

    async def _append_turn(**_kwargs):
        return None

    monkeypatch.setattr("app.api.voice.voice_ledger_service.get_session", _get_session)
    monkeypatch.setattr("app.api.voice.voice_ledger_service.commit_turn", _commit_turn)
    monkeypatch.setattr("app.api.voice.voice_memory_service.get_memory_version", _memory_version)
    monkeypatch.setattr("app.api.voice.conversation_service.get_session", _get_conversation_session)
    monkeypatch.setattr("app.api.voice.conversation_service.create_session", _create_conversation_session)
    monkeypatch.setattr("app.api.voice.conversation_service.append_turn", _append_turn)

    _install_overrides()
    try:
        with TestClient(app) as client:
            resp = client.post(
                "/ha/api/v1/voice/turns",
                json={
                    "session_id": "vs_test_dup_1",
                    "turn_id": "turn_dup_1",
                    "sequence_no": 3,
                    "user_transcript_final": "我还是有点紧张",
                    "assistant_response_final": "我们可以先慢一点。",
                    "interrupted": False,
                    "started_at": "2026-04-22T10:03:00Z",
                    "ended_at": "2026-04-22T10:03:03Z",
                    "provider_meta": {"latency_ms": 90},
                },
            )
        assert resp.status_code == 200
        data = resp.json()
        assert data["accepted"] is True
        assert data["memory_version"] == 8
    finally:
        _clear_overrides()


def test_voice_turn_commit_mirror_failure_does_not_break_response(monkeypatch) -> None:
    monkeypatch.setattr("app.main.init_db", _noop)
    monkeypatch.setattr("app.main.init_redis", _noop)
    monkeypatch.setattr("app.main.close_db", _noop)
    monkeypatch.setattr("app.main.close_redis", _noop)

    async def _get_session(**_kwargs):
        return _FakeSession(
            session_id="vs_test_mirror_1",
            user_id=101,
            mode="companion",
            provider="doubao-realtime",
            match_id=None,
            status="active",
            started_at=datetime.now(UTC),
            finalized_at=None,
        )

    class _RollbackAwareDB(_DummyDB):
        def __init__(self) -> None:
            self.rollback_called = False

        async def rollback(self) -> None:
            self.rollback_called = True

    db = _RollbackAwareDB()

    async def _db_override():
        yield db

    async def _commit_turn(**_kwargs):
        return TurnCommitResult(accepted=True, extraction_status="pending", created=True)

    async def _memory_version(**kwargs):
        assert kwargs["db"].rollback_called is True
        return 10

    async def _get_conversation_session(**_kwargs):
        return None

    async def _create_conversation_session(**_kwargs):
        raise RuntimeError("mirror write failed")

    monkeypatch.setattr("app.api.voice.voice_ledger_service.get_session", _get_session)
    monkeypatch.setattr("app.api.voice.voice_ledger_service.commit_turn", _commit_turn)
    monkeypatch.setattr("app.api.voice.voice_memory_service.get_memory_version", _memory_version)
    monkeypatch.setattr("app.api.voice.conversation_service.get_session", _get_conversation_session)
    monkeypatch.setattr("app.api.voice.conversation_service.create_session", _create_conversation_session)

    _install_overrides()
    app.dependency_overrides[get_db_session] = _db_override
    try:
        with TestClient(app) as client:
            resp = client.post(
                "/ha/api/v1/voice/turns",
                json={
                    "session_id": "vs_test_mirror_1",
                    "turn_id": "turn_mirror_1",
                    "sequence_no": 4,
                    "user_transcript_final": "我想先记下来",
                    "assistant_response_final": "我在听。",
                    "interrupted": False,
                    "started_at": "2026-04-22T10:04:00Z",
                    "ended_at": "2026-04-22T10:04:03Z",
                    "provider_meta": {"latency_ms": 80},
                },
            )
        assert resp.status_code == 200
        data = resp.json()
        assert data["accepted"] is True
        assert data["memory_version"] == 10
        assert data["extraction_status"] == "pending"
        assert db.rollback_called is True
    finally:
        _clear_overrides()


def test_voice_finalize_and_get_session(monkeypatch) -> None:
    monkeypatch.setattr("app.main.init_db", _noop)
    monkeypatch.setattr("app.main.init_redis", _noop)
    monkeypatch.setattr("app.main.close_db", _noop)
    monkeypatch.setattr("app.main.close_redis", _noop)

    base_session = _FakeSession(
        session_id="vs_test_9",
        user_id=101,
        mode="companion",
        provider="doubao-realtime",
        match_id=None,
        status="active",
        started_at=datetime.now(UTC),
        finalized_at=None,
    )

    class _Turn:
        def __init__(self, turn_id: str, seq: int):
            self.turn_id = turn_id
            self.sequence_no = seq
            self.user_transcript_final = "最近有点焦虑"
            self.assistant_response_final = "我们先把节奏放慢"
            self.interrupted = False
            self.ended_at = datetime.now(UTC)
            self.extraction_status = "pending"

    pending_rows = [_Turn("turn_1", 1)]

    class _DummyDBForFinalize(_DummyDB):
        async def scalars(self, *_args, **_kwargs):
            return pending_rows

    async def _db_override():
        yield _DummyDBForFinalize()

    app.dependency_overrides[get_db_session] = _db_override
    app.dependency_overrides[get_current_user] = lambda: 101

    async def _get_session(**_kwargs):
        return base_session

    async def _finalize(**_kwargs):
        base_session.status = "finalized"
        base_session.finalized_at = datetime.now(UTC)
        return base_session

    async def _extract_for_turn(**_kwargs):
        return None

    async def _build_session_summary(**_kwargs):
        return "本次会话重点: 节奏焦虑"

    async def _refresh_summary(**_kwargs):
        return ("- 节奏偏好", 11)

    async def _bootstrap_context(**_kwargs):
        return ("- 节奏偏好", 11, "")

    async def _list_turns(**_kwargs):
        return [_Turn("turn_1", 1)]

    canonical_session = _FakeSession(
        session_id="vs_test_9",
        user_id=101,
        mode="companion",
        provider="canonical",
        match_id=None,
        status="active",
        started_at=datetime.now(UTC),
        finalized_at=None,
    )

    async def _get_conversation_session(**_kwargs):
        return canonical_session

    async def _finalize_conversation_session(**_kwargs):
        canonical_session.status = "finalized"
        canonical_session.finalized_at = datetime.now(UTC)
        return canonical_session

    monkeypatch.setattr("app.api.voice.voice_ledger_service.get_session", _get_session)
    monkeypatch.setattr("app.api.voice.voice_ledger_service.finalize_session", _finalize)
    monkeypatch.setattr("app.api.voice.voice_memory_service.extract_for_turn", _extract_for_turn)
    monkeypatch.setattr("app.api.voice.voice_memory_service.build_session_summary", _build_session_summary)
    monkeypatch.setattr("app.api.voice.voice_memory_service.refresh_summary", _refresh_summary)
    monkeypatch.setattr("app.api.voice.voice_memory_service.get_bootstrap_context", _bootstrap_context)
    monkeypatch.setattr("app.api.voice.voice_ledger_service.list_recent_turns", _list_turns)
    monkeypatch.setattr("app.api.voice.conversation_service.get_session", _get_conversation_session)
    monkeypatch.setattr("app.api.voice.conversation_service.finalize_session", _finalize_conversation_session)

    try:
        with TestClient(app) as client:
            finalize_resp = client.post(
                "/ha/api/v1/voice/session/finalize",
                json={"session_id": "vs_test_9", "reason": "user_ended"},
            )
            assert finalize_resp.status_code == 200
            assert finalize_resp.json()["status"] == "finalized"

            detail_resp = client.get("/ha/api/v1/voice/session/vs_test_9")
            assert detail_resp.status_code == 200
            detail = detail_resp.json()
            assert detail["session_id"] == "vs_test_9"
            assert detail["memory_version"] == 11
            assert len(detail["turns"]) == 1
            assert canonical_session.status == "finalized"
    finally:
        _clear_overrides()


def test_voice_turn_time_invalid(monkeypatch) -> None:
    monkeypatch.setattr("app.main.init_db", _noop)
    monkeypatch.setattr("app.main.init_redis", _noop)
    monkeypatch.setattr("app.main.close_db", _noop)
    monkeypatch.setattr("app.main.close_redis", _noop)

    async def _get_session(**_kwargs):
        return _FakeSession(
            session_id="vs_test_3",
            user_id=101,
            mode="companion",
            provider="doubao-realtime",
            match_id=None,
            status="active",
            started_at=datetime.now(UTC),
            finalized_at=None,
        )

    monkeypatch.setattr("app.api.voice.voice_ledger_service.get_session", _get_session)

    _install_overrides()
    try:
        with TestClient(app) as client:
            resp = client.post(
                "/ha/api/v1/voice/turns",
                json={
                    "session_id": "vs_test_3",
                    "turn_id": "turn_bad_time",
                    "sequence_no": 1,
                    "user_transcript_final": "你好",
                    "assistant_response_final": "你好",
                    "interrupted": False,
                    "started_at": "2026-04-22T10:01:03Z",
                    "ended_at": "2026-04-22T10:01:00Z",
                },
            )
        assert resp.status_code == 422
        assert resp.json()["detail"]["code"] == "TURN_TIME_INVALID"
    finally:
        _clear_overrides()


def test_voice_turn_payload_validation_failed(monkeypatch) -> None:
    monkeypatch.setattr("app.main.init_db", _noop)
    monkeypatch.setattr("app.main.init_redis", _noop)
    monkeypatch.setattr("app.main.close_db", _noop)
    monkeypatch.setattr("app.main.close_redis", _noop)

    _install_overrides()
    try:
        with TestClient(app) as client:
            resp = client.post(
                "/ha/api/v1/voice/turns",
                json={
                    "session_id": "vs_test_4",
                    "sequence_no": 1,
                    "user_transcript_final": "你好",
                    "started_at": "2026-04-22T10:01:00Z",
                    "ended_at": "2026-04-22T10:01:03Z",
                },
            )
        assert resp.status_code == 422
        assert resp.json()["detail"]["code"] == "REQUEST_VALIDATION_FAILED"
    finally:
        _clear_overrides()


def test_voice_bootstrap_resume_existing_session(monkeypatch) -> None:
    monkeypatch.setattr("app.main.init_db", _noop)
    monkeypatch.setattr("app.main.init_redis", _noop)
    monkeypatch.setattr("app.main.close_db", _noop)
    monkeypatch.setattr("app.main.close_redis", _noop)

    base_session = _FakeSession(
        session_id="vs_existing_1",
        user_id=101,
        mode="companion",
        provider="doubao-realtime",
        match_id=None,
        status="finalized",
        started_at=datetime.now(UTC),
        finalized_at=datetime.now(UTC),
    )

    async def _issue_session(**_kwargs):
        return ProviderSession(
            provider="doubao-realtime",
            connection_mode="client_managed_sdk",
            ws_url="wss://openspeech.bytedance.com",
            ws_uri="/api/v3/realtime/dialogue",
            api_key=None,
            app_id="test_app_id",
            app_key="test_app_key",
            access_token="test_access_token",
            resource_id="volc.speech.dialog",
            session_token=None,
            expires_at=None,
            provider_session_id=None,
            start_engine_payload={"dialog": {"extra": {"model": "1.2.1.1", "input_mod": "text"}}},
        )

    async def _get_session(**_kwargs):
        return base_session

    async def _reactivate_session(**_kwargs):
        base_session.status = "active"
        base_session.finalized_at = None
        return base_session

    async def _bootstrap_context(**_kwargs):
        return ("- 最近焦虑来自节奏不一致", 3, "")

    monkeypatch.setattr("app.api.voice.provider_session_broker.issue_session", _issue_session)
    monkeypatch.setattr("app.api.voice.voice_ledger_service.get_session", _get_session)
    monkeypatch.setattr("app.api.voice.voice_ledger_service.reactivate_session", _reactivate_session)
    monkeypatch.setattr("app.api.voice.voice_memory_service.get_bootstrap_context", _bootstrap_context)

    _install_overrides()
    try:
        with TestClient(app) as client:
            resp = client.post(
                "/ha/api/v1/voice/session/bootstrap",
                json={
                    "session_id": "vs_existing_1",
                    "mode": "companion",
                    "provider": "doubao-realtime",
                },
            )
        assert resp.status_code == 200
        data = resp.json()
        assert data["session_id"] == "vs_existing_1"
        assert base_session.status == "active"
    finally:
        _clear_overrides()


def test_voice_get_latest_session(monkeypatch) -> None:
    monkeypatch.setattr("app.main.init_db", _noop)
    monkeypatch.setattr("app.main.init_redis", _noop)
    monkeypatch.setattr("app.main.close_db", _noop)
    monkeypatch.setattr("app.main.close_redis", _noop)

    base_session = _FakeSession(
        session_id="vs_latest_1",
        user_id=101,
        mode="companion",
        provider="doubao-realtime",
        match_id=None,
        status="active",
        started_at=datetime.now(UTC),
        finalized_at=None,
    )

    class _Turn:
        def __init__(self):
            self.turn_id = "turn_1"
            self.sequence_no = 1
            self.user_transcript_final = "最近总是想很多"
            self.assistant_response_final = "我们先把最困扰你的那一件说清楚。"
            self.interrupted = False
            self.ended_at = datetime.now(UTC)

    async def _latest_session(**_kwargs):
        return base_session

    async def _list_turns(**_kwargs):
        return [_Turn()]

    async def _bootstrap_context(**_kwargs):
        return ("- 节奏偏好", 4, "")

    monkeypatch.setattr("app.api.voice.voice_ledger_service.get_latest_session", _latest_session)
    monkeypatch.setattr("app.api.voice.voice_ledger_service.list_recent_turns", _list_turns)
    monkeypatch.setattr("app.api.voice.voice_memory_service.get_bootstrap_context", _bootstrap_context)

    _install_overrides()
    try:
        with TestClient(app) as client:
            resp = client.get("/ha/api/v1/voice/session/latest?mode=companion")
        assert resp.status_code == 200
        data = resp.json()
        assert data["session_id"] == "vs_latest_1"
        assert data["turns"][0]["user_transcript_final"] == "最近总是想很多"
    finally:
        _clear_overrides()


def test_voice_text_turn_replays_existing_stable_turn(monkeypatch) -> None:
    monkeypatch.setattr("app.main.init_db", _noop)
    monkeypatch.setattr("app.main.init_redis", _noop)
    monkeypatch.setattr("app.main.close_db", _noop)
    monkeypatch.setattr("app.main.close_redis", _noop)

    session = _FakeSession(
        session_id="vs_text_replay_1",
        user_id=101,
        mode="companion",
        provider="doubao-segmented",
        match_id=None,
        status="active",
        started_at=datetime.now(UTC),
        finalized_at=None,
    )
    existing_turn = SimpleNamespace(
        turn_id="stable-text-turn-1",
        user_transcript_final="我今天有点累",
        assistant_response_final="那就先让自己慢下来。",
    )

    class _ReplayDB:
        async def scalar(self, *_args, **_kwargs):
            return existing_turn

        async def rollback(self) -> None:
            return None

    async def _get_session(**_kwargs):
        return session

    async def _mirror(**_kwargs):
        return None

    async def _memory_version(**_kwargs):
        return 6

    async def _stream_should_not_run(**_kwargs):
        raise AssertionError("重放不应再次生成 AI 回复")
        yield ""

    async def _current_user_override() -> int:
        return 101

    async def _db_override():
        yield _ReplayDB()

    monkeypatch.setattr("app.api.voice.voice_ledger_service.get_session", _get_session)
    monkeypatch.setattr("app.api.voice._mirror_voice_text_turn_to_conversation", _mirror)
    monkeypatch.setattr("app.api.voice.voice_memory_service.get_memory_version", _memory_version)
    monkeypatch.setattr(
        "app.api.voice.companion_service.stream_reply_for_history",
        _stream_should_not_run,
    )
    app.dependency_overrides[get_current_user] = _current_user_override
    app.dependency_overrides[get_db_session] = _db_override

    try:
        with TestClient(app) as client:
            resp = client.post(
                "/ha/api/v1/voice/text-turn",
                json={
                    "session_id": "vs_text_replay_1",
                    "text": "我今天有点累",
                    "turn_id": "stable-text-turn-1",
                },
            )
        assert resp.status_code == 200
        meta = _parse_sse_meta(resp.text)
        assert meta["turn_id"] == "stable-text-turn-1"
        assert meta["assistant_message"] == "那就先让自己慢下来。"
        assert meta["replayed"] is True
    finally:
        _clear_overrides()


def test_voice_text_turn_success(monkeypatch) -> None:
    monkeypatch.setattr("app.main.init_db", _noop)
    monkeypatch.setattr("app.main.init_redis", _noop)
    monkeypatch.setattr("app.main.close_db", _noop)
    monkeypatch.setattr("app.main.close_redis", _noop)

    base_session = _FakeSession(
        session_id="vs_text_1",
        user_id=101,
        mode="companion",
        provider="doubao-realtime",
        match_id=None,
        status="finalized",
        started_at=datetime.now(UTC),
        finalized_at=datetime.now(UTC),
    )

    class _Turn:
        def __init__(self, turn_id: str, seq: int, user: str, assistant: str):
            self.turn_id = turn_id
            self.sequence_no = seq
            self.user_transcript_final = user
            self.assistant_response_final = assistant
            self.interrupted = False
            self.ended_at = datetime.now(UTC)

    async def _get_session(**_kwargs):
        return base_session

    async def _reactivate_session(**_kwargs):
        base_session.status = "active"
        base_session.finalized_at = None
        return base_session

    async def _list_turns(**_kwargs):
        return [_Turn("turn_1", 1, "你好", "你好，我在。")]

    async def _stream_reply(**kwargs):
        history = kwargs["history"]
        assert history[-1]["content"] == "我今天有点累"
        yield "听起来你真的有点透支了。"

    async def _commit_turn(**_kwargs):
        return TurnCommitResult(accepted=True, extraction_status="pending", created=True)

    async def _memory_version(**_kwargs):
        return 9

    monkeypatch.setattr("app.api.voice.voice_ledger_service.get_session", _get_session)
    monkeypatch.setattr("app.api.voice.voice_ledger_service.reactivate_session", _reactivate_session)
    monkeypatch.setattr("app.api.voice.voice_ledger_service.list_recent_turns", _list_turns)
    monkeypatch.setattr("app.api.voice.companion_service.stream_reply_for_history", _stream_reply)
    monkeypatch.setattr("app.api.voice.voice_ledger_service.commit_turn", _commit_turn)
    monkeypatch.setattr("app.api.voice.voice_memory_service.get_memory_version", _memory_version)

    _install_overrides()
    try:
        with TestClient(app) as client:
            resp = client.post(
                "/ha/api/v1/voice/text-turn",
                json={"session_id": "vs_text_1", "text": "我今天有点累"},
            )
        assert resp.status_code == 200
        meta = _parse_sse_meta(resp.text)
        assert meta["session_id"] == "vs_text_1"
        assert meta["assistant_message"] == "听起来你真的有点透支了。"
        assert meta["memory_version"] == 9
        assert "turn_id" in meta
        assert base_session.status == "active"
    finally:
        _clear_overrides()


def test_voice_text_turn_onboarding_uses_onboard_chat(monkeypatch) -> None:
    monkeypatch.setattr("app.main.init_db", _noop)
    monkeypatch.setattr("app.main.init_redis", _noop)
    monkeypatch.setattr("app.main.close_db", _noop)
    monkeypatch.setattr("app.main.close_redis", _noop)

    base_session = _FakeSession(
        session_id="vs_text_onboard_1",
        user_id=101,
        mode="onboarding",
        provider="doubao-realtime",
        match_id=None,
        status="active",
        started_at=datetime.now(UTC),
        finalized_at=None,
    )

    class _Turn:
        def __init__(self, turn_id: str, seq: int, user: str, assistant: str):
            self.turn_id = turn_id
            self.sequence_no = seq
            self.user_transcript_final = user
            self.assistant_response_final = assistant
            self.interrupted = False
            self.ended_at = datetime.now(UTC)

    @dataclass
    class _OnboardSession:
        session_id: str

    async def _get_session(**_kwargs):
        return base_session

    async def _list_turns(**_kwargs):
        return [_Turn("turn_1", 1, "你好", "你好呀，我们慢慢聊")]

    async def _get_or_create_session(**_kwargs):
        return _OnboardSession(session_id="onboard_redis_1"), "开场白"

    async def _stream_chat_turn(**_kwargs):
        async def _gen():
            yield 'data: {"type": "delta", "text": "你提到节奏快"}\n\n'
            yield 'data: {"type": "delta", "text": "，我们可以慢慢梳理。"}\n\n'
            yield (
                'data: {"type": "meta", "covered_topics": ["work_identity"], '
                '"can_extract": false, "phase": "exploration", "message_count": 3}\n\n'
            )
            yield 'data: {"type": "done"}\n\n'

        return _gen()

    async def _companion_should_not_be_called(**_kwargs):
        raise AssertionError("companion reply path should not be used for onboarding mode")

    async def _commit_turn(**_kwargs):
        return TurnCommitResult(accepted=True, extraction_status="pending", created=False)

    async def _memory_version(**_kwargs):
        return 5

    monkeypatch.setattr("app.api.voice.voice_ledger_service.get_session", _get_session)
    monkeypatch.setattr("app.api.voice.voice_ledger_service.list_recent_turns", _list_turns)
    monkeypatch.setattr("app.api.voice.onboard_chat_service.get_or_create_session", _get_or_create_session)
    monkeypatch.setattr("app.api.voice.onboard_chat_service.stream_chat_turn", _stream_chat_turn)
    monkeypatch.setattr("app.api.voice.companion_service.stream_reply_for_history", _companion_should_not_be_called)
    monkeypatch.setattr("app.api.voice.voice_ledger_service.commit_turn", _commit_turn)
    monkeypatch.setattr("app.api.voice.voice_memory_service.get_memory_version", _memory_version)

    _install_overrides()
    try:
        with TestClient(app) as client:
            resp = client.post(
                "/ha/api/v1/voice/text-turn",
                json={"session_id": "vs_text_onboard_1", "text": "我最近工作节奏很快"},
            )
        assert resp.status_code == 200
        meta = _parse_sse_meta(resp.text)
        assert meta["assistant_message"] == "你提到节奏快，我们可以慢慢梳理。"
        assert meta["onboarding_meta"]["phase"] == "exploration"
        assert meta["onboarding_meta"]["covered_topics"] == ["work_identity"]
        assert meta["onboarding_meta"]["message_count"] == 3
    finally:
        _clear_overrides()


def test_voice_text_turn_listening_record_streams_reflection_reply(monkeypatch) -> None:
    monkeypatch.setattr("app.main.init_db", _noop)
    monkeypatch.setattr("app.main.init_redis", _noop)
    monkeypatch.setattr("app.main.close_db", _noop)
    monkeypatch.setattr("app.main.close_redis", _noop)

    base_session = _FakeSession(
        session_id="vs_text_listening_1",
        user_id=101,
        mode="listening_record",
        provider="doubao-realtime",
        match_id=None,
        status="active",
        started_at=datetime.now(UTC),
        finalized_at=None,
    )

    class _Turn:
        def __init__(self, turn_id: str, seq: int, user: str, assistant: str | None):
            self.turn_id = turn_id
            self.sequence_no = seq
            self.user_transcript_final = user
            self.assistant_response_final = assistant
            self.interrupted = False
            self.ended_at = datetime.now(UTC)

    committed_payloads = []
    mirrored_turns = []
    recorded_topics = []

    async def _get_session(**_kwargs):
        return base_session

    async def _list_turns(**_kwargs):
        return [_Turn("turn_1", 1, "我想记一下", None)]

    async def _companion_should_not_be_called(**_kwargs):
        raise AssertionError("companion reply path should not be used for listening_record mode")

    async def _listening_reflection(**_kwargs):
        yield "我听到你今天开会有点紧张。"
        yield "我对你的情绪状态更了解了一些。"
        yield "你愿意的话，可以再多说一点当时最难的部分。"

    async def _commit_turn(**kwargs):
        committed_payloads.append(kwargs)
        return TurnCommitResult(accepted=True, extraction_status="pending", created=True)

    async def _memory_version(**_kwargs):
        return 4

    async def _get_conversation_session(**_kwargs):
        return None

    async def _create_conversation_session(**kwargs):
        return SimpleNamespace(
            session_id=kwargs["session_id"],
            user_id=kwargs["user_id"],
            mode=kwargs["mode"],
            status="active",
        )

    async def _append_turn(**kwargs):
        mirrored_turns.append(kwargs)

    async def _record_topics(**kwargs):
        recorded_topics.append(kwargs)

    async def _get_state(**_kwargs):
        return SimpleNamespace(
            covered_topics=["work_identity"],
            can_extract=False,
            phase="listening",
            message_count=2,
        )

    monkeypatch.setattr("app.api.voice.voice_ledger_service.get_session", _get_session)
    monkeypatch.setattr("app.api.voice.voice_ledger_service.list_recent_turns", _list_turns)
    monkeypatch.setattr("app.api.voice.companion_service.stream_reply_for_history", _companion_should_not_be_called)
    monkeypatch.setattr("app.api.voice.companion_service.stream_listening_reflection", _listening_reflection)
    monkeypatch.setattr("app.api.voice.voice_ledger_service.commit_turn", _commit_turn)
    monkeypatch.setattr("app.api.voice.voice_memory_service.get_memory_version", _memory_version)
    monkeypatch.setattr("app.api.voice.conversation_service.get_session", _get_conversation_session)
    monkeypatch.setattr("app.api.voice.conversation_service.create_session", _create_conversation_session)
    monkeypatch.setattr("app.api.voice.conversation_service.append_turn", _append_turn)
    monkeypatch.setattr("app.api.voice.onboard_chat_service.record_topics_from_turn", _record_topics)
    monkeypatch.setattr("app.api.voice.onboard_chat_service.get_state", _get_state)

    _install_overrides()
    try:
        with TestClient(app) as client:
            resp = client.post(
                "/ha/api/v1/voice/text-turn",
                json={"session_id": "vs_text_listening_1", "text": "今天开会时我有点紧张"},
            )
        assert resp.status_code == 200
        meta = _parse_sse_meta(resp.text)
        assert "我对你的情绪状态更了解了一些" in meta["assistant_message"]
        assert meta["memory_version"] == 4
        assert committed_payloads[0]["assistant_response_final"]
        assert "紧张" in committed_payloads[0]["assistant_response_final"]
        assert recorded_topics and recorded_topics[0]["user_message"] == "今天开会时我有点紧张"
        assert any(t.get("role") == "assistant" for t in mirrored_turns)
    finally:
        _clear_overrides()


def test_voice_turn_commit_listening_record_tracks_topics(monkeypatch) -> None:
    monkeypatch.setattr("app.main.init_db", _noop)
    monkeypatch.setattr("app.main.init_redis", _noop)
    monkeypatch.setattr("app.main.close_db", _noop)
    monkeypatch.setattr("app.main.close_redis", _noop)

    async def _get_session(**_kwargs):
        return _FakeSession(
            session_id="vs_listening_topics_1",
            user_id=101,
            mode="listening_record",
            provider="doubao-realtime",
            match_id=None,
            status="active",
            started_at=datetime.now(UTC),
            finalized_at=None,
        )

    async def _commit_turn(**_kwargs):
        return TurnCommitResult(accepted=True, extraction_status="pending", created=False)

    async def _memory_version(**_kwargs):
        return 9

    async def _get_conversation_session(**_kwargs):
        return None

    async def _create_conversation_session(**kwargs):
        return _FakeSession(
            session_id=kwargs["session_id"],
            user_id=kwargs["user_id"],
            mode=kwargs["mode"],
            provider="canonical",
            match_id=kwargs["match_id"],
            status="active",
            started_at=datetime.now(UTC),
            finalized_at=None,
        )

    async def _append_turn(**_kwargs):
        return None

    recorded: list[dict] = []

    async def _record_topics_from_turn(**kwargs):
        recorded.append(kwargs)
        return None

    # Listening must NOT bridge into the onboarding history.
    async def _append_voice_turn(**_kwargs):
        raise AssertionError("append_voice_turn must not run for listening_record")

    monkeypatch.setattr("app.api.voice.voice_ledger_service.get_session", _get_session)
    monkeypatch.setattr("app.api.voice.voice_ledger_service.commit_turn", _commit_turn)
    monkeypatch.setattr("app.api.voice.voice_memory_service.get_memory_version", _memory_version)
    monkeypatch.setattr("app.api.voice.conversation_service.get_session", _get_conversation_session)
    monkeypatch.setattr("app.api.voice.conversation_service.create_session", _create_conversation_session)
    monkeypatch.setattr("app.api.voice.conversation_service.append_turn", _append_turn)
    monkeypatch.setattr("app.api.voice.onboard_chat_service.record_topics_from_turn", _record_topics_from_turn)
    monkeypatch.setattr("app.api.voice.onboard_chat_service.append_voice_turn", _append_voice_turn)

    _install_overrides()
    try:
        with TestClient(app) as client:
            resp = client.post(
                "/ha/api/v1/voice/turns",
                json={
                    "session_id": "vs_listening_topics_1",
                    "turn_id": "turn_l1",
                    "sequence_no": 1,
                    "user_transcript_final": "我平时做产品经理，周末喜欢爬山。",
                    "assistant_response_final": "",
                    "interrupted": False,
                    "started_at": "2026-04-22T10:01:00Z",
                    "ended_at": "2026-04-22T10:01:05Z",
                    "provider_meta": {"latency_ms": 100},
                },
            )
        assert resp.status_code == 200
        assert resp.json()["accepted"] is True
        assert len(recorded) == 1
        assert recorded[0]["user_message"] == "我平时做产品经理，周末喜欢爬山。"
    finally:
        _clear_overrides()


@pytest.mark.smoke
def test_voice_session_detail_listening_record_includes_conversation_context(monkeypatch) -> None:
    monkeypatch.setattr("app.main.init_db", _noop)
    monkeypatch.setattr("app.main.init_redis", _noop)
    monkeypatch.setattr("app.main.close_db", _noop)
    monkeypatch.setattr("app.main.close_redis", _noop)

    async def _get_session(**_kwargs):
        return _FakeSession(
            session_id="vs_listening_detail_1",
            user_id=101,
            mode="listening_record",
            provider="doubao-realtime",
            match_id=None,
            status="active",
            started_at=datetime.now(UTC),
            finalized_at=None,
        )

    async def _list_turns(**_kwargs):
        return []

    async def _bootstrap_context(**_kwargs):
        return ("- 最近在适应新节奏", 5, "")

    async def _discovery_info(**_kwargs):
        return ("- 喜欢户外运动", 1)

    async def _get_state(**_kwargs):
        return SimpleNamespace(
            session_id="onboard_listening",
            covered_topics=["work_identity", "lifestyle_values"],
            can_extract=False,
            phase="exploration",
            message_count=3,
        )

    monkeypatch.setattr("app.api.voice.voice_ledger_service.get_session", _get_session)
    monkeypatch.setattr("app.api.voice.voice_ledger_service.list_recent_turns", _list_turns)
    monkeypatch.setattr("app.api.voice.voice_memory_service.get_bootstrap_context", _bootstrap_context)
    monkeypatch.setattr("app.api.voice.voice_memory_service.get_discovery_info", _discovery_info)
    monkeypatch.setattr("app.api.voice.onboard_chat_service.get_state", _get_state)

    _install_overrides()
    try:
        with TestClient(app) as client:
            resp = client.get("/ha/api/v1/voice/session/vs_listening_detail_1")
        assert resp.status_code == 200
        data = resp.json()
        assert data["mode"] == "listening_record"
        assert data["conversation_context"]["covered_topics"] == ["work_identity", "lifestyle_values"]
        assert data["conversation_context"]["can_extract"] is False
        assert data["discovery_count"] == 1
    finally:
        _clear_overrides()


def test_voice_session_detail_listening_record_fallback_without_onboard_state(monkeypatch) -> None:
    monkeypatch.setattr("app.main.init_db", _noop)
    monkeypatch.setattr("app.main.init_redis", _noop)
    monkeypatch.setattr("app.main.close_db", _noop)
    monkeypatch.setattr("app.main.close_redis", _noop)

    async def _get_session(**_kwargs):
        return _FakeSession(
            session_id="vs_listening_detail_fallback",
            user_id=101,
            mode="listening_record",
            provider="doubao-realtime",
            match_id=None,
            status="active",
            started_at=datetime.now(UTC),
            finalized_at=None,
        )

    async def _list_turns(**_kwargs):
        return []

    async def _bootstrap_context(**_kwargs):
        return ("- 最近在适应新节奏", 5, "")

    async def _discovery_info(**_kwargs):
        return ("- 喜欢户外运动", 1)

    async def _get_state(**_kwargs):
        return None

    monkeypatch.setattr("app.api.voice.voice_ledger_service.get_session", _get_session)
    monkeypatch.setattr("app.api.voice.voice_ledger_service.list_recent_turns", _list_turns)
    monkeypatch.setattr("app.api.voice.voice_memory_service.get_bootstrap_context", _bootstrap_context)
    monkeypatch.setattr("app.api.voice.voice_memory_service.get_discovery_info", _discovery_info)
    monkeypatch.setattr("app.api.voice.onboard_chat_service.get_state", _get_state)

    _install_overrides()
    try:
        with TestClient(app) as client:
            resp = client.get("/ha/api/v1/voice/session/vs_listening_detail_fallback")
        assert resp.status_code == 200
        data = resp.json()
        assert data["mode"] == "listening_record"
        ctx = data["conversation_context"]
        assert ctx is not None
        assert ctx["session_id"] == "vs_listening_detail_fallback"
        assert ctx["covered_topics"] == []
        assert ctx["can_extract"] is False
        assert ctx["phase"] == "listening"
        assert ctx["message_count"] == 0
        assert isinstance(ctx["opening_message"], str) and ctx["opening_message"]
    finally:
        _clear_overrides()


def test_voice_bootstrap_listening_record_surfaces_existing_topics(monkeypatch) -> None:
    monkeypatch.setattr("app.main.init_db", _noop)
    monkeypatch.setattr("app.main.init_redis", _noop)
    monkeypatch.setattr("app.main.close_db", _noop)
    monkeypatch.setattr("app.main.close_redis", _noop)

    async def _issue_session(**_kwargs):
        return ProviderSession(
            provider="doubao-realtime",
            connection_mode="client_managed_sdk",
            ws_url="wss://openspeech.bytedance.com",
            ws_uri="/api/v3/realtime/dialogue",
            api_key=None,
            app_id="test_app_id",
            app_key="test_app_key",
            access_token="test_access_token",
            resource_id="volc.speech.dialog",
            session_token=None,
            expires_at=None,
            provider_session_id=None,
            start_engine_payload={
                "dialog": {"bot_name": "合拍语音助手", "extra": {"model": "1.2.1.1", "input_mod": "default"}},
                "asr": {"audio_info": {"format": "pcm", "sample_rate": 16000, "channel": 1}},
                "tts": {"audio_config": {"format": "pcm_s16le", "sample_rate": 24000, "channel": 1}},
            },
        )

    async def _create_session(**_kwargs):
        return _FakeSession(
            session_id="vs_listening_bootstrap_1",
            user_id=101,
            mode="listening_record",
            provider="doubao-realtime",
            match_id=None,
            status="active",
            started_at=datetime.now(UTC),
            finalized_at=None,
        )

    async def _bootstrap_context(**_kwargs):
        return ("- memory summary", 5, "")

    async def _get_state(**_kwargs):
        return SimpleNamespace(
            session_id="onboard_listening_bootstrap",
            covered_topics=["work_identity"],
            can_extract=False,
            phase="rapport",
            message_count=1,
        )

    # Listening bootstrap must use the read-only get_state, never get_or_create_session.
    async def _get_or_create_onboard_session(**_kwargs):
        raise AssertionError("get_or_create_session must not run for listening_record bootstrap")

    monkeypatch.setattr("app.api.voice.provider_session_broker.issue_session", _issue_session)
    monkeypatch.setattr("app.api.voice.voice_ledger_service.create_session", _create_session)
    monkeypatch.setattr("app.api.voice.voice_memory_service.get_bootstrap_context", _bootstrap_context)
    monkeypatch.setattr("app.api.voice.onboard_chat_service.get_state", _get_state)
    monkeypatch.setattr("app.api.voice.onboard_chat_service.get_or_create_session", _get_or_create_onboard_session)

    _install_overrides()
    try:
        with TestClient(app) as client:
            resp = client.post(
                "/ha/api/v1/voice/session/bootstrap",
                json={"mode": "listening_record", "provider": "doubao-realtime", "match_id": None},
            )
        assert resp.status_code == 200
        data = resp.json()
        assert data["mode"] == "listening_record"
        assert data["conversation_context"]["covered_topics"] == ["work_identity"]
        assert data["conversation_context"]["opening_message"].startswith("我在听。")
    finally:
        _clear_overrides()



def test_voice_bootstrap_companion_surfaces_topics_when_archive_incomplete(monkeypatch) -> None:
    monkeypatch.setattr("app.main.init_db", _noop)
    monkeypatch.setattr("app.main.init_redis", _noop)
    monkeypatch.setattr("app.main.close_db", _noop)
    monkeypatch.setattr("app.main.close_redis", _noop)

    async def _issue_session(**_kwargs):
        return ProviderSession(
            provider="doubao-realtime",
            connection_mode="client_managed_sdk",
            ws_url="wss://openspeech.bytedance.com",
            ws_uri="/api/v3/realtime/dialogue",
            api_key=None,
            app_id="test_app_id",
            app_key="test_app_key",
            access_token="test_access_token",
            resource_id="volc.speech.dialog",
            session_token=None,
            expires_at=None,
            provider_session_id=None,
            start_engine_payload={
                "dialog": {"bot_name": "合拍语音助手", "extra": {"model": "1.2.1.1", "input_mod": "default"}},
                "asr": {"audio_info": {"format": "pcm", "sample_rate": 16000, "channel": 1}},
                "tts": {"audio_config": {"format": "pcm_s16le", "sample_rate": 24000, "channel": 1}},
            },
        )

    async def _create_session(**_kwargs):
        return _FakeSession(
            session_id="vs_companion_archive_1",
            user_id=101,
            mode="companion",
            provider="doubao-realtime",
            match_id=None,
            status="active",
            started_at=datetime.now(UTC),
            finalized_at=None,
        )

    async def _bootstrap_context(**_kwargs):
        return ("- memory summary", 2, "")

    async def _load_stage(_db, _user_id):
        return "init"

    async def _get_state(**_kwargs):
        return SimpleNamespace(
            session_id="onboard_for_companion",
            covered_topics=["work_identity"],
            can_extract=False,
            phase="exploration",
            message_count=2,
        )

    async def _get_or_create_onboard_session(**_kwargs):
        raise AssertionError("get_or_create_session must not run for companion bootstrap")

    monkeypatch.setattr("app.api.voice.provider_session_broker.issue_session", _issue_session)
    monkeypatch.setattr("app.api.voice.voice_ledger_service.create_session", _create_session)
    monkeypatch.setattr("app.api.voice.voice_memory_service.get_bootstrap_context", _bootstrap_context)
    monkeypatch.setattr("app.api.voice._load_onboarding_stage", _load_stage)
    monkeypatch.setattr("app.api.voice.onboard_chat_service.get_state", _get_state)
    monkeypatch.setattr("app.api.voice.onboard_chat_service.get_or_create_session", _get_or_create_onboard_session)

    _install_overrides()
    try:
        with TestClient(app) as client:
            resp = client.post(
                "/ha/api/v1/voice/session/bootstrap",
                json={"mode": "companion", "provider": "doubao-realtime", "match_id": None},
            )
        assert resp.status_code == 200
        data = resp.json()
        assert data["mode"] == "companion"
        assert data["conversation_context"]["covered_topics"] == ["work_identity"]
        assert data["conversation_context"]["opening_message"] == ""
    finally:
        _clear_overrides()


def test_voice_bootstrap_companion_keeps_context_null_when_archive_complete(monkeypatch) -> None:
    monkeypatch.setattr("app.main.init_db", _noop)
    monkeypatch.setattr("app.main.init_redis", _noop)
    monkeypatch.setattr("app.main.close_db", _noop)
    monkeypatch.setattr("app.main.close_redis", _noop)

    async def _issue_session(**_kwargs):
        return ProviderSession(
            provider="doubao-realtime",
            connection_mode="client_managed_sdk",
            ws_url="wss://openspeech.bytedance.com",
            ws_uri="/api/v3/realtime/dialogue",
            api_key=None,
            app_id="test_app_id",
            app_key="test_app_key",
            access_token="test_access_token",
            resource_id="volc.speech.dialog",
            session_token=None,
            expires_at=None,
            provider_session_id=None,
            start_engine_payload={
                "dialog": {"bot_name": "合拍语音助手", "extra": {"model": "1.2.1.1", "input_mod": "default"}},
                "asr": {"audio_info": {"format": "pcm", "sample_rate": 16000, "channel": 1}},
                "tts": {"audio_config": {"format": "pcm_s16le", "sample_rate": 24000, "channel": 1}},
            },
        )

    async def _create_session(**_kwargs):
        return _FakeSession(
            session_id="vs_companion_complete_1",
            user_id=101,
            mode="companion",
            provider="doubao-realtime",
            match_id=None,
            status="active",
            started_at=datetime.now(UTC),
            finalized_at=None,
        )

    async def _bootstrap_context(**_kwargs):
        return ("- memory summary", 2, "")

    async def _load_stage(_db, _user_id):
        return "active"

    async def _get_state(**_kwargs):
        raise AssertionError("get_state must not run when archive already complete")

    monkeypatch.setattr("app.api.voice.provider_session_broker.issue_session", _issue_session)
    monkeypatch.setattr("app.api.voice.voice_ledger_service.create_session", _create_session)
    monkeypatch.setattr("app.api.voice.voice_memory_service.get_bootstrap_context", _bootstrap_context)
    monkeypatch.setattr("app.api.voice._load_onboarding_stage", _load_stage)
    monkeypatch.setattr("app.api.voice.onboard_chat_service.get_state", _get_state)

    _install_overrides()
    try:
        with TestClient(app) as client:
            resp = client.post(
                "/ha/api/v1/voice/session/bootstrap",
                json={"mode": "companion", "provider": "doubao-realtime", "match_id": None},
            )
        assert resp.status_code == 200
        data = resp.json()
        assert data["mode"] == "companion"
        assert data["conversation_context"] is None
    finally:
        _clear_overrides()
