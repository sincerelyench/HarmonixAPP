import logging

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.database import get_db_session
from app.schemas.auth import WxLoginRequest, WxLoginResponse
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

    In development (WECHAT_APP_ID not set), `code` is treated as a raw
    openid string — useful for seeding and manual testing.
    """
    try:
        access_token, user_id, is_new_user = await auth_service.wx_login(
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
    )
