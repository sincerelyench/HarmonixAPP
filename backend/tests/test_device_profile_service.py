from __future__ import annotations

from app.schemas.device_profile import (
    DeviceAppUsageItem,
    DeviceCalendarSummary,
    DeviceConsents,
    DeviceContactsSummary,
    DeviceProfilePutRequest,
    DeviceSmsSummary,
)
from app.services.device_profile_service import (
    compose_device_profile_text,
    normalize_payload,
)


def test_portrait_keeps_only_consented_sources() -> None:
    payload = DeviceProfilePutRequest(
        consents=DeviceConsents(calendar=False, sms=False, contacts=False, app_usage=True),
        name="张三",
        home_address="北京市朝阳区",
        platform="Android",
        calendar=DeviceCalendarSummary(
            event_count=9, busy_days=4, sample_titles=["周会"]
        ),
        sms=DeviceSmsSummary(
            message_count=50, sender_count=5, frequent_keywords=["快递"]
        ),
        app_usage=[
            DeviceAppUsageItem(app_name="地图", minutes=30),
            DeviceAppUsageItem(app_name="微信", minutes=120),
        ],
    )
    consents, facts = normalize_payload(payload)

    assert consents["calendar"] is False
    assert consents["app_usage"] is True
    assert "calendar" not in facts
    assert "sms" not in facts
    assert facts["name"] == "张三"
    assert facts["home_address"] == "北京市朝阳区"
    assert [row["app_name"] for row in facts["app_usage"]] == ["微信", "地图"]


def test_contacts_self_card_only_used_with_consent() -> None:
    contacts = DeviceContactsSummary(
        contact_count=12, self_name="李四", self_address="上海市浦东新区"
    )
    without_consent = DeviceProfilePutRequest(contacts=contacts)
    _, facts_without = normalize_payload(without_consent)
    assert "contacts" not in facts_without
    assert "name" not in facts_without

    with_consent = DeviceProfilePutRequest(
        consents=DeviceConsents(contacts=True), contacts=contacts
    )
    _, facts_with = normalize_payload(with_consent)
    assert facts_with["name"] == "李四"
    assert facts_with["home_address"] == "上海市浦东新区"


def test_portrait_is_thousands_of_chars_and_lists_app_usage() -> None:
    payload = DeviceProfilePutRequest(
        consents=DeviceConsents(app_usage=True, calendar=True),
        name="王五",
        home_address="杭州市西湖区",
        platform="Android",
        app_usage=[
            DeviceAppUsageItem(app_name="微信", minutes=320),
            DeviceAppUsageItem(app_name="哔哩哔哩", minutes=95),
        ],
    )
    consents, facts = normalize_payload(payload)
    text = compose_device_profile_text(consents, facts)

    assert len(text) >= 2000
    assert "王五" in text
    assert "杭州市西湖区" in text
    assert "微信：320 分钟" in text
    assert "哔哩哔哩：95 分钟" in text
    assert "短信未授权或当前平台不支持读取" in text


def test_portrait_handles_empty_payload() -> None:
    consents, facts = normalize_payload(DeviceProfilePutRequest(platform="iOS"))
    text = compose_device_profile_text(consents, facts)
    assert len(text) >= 2000
    assert "未提供姓名" in text
    assert "iOS 没有读取短信的系统接口" in text
