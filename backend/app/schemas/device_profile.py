from datetime import datetime

from pydantic import BaseModel, Field


class DeviceConsents(BaseModel):
    calendar: bool = False
    sms: bool = False
    contacts: bool = False
    files: bool = False
    photos: bool = False
    app_usage: bool = False


class DeviceCalendarSummary(BaseModel):
    event_count: int = Field(default=0, ge=0, le=1_000_000)
    busy_days: int = Field(default=0, ge=0, le=10_000)
    sample_titles: list[str] = Field(default_factory=list, max_length=20)


class DeviceSmsSummary(BaseModel):
    message_count: int = Field(default=0, ge=0, le=10_000_000)
    sender_count: int = Field(default=0, ge=0, le=1_000_000)
    frequent_keywords: list[str] = Field(default_factory=list, max_length=30)


class DeviceContactsSummary(BaseModel):
    contact_count: int = Field(default=0, ge=0, le=1_000_000)
    self_name: str | None = Field(default=None, max_length=40)
    self_address: str | None = Field(default=None, max_length=200)


class DeviceFilesSummary(BaseModel):
    file_count: int = Field(default=0, ge=0, le=10_000_000)
    file_types: list[str] = Field(default_factory=list, max_length=30)
    sample_names: list[str] = Field(default_factory=list, max_length=30)


class DevicePhotosSummary(BaseModel):
    photo_count: int = Field(default=0, ge=0, le=10_000_000)
    video_count: int = Field(default=0, ge=0, le=10_000_000)
    earliest: str | None = Field(default=None, max_length=40)
    latest: str | None = Field(default=None, max_length=40)
    top_locations: list[str] = Field(default_factory=list, max_length=20)


class DeviceAppUsageItem(BaseModel):
    app_name: str = Field(min_length=1, max_length=80)
    minutes: int = Field(ge=0, le=1_000_000)


class DeviceProfilePutRequest(BaseModel):
    consents: DeviceConsents = Field(default_factory=DeviceConsents)
    name: str | None = Field(default=None, max_length=40)
    home_address: str | None = Field(default=None, max_length=200)
    platform: str | None = Field(default=None, max_length=20)
    calendar: DeviceCalendarSummary | None = None
    sms: DeviceSmsSummary | None = None
    contacts: DeviceContactsSummary | None = None
    files: DeviceFilesSummary | None = None
    photos: DevicePhotosSummary | None = None
    app_usage: list[DeviceAppUsageItem] = Field(default_factory=list, max_length=200)


class DeviceProfileResponse(BaseModel):
    user_id: int
    consents: dict[str, bool]
    facts: dict
    profile_text: str
    generated_at: datetime | None = None
    updated_at: datetime | None = None


class DeviceProfileGetResponse(BaseModel):
    profile: DeviceProfileResponse | None = None
