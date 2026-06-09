from __future__ import annotations

from types import SimpleNamespace

from app.schemas.user import UserTraitItem
from app.services.match_engine import _build_candidate_profile


def _user(**kwargs):
    base = dict(
        id=2,
        nickname="小航",
        age=28,
        occupation="产品经理",
        location="上海",
        avatar_url="https://cdn/x.jpg",
        verification_status="verified",
    )
    base.update(kwargs)
    return SimpleNamespace(**base)


def _prefs(**kwargs):
    base = dict(
        min_age=25,
        max_age=32,
        preferred_locations=["上海", "杭州"],
        priority_tags=["稳定", "幽默"],
        dealbreakers=["吸烟"],
    )
    base.update(kwargs)
    return SimpleNamespace(**base)


def test_profile_none_candidate_returns_empty_defaults():
    profile = _build_candidate_profile(
        viewer_location="上海", prefs=_prefs(), candidate=None, candidate_traits=[]
    )
    assert profile.nickname is None
    assert profile.verification_status == "unverified"
    assert profile.matched_preferences == []
    assert profile.risk_flags == []


def test_profile_matches_age_location_and_priority_tags():
    traits = [
        UserTraitItem(trait_key="性格", trait_value=None, trait_text="幽默又稳定", confidence=0.9),
    ]
    profile = _build_candidate_profile(
        viewer_location="上海", prefs=_prefs(), candidate=_user(), candidate_traits=traits
    )
    assert profile.nickname == "小航"
    assert profile.age == 28
    assert profile.occupation == "产品经理"
    assert profile.photo_url == "https://cdn/x.jpg"
    assert profile.distance_label == "同城"
    assert "年龄符合预期" in profile.matched_preferences
    assert any("上海" in m for m in profile.matched_preferences)
    assert any("稳定" in m for m in profile.matched_preferences)
    assert any("幽默" in m for m in profile.matched_preferences)
    assert profile.risk_flags == []


def test_profile_flags_risks_for_age_location_dealbreaker_and_unverified():
    traits = [
        UserTraitItem(trait_key="习惯", trait_value=None, trait_text="偶尔吸烟", confidence=0.8),
    ]
    candidate = _user(age=40, location="广州", verification_status="unverified")
    profile = _build_candidate_profile(
        viewer_location="上海", prefs=_prefs(), candidate=candidate, candidate_traits=traits
    )
    assert profile.distance_label == "异地"
    assert any("年龄高于" in r for r in profile.risk_flags)
    assert any("偏好范围" in r for r in profile.risk_flags)
    assert any("排雷项" in r and "吸烟" in r for r in profile.risk_flags)
    assert any("未完成认证" in r for r in profile.risk_flags)


def test_profile_without_prefs_only_reports_verification():
    profile = _build_candidate_profile(
        viewer_location=None,
        prefs=None,
        candidate=_user(verification_status="unverified"),
        candidate_traits=[],
    )
    assert profile.matched_preferences == []
    assert profile.risk_flags == ["对方资料未完成认证"]
    assert profile.distance_label is None
