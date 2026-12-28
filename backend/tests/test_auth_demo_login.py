"""Demo persona allowlist (101–115) was removed (HX-19)."""

import pytest

from app.config import get_settings
from app.services import auth_service


@pytest.fixture(autouse=True)
def _clear_settings_cache():
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


def test_no_demo_allowlist_helpers() -> None:
    assert not hasattr(auth_service, "_parse_demo_user_id")
    assert not hasattr(auth_service, "_demo_login_enabled")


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


@pytest.mark.asyncio
async def test_digit_code_goes_to_wechat_when_creds_set(monkeypatch) -> None:
    """Numeric codes like 101 no longer bypass WeChat when credentials exist."""
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("JWT_SECRET", "test-jwt-secret-not-default")
    monkeypatch.setenv("ADMIN_REVIEW_KEY", "test-admin-key-not-default")
    monkeypatch.setenv("ALLOW_DEMO_LOGIN", "true")
    monkeypatch.setenv("WECHAT_APP_ID", "wx_test_app_id")
    monkeypatch.setenv("WECHAT_APP_SECRET", "wx_test_secret")
    get_settings.cache_clear()

    called = {"n": 0}

    class _Resp:
        def raise_for_status(self) -> None:
            return None

        def json(self) -> dict:
            return {"openid": "wx_real_openid", "errcode": 0}

    class _Client:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return None

        async def get(self, url, params=None):
            called["n"] += 1
            assert params is not None
            assert params["js_code"] == "101"
            return _Resp()

    monkeypatch.setattr(auth_service.httpx, "AsyncClient", _Client)

    openid, mode = await auth_service._exchange_code_for_openid("101")
    assert called["n"] == 1
    assert openid == "wx_real_openid"
    assert mode == "wechat"
