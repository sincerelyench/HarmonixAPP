"""Demo wx_login allowlist (101–115) must work even when WECHAT_* is set."""

from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest

from app.config import get_settings
from app.services import auth_service


@pytest.fixture(autouse=True)
def _clear_settings_cache():
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


def test_parse_demo_user_id_allowlist() -> None:
    assert auth_service._parse_demo_user_id("101") == 101
    assert auth_service._parse_demo_user_id("demo_105") == 105
    assert auth_service._parse_demo_user_id("115") == 115
    assert auth_service._parse_demo_user_id("100") is None
    assert auth_service._parse_demo_user_id("116") is None
    assert auth_service._parse_demo_user_id("not-a-code") is None


def test_demo_login_enabled_non_production(monkeypatch) -> None:
    monkeypatch.setenv("APP_ENV", "development")
    monkeypatch.setenv("ALLOW_DEMO_LOGIN", "false")
    get_settings.cache_clear()
    assert auth_service._demo_login_enabled() is True


def test_demo_login_requires_flag_in_production(monkeypatch) -> None:
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("JWT_SECRET", "test-jwt-secret-not-default")
    monkeypatch.setenv("ADMIN_REVIEW_KEY", "test-admin-key-not-default")
    monkeypatch.setenv("ALLOW_DEMO_LOGIN", "false")
    get_settings.cache_clear()
    assert auth_service._demo_login_enabled() is False

    monkeypatch.setenv("ALLOW_DEMO_LOGIN", "true")
    get_settings.cache_clear()
    assert auth_service._demo_login_enabled() is True


@pytest.mark.asyncio
async def test_wx_login_demo_bypass_skips_wechat_when_creds_set(monkeypatch) -> None:
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("JWT_SECRET", "test-jwt-secret-not-default")
    monkeypatch.setenv("ADMIN_REVIEW_KEY", "test-admin-key-not-default")
    monkeypatch.setenv("ALLOW_DEMO_LOGIN", "true")
    monkeypatch.setenv("WECHAT_APP_ID", "wx_test_app_id")
    monkeypatch.setenv("WECHAT_APP_SECRET", "wx_test_secret")
    get_settings.cache_clear()

    async def _should_not_call_wechat(_code: str) -> str:
        raise AssertionError("WeChat jscode2session must not run for allowlisted demo codes")

    monkeypatch.setattr(auth_service, "_exchange_code_for_openid", _should_not_call_wechat)

    demo_user = SimpleNamespace(id=101, openid="101")
    db = AsyncMock()
    db.scalar = AsyncMock(return_value=demo_user)

    token, user_id, is_new, identity_mode = await auth_service.wx_login(code="101", db=db)
    assert user_id == 101
    assert is_new is False
    assert identity_mode == "dev_openid"
    assert auth_service.decode_jwt(token) == 101
    db.scalar.assert_awaited()


@pytest.mark.asyncio
async def test_missing_wechat_creds_keeps_code_as_openid(monkeypatch) -> None:
    """Without WECHAT_*, the code string is the user key and must be reused."""
    monkeypatch.setenv("WECHAT_APP_ID", "")
    monkeypatch.setenv("WECHAT_APP_SECRET", "")
    get_settings.cache_clear()

    openid, mode = await auth_service._exchange_code_for_openid("device-openid-keep")
    assert openid == "device-openid-keep"
    assert mode == "dev_openid"

    other, other_mode = await auth_service._exchange_code_for_openid("another-code")
    assert other == "another-code"
    assert other != openid
    assert other_mode == "dev_openid"
