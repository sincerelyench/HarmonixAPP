from typing import Literal

from pydantic import BaseModel, Field


class WxLoginRequest(BaseModel):
    """Body sent by the Mini Program after wx.login() returns a one-time code."""

    code: str = Field(min_length=1, description="One-time code from wx.login()")


class WxLoginResponse(BaseModel):
    """Returned to the Mini Program on successful login/registration."""

    access_token: str
    token_type: str = "bearer"
    user_id: int
    is_new_user: bool
    # wechat: openid comes from jscode2session (stable across wx.login codes).
    # dev_openid: `code` itself is the user key; clients must resend the same code.
    identity_mode: Literal["wechat", "dev_openid"] = "dev_openid"


class WxPhoneRequest(BaseModel):
    """Body from Mini Program button open-type=getPhoneNumber (code)."""

    code: str = Field(min_length=1, description="Phone number code from getPhoneNumber")


class WxPhoneResponse(BaseModel):
    user_id: int
    phone_bound: bool
    phone_masked: str | None = None
