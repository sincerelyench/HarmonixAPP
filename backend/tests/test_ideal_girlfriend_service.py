"""Unit tests for ideal girlfriend portrait-grounded personality."""

from __future__ import annotations

from app.schemas.ideal_girlfriend import (
    IdealGirlfriendPortraitGrounding,
    IdealGirlfriendProfileResponse,
)
from app.services.ideal_girlfriend_service import (
    _system_prompt_from_profile,
    derive_suggestions_from_portrait,
    portrait_has_personality_source,
    profile_is_ready,
)


def test_derive_suggestions_from_portrait_prefers_ideal_and_priorities() -> None:
    portrait = IdealGirlfriendPortraitGrounding(
        self_profile=["表达直接", "重视安全感"],
        ideal_partner_profile=["情绪稳定", "愿意沟通", "有耐心"],
        relationship_priorities=["长期承诺", "同城优先"],
        trait_highlights=["沟通风格：direct", "爱的语言：words"],
        source="derived",
    )
    tags, text, desc = derive_suggestions_from_portrait(portrait)
    assert "情绪稳定" in tags
    assert "愿意沟通" in tags
    assert "长期承诺" not in tags  # priorities annotate text, not primary tags
    assert "理想对象画像" in text
    assert "婚恋优先级" in text
    assert "自我画像" in text
    assert "理想对象画像" in desc or "情绪稳定" in desc
    assert "情绪稳定" in desc


def test_derive_suggestions_empty_portrait() -> None:
    tags, text, desc = derive_suggestions_from_portrait(IdealGirlfriendPortraitGrounding())
    assert tags == []
    assert text == ""
    assert desc == ""


def test_profile_is_ready_requires_portrait_and_description() -> None:
    portrait = IdealGirlfriendPortraitGrounding(
        ideal_partner_profile=["情绪稳定"],
        relationship_priorities=["长期承诺"],
    )
    suggested_tags, suggested_text, suggested_desc = derive_suggestions_from_portrait(portrait)

    assert not profile_is_ready(
        description="",
        personality_tags=[],
        personality_text="",
        portrait=IdealGirlfriendPortraitGrounding(),
    )
    assert not profile_is_ready(
        description="短",
        personality_tags=suggested_tags,
        personality_text=suggested_text,
        portrait=portrait,
        suggested_description=suggested_desc,
        suggested_personality_tags=suggested_tags,
        suggested_personality_text=suggested_text,
    )
    assert profile_is_ready(
        description="",
        personality_tags=[],
        personality_text="",
        portrait=portrait,
        suggested_description=suggested_desc,
        suggested_personality_tags=suggested_tags,
        suggested_personality_text=suggested_text,
    )
    assert profile_is_ready(
        description="温柔体贴爱旅行的人",
        personality_tags=suggested_tags,
        personality_text="",
        portrait=portrait,
        suggested_description=suggested_desc,
        suggested_personality_tags=suggested_tags,
        suggested_personality_text=suggested_text,
    )


def test_portrait_has_personality_source() -> None:
    assert not portrait_has_personality_source(IdealGirlfriendPortraitGrounding())
    assert not portrait_has_personality_source(
        IdealGirlfriendPortraitGrounding(self_profile=["表达直接"])
    )
    assert portrait_has_personality_source(
        IdealGirlfriendPortraitGrounding(ideal_partner_profile=["情绪稳定"])
    )
    # Priorities / self+traits alone are insufficient without ideal_partner_profile.
    assert not portrait_has_personality_source(
        IdealGirlfriendPortraitGrounding(relationship_priorities=["长期承诺"])
    )
    assert not portrait_has_personality_source(
        IdealGirlfriendPortraitGrounding(
            self_profile=["表达直接"],
            trait_highlights=["沟通风格：direct"],
        )
    )


def test_system_prompt_includes_portrait_grounding() -> None:
    portrait = IdealGirlfriendPortraitGrounding(
        self_profile=["表达直接"],
        ideal_partner_profile=["情绪稳定", "愿意沟通"],
        relationship_priorities=["长期承诺"],
        trait_highlights=["爱的语言：words"],
    )
    tags, text, desc = derive_suggestions_from_portrait(portrait)
    profile = IdealGirlfriendProfileResponse(
        user_id=101,
        description="温和有主见的伴侣",
        personality_tags=tags,
        personality_text=text,
        ready=True,
        portrait=portrait,
        suggested_personality_tags=tags,
        suggested_personality_text=text,
        suggested_description=desc,
        effective_personality_tags=tags,
        effective_personality_text=text,
        effective_description="温和有主见的伴侣",
        personality_from_portrait=True,
    )
    prompt = _system_prompt_from_profile(profile, gender="male")
    assert "性格来源" in prompt
    assert "理想对象画像" in prompt
    assert "婚恋优先级" in prompt
    assert "自我画像" in prompt
    assert "表达直接" in prompt
    assert "情绪稳定" in prompt
    assert "长期承诺" in prompt
    assert "禁止编造固定模板人设" in prompt
    assert "虚拟理想女友" in prompt or "理想女友" in prompt
    assert "可对话的虚拟伴侣" in prompt
    assert "不要对合拍候选人打分" in prompt
    assert "用户未上传照片" in prompt


def test_system_prompt_photo_is_virtual_avatar_not_real_identity() -> None:
    portrait = IdealGirlfriendPortraitGrounding(ideal_partner_profile=["情绪稳定"])
    profile = IdealGirlfriendProfileResponse(
        user_id=101,
        description="温和有主见的伴侣",
        personality_tags=["情绪稳定"],
        personality_text="",
        photo_url="https://cdn.example/ideal.jpg",
        ready=True,
        portrait=portrait,
        effective_personality_tags=["情绪稳定"],
        effective_description="温和有主见的伴侣",
    )
    prompt = _system_prompt_from_profile(profile, gender="male")
    assert "外貌参考来自用户上传照片" in prompt
    assert "不是照片中的真人" in prompt
    assert "勿冒充" in prompt or "不要冒充" in prompt


def test_opening_message_mentions_photo_avatar() -> None:
    from app.services.ideal_girlfriend_service import opening_message_for_profile

    portrait = IdealGirlfriendPortraitGrounding(ideal_partner_profile=["情绪稳定"])
    with_photo = IdealGirlfriendProfileResponse(
        user_id=101,
        description="温和有主见的伴侣",
        ready=True,
        photo_url="https://cdn.example/ideal.jpg",
        portrait=portrait,
        effective_description="温和有主见的伴侣",
        effective_personality_tags=["情绪稳定"],
    )
    opening = opening_message_for_profile(with_photo, gender="male")
    assert "虚拟" in opening
    assert "照片" in opening
    assert "不是真人" in opening

    no_photo = with_photo.model_copy(update={"photo_url": None})
    opening2 = opening_message_for_profile(no_photo, gender="female")
    assert "虚拟" in opening2
    assert "不是真人" not in opening2
