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

Development fallback:
If WECHAT_APP_ID is empty (local dev without WeChat credentials), the service
accepts a pre-hashed openid directly as `code` — skip the remote call.
This lets the seed demo script and local frontend work without real WeChat creds.
"""

import logging
from datetime import UTC, datetime, timedelta

import httpx
import jwt
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.models.user import User

logger = logging.getLogger(__name__)

_WX_SESSION_URL = "https://api.weixin.qq.com/sns/jscode2session"


async def _exchange_code_for_openid(code: str) -> str:
    """Call WeChat jscode2session and return the openid.

    Raises ValueError if WeChat returns an error code.
    """
    settings = get_settings()

    # Dev bypass: if no app credentials are configured, treat `code` as a raw
    # openid so local development works without real WeChat keys.
    if not settings.wechat_app_id or not settings.wechat_app_secret:
        logger.warning(
            "auth.wechat_creds_missing — using code as raw openid (dev mode only)"
        )
        return code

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

    openid: str = data["openid"]
    logger.info("auth.wechat_openid_received openid_prefix=%s", openid[:6])
    return openid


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


async def wx_login(code: str, db: AsyncSession) -> tuple[str, int, bool]:
    """Full WeChat login flow.

    Returns (access_token, user_id, is_new_user).
    Raises ValueError on WeChat API errors.
    """
    openid = await _exchange_code_for_openid(code)
    user, is_new = await _upsert_user_by_openid(openid, db)
    token = _issue_jwt(user.id)
    logger.info(
        "auth.login_complete user_id=%s is_new=%s", user.id, is_new
    )
    return token, user.id, is_new
