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


class WxPhoneRequest(BaseModel):
    """Body from Mini Program button open-type=getPhoneNumber (code)."""

    code: str = Field(min_length=1, description="Phone number code from getPhoneNumber")


class WxPhoneResponse(BaseModel):
    user_id: int
    phone_bound: bool
    phone_masked: str | None = None
