"""
Auth service: WeChat Mini Program login flow.

Flow:
1. Mini Program calls wx.login() → receives a one-time `code`.
2. Mini Program POSTs `code` to our backend POST /auth/wx_login.
3. Backend calls WeChat jscode2session API with code + app credentials.
4. WeChat returns `openid` (stable per-user-per-app identifier).
5. We upsert a user row keyed on openid (create on first login).
6. We issue a signed JWT containing user_id; Mini Program stores it.
7. All subsequent requests carry the JWT in Authorization: Bearer <token>.

Development / demo fallbacks:
- If WECHAT_APP_ID is empty, `code` is treated as a raw openid (local/dev).
- Allowlisted demo codes ``101``…``115`` (or ``demo_101``…) skip WeChat when
  ``APP_ENV != production`` or ``ALLOW_DEMO_LOGIN=true``, even if WECHAT_* is
  set — so /ha web + iOS Debug quick-switch keep working after prod WeChat
  credentials are configured. Random codes never get this bypass.
"""

import logging
import re
from datetime import UTC, datetime, timedelta
from typing import Literal

import httpx
import jwt
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.models.user import User

logger = logging.getLogger(__name__)

_WX_SESSION_URL = "https://api.weixin.qq.com/sns/jscode2session"
_WX_TOKEN_URL = "https://api.weixin.qq.com/cgi-bin/token"
_WX_PHONE_URL = "https://api.weixin.qq.com/wxa/business/getuserphonenumber"

# Seeded demo personas (seed_demo.py openid == str(id)); web/iOS quick-switch.
_DEMO_USER_ID_MIN = 101
_DEMO_USER_ID_MAX = 115
_DEMO_CODE_RE = re.compile(r"^(?:demo_)?(\d{3,})$")


def _parse_demo_user_id(code: str) -> int | None:
    """Return allowlisted demo user id if `code` is a demo login token."""
    match = _DEMO_CODE_RE.match(code.strip())
    if not match:
        return None
    user_id = int(match.group(1))
    if _DEMO_USER_ID_MIN <= user_id <= _DEMO_USER_ID_MAX:
        return user_id
    return None


def _demo_login_enabled() -> bool:
    """Demo allowlist bypass: non-production always; production needs flag."""
    settings = get_settings()
    if settings.app_env != "production":
        return True
    return bool(settings.allow_demo_login)


async def _exchange_code_for_openid(
    code: str,
) -> tuple[str, Literal["wechat", "dev_openid"]]:
    """Resolve `(openid, identity_mode)`.

    `identity_mode` is ``wechat`` only after jscode2session. Otherwise it is
    ``dev_openid``: the `code` string itself is the stable user key. A new
    string creates a new user. Callers must reuse the same code across
    launches when WeChat credentials are absent.

    Raises ValueError if WeChat returns an error code.
    """
    settings = get_settings()

    demo_uid = _parse_demo_user_id(code)
    if demo_uid is not None and _demo_login_enabled():
        # Seed openids are the digit string itself ("101"…); keep that contract.
        openid = str(demo_uid)
        logger.info(
            "auth.demo_login_bypass user_id=%s (WECHAT creds present=%s)",
            demo_uid,
            bool(settings.wechat_app_id and settings.wechat_app_secret),
        )
        return openid, "dev_openid"

    # Dev bypass: if no app credentials are configured, treat `code` as a raw
    # openid so local development works without real WeChat keys.
    # This is NOT safe for wx.login() codes — those change every call.
    if not settings.wechat_app_id or not settings.wechat_app_secret:
        logger.warning(
            "auth.wechat_creds_missing — using code as raw openid (dev mode only)"
        )
        return code, "dev_openid"

    params = {
        "appid": settings.wechat_app_id,
        "secret": settings.wechat_app_secret,
        "js_code": code,
        "grant_type": "authorization_code",
    }

    async with httpx.AsyncClient(timeout=10.0) as client:
        resp = await client.get(_WX_SESSION_URL, params=params)

    resp.raise_for_status()
    data = resp.json()

    if "errcode" in data and data["errcode"] != 0:
        logger.warning(
            "auth.wechat_jscode2session_error errcode=%s errmsg=%s",
            data.get("errcode"),
            data.get("errmsg"),
        )
        raise ValueError(
            f"WeChat login failed: {data.get('errmsg', 'unknown error')} "
            f"(errcode={data.get('errcode')})"
        )

    openid = str(data["openid"])
    logger.info("auth.wechat_openid_received openid_prefix=%s", openid[:6])
    return openid, "wechat"


async def _upsert_user_by_openid(
    openid: str, db: AsyncSession
) -> tuple[User, bool]:
    """Find or create a user row for this openid.

    Returns (user, is_new_user).
    """
    now = datetime.now(UTC)

    result = await db.execute(select(User).where(User.openid == openid))
    user = result.scalars().first()

    if user is not None:
        return user, False

    user = User(
        openid=openid,
        onboarding_stage="init",
        created_at=now,
        updated_at=now,
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)

    logger.info("auth.new_user_created user_id=%s", user.id)
    return user, True


def _issue_jwt(user_id: int) -> str:
    """Issue a signed JWT for user_id."""
    settings = get_settings()
    now = datetime.now(UTC)
    payload = {
        "sub": str(user_id),
        "iat": now,
        "exp": now + timedelta(seconds=settings.jwt_expire_seconds),
    }
    return jwt.encode(payload, settings.jwt_secret, algorithm=settings.jwt_algorithm)


def decode_jwt(token: str) -> int:
    """Decode a JWT and return user_id.

    Raises jwt.PyJWTError on any validation failure.
    """
    settings = get_settings()
    payload = jwt.decode(
        token, settings.jwt_secret, algorithms=[settings.jwt_algorithm]
    )
    return int(payload["sub"])


async def wx_login(
    code: str, db: AsyncSession
) -> tuple[str, int, bool, Literal["wechat", "dev_openid"]]:
    """Full WeChat login flow.

    Returns (access_token, user_id, is_new_user, identity_mode).
    ``identity_mode`` is ``wechat`` or ``dev_openid``.
    Raises ValueError on WeChat API errors.
    """
    demo_uid = _parse_demo_user_id(code)
    if demo_uid is not None and _demo_login_enabled():
        # Prefer the seeded row by primary key so quick-switch always hits
        # personas 101–115 even if openid was renamed during a re-seed edge case.
        user = await db.scalar(select(User).where(User.id == demo_uid))
        if user is None:
            openid = str(demo_uid)
            user = await db.scalar(select(User).where(User.openid == openid))
        if user is None:
            raise ValueError(
                f"Demo user {demo_uid} is not seeded; run backend/scripts/seed_demo.py"
            )
        token = _issue_jwt(user.id)
        logger.info("auth.demo_login_complete user_id=%s", user.id)
        return token, user.id, False, "dev_openid"

    openid, identity_mode = await _exchange_code_for_openid(code)
    user, is_new = await _upsert_user_by_openid(openid, db)
    token = _issue_jwt(user.id)
    logger.info(
        "auth.login_complete user_id=%s is_new=%s identity_mode=%s",
        user.id,
        is_new,
        identity_mode,
    )
    return token, user.id, is_new, identity_mode


def _mask_phone(phone: str) -> str:
    digits = "".join(c for c in phone if c.isdigit())
    if len(digits) < 7:
        return "***"
    return f"{digits[:3]}****{digits[-4:]}"


async def _get_wechat_access_token() -> str:
    settings = get_settings()
    if not settings.wechat_app_id or not settings.wechat_app_secret:
        raise ValueError("WeChat credentials not configured")
    params = {
        "grant_type": "client_credential",
        "appid": settings.wechat_app_id,
        "secret": settings.wechat_app_secret,
    }
    async with httpx.AsyncClient(timeout=10.0) as client:
        resp = await client.get(_WX_TOKEN_URL, params=params)
    resp.raise_for_status()
    data = resp.json()
    if "access_token" not in data:
        raise ValueError(
            f"WeChat token failed: {data.get('errmsg', 'unknown')} "
            f"(errcode={data.get('errcode')})"
        )
    return str(data["access_token"])


async def bind_wx_phone(
    *, user_id: int, code: str, db: AsyncSession
) -> tuple[bool, str | None]:
    """Exchange getPhoneNumber code for a phone number and persist on the user.

    Dev mode (no WECHAT_*): treats `code` as a raw phone string for local testing.
    Returns (phone_bound, phone_masked).
    """
    settings = get_settings()
    user = await db.scalar(select(User).where(User.id == user_id))
    if user is None:
        raise ValueError("User not found")

    if not settings.wechat_app_id or not settings.wechat_app_secret:
        phone = code.strip()
        if len(phone) < 5:
            raise ValueError("Invalid phone code in development mode")
        user.phone = phone
        user.updated_at = datetime.now(UTC)
        await db.commit()
        return True, _mask_phone(phone)

    access_token = await _get_wechat_access_token()
    async with httpx.AsyncClient(timeout=10.0) as client:
        resp = await client.post(
            f"{_WX_PHONE_URL}?access_token={access_token}",
            json={"code": code},
        )
    resp.raise_for_status()
    data = resp.json()
    if data.get("errcode", 0) not in (0, None):
        raise ValueError(
            f"WeChat phone bind failed: {data.get('errmsg', 'unknown')} "
            f"(errcode={data.get('errcode')})"
        )
    info = data.get("phone_info") or {}
    phone = str(info.get("purePhoneNumber") or info.get("phoneNumber") or "").strip()
    if not phone:
        raise ValueError("WeChat did not return a phone number")

    user.phone = phone
    user.updated_at = datetime.now(UTC)
    await db.commit()
    return True, _mask_phone(phone)
