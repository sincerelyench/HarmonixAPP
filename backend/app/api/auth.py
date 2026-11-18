import logging
from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db.database import get_db_session
from app.schemas.auth import (
    WxLoginRequest,
    WxLoginResponse,
    WxPhoneRequest,
    WxPhoneResponse,
)
from app.services import auth_service
from app.utils.errors import raise_http_error

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/wx_login", response_model=WxLoginResponse)
async def wx_login(
    payload: WxLoginRequest,
    db: AsyncSession = Depends(get_db_session),
) -> WxLoginResponse:
    """Exchange a WeChat login code for a signed JWT session token.

    The Mini Program calls wx.login() to get a one-time `code`, then POSTs
    it here.  The backend exchanges the code for a stable `openid` via the
    WeChat jscode2session API, upserts a user record, and returns a JWT the
    client should store and send as `Authorization: Bearer <token>` on all
    subsequent requests.

    Dev / demo: when WECHAT_* is unset, `code` is the openid (`identity_mode=
    dev_openid`). A different code is a different user — clients must reuse one
    stable code (or an existing JWT) instead of a fresh wx.login() code.
    Allowlisted demo codes ``101``…``115`` (or ``demo_101``) also work when
    ``APP_ENV != production`` or ``ALLOW_DEMO_LOGIN=true``, even if WECHAT_*
    is configured — used by /ha web and iOS Debug quick-switch.
    """
    try:
        access_token, user_id, is_new_user, identity_mode = await auth_service.wx_login(
            code=payload.code,
            db=db,
        )
    except ValueError as exc:
        raise_http_error(
            status_code=400,
            code="WX_LOGIN_FAILED",
            message=str(exc),
        )

    return WxLoginResponse(
        access_token=access_token,
        user_id=user_id,
        is_new_user=is_new_user,
        identity_mode=identity_mode,
    )


@router.post("/wx_phone", response_model=WxPhoneResponse)
async def wx_phone(
    payload: WxPhoneRequest,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> WxPhoneResponse:
    """Bind WeChat phone number from `getPhoneNumber` button code.

    Requires an authenticated session. Optional for shipping; call after login
    when the user grants the phone capability.
    """
    try:
        bound, masked = await auth_service.bind_wx_phone(
            user_id=current_user_id,
            code=payload.code,
            db=db,
        )
    except ValueError as exc:
        raise_http_error(
            status_code=400,
            code="WX_PHONE_FAILED",
            message=str(exc),
        )
    return WxPhoneResponse(
        user_id=current_user_id,
        phone_bound=bound,
        phone_masked=masked,
    )
