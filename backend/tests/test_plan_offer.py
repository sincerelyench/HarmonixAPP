"""提升计划 tab appears only for self-growth talk or a practiceable rejection reason."""

from app.services.plan_offer import (
    extract_own_growth_focus,
    growth_focus_from_messages,
    judge_rejection_for_growth,
)


def test_chat_shortcoming_opens_focus():
    focus = extract_own_growth_focus("我的缺点是不太会表达，一紧张就没话。")
    assert focus is not None
    assert "缺点" in focus


def test_chat_improvement_wish_opens_focus():
    focus = extract_own_growth_focus("我想提升自己的沟通，别总是冷场。")
    assert focus is not None
    assert "提升" in focus


def test_ideal_partner_wish_does_not_open():
    assert extract_own_growth_focus("我希望对象性格温柔，没有缺点。") is None
    assert extract_own_growth_focus("他的缺点是太冷淡。") is None


def test_plain_archive_chat_does_not_open():
    assert extract_own_growth_focus("我最近工作挺忙，周末会做饭。") is None
    assert extract_own_growth_focus("我性格比较慢热。") is None


def test_negated_growth_does_not_open():
    assert extract_own_growth_focus("我不想提升，也没有什么缺点。") is None


def test_only_user_turns_count():
    focus = growth_focus_from_messages(
        [
            {"role": "assistant", "content": "你的缺点是什么？"},
            {"role": "user", "content": "我不太会聊天，想改进这一点。"},
        ]
    )
    assert focus is not None
    assert "改进" in focus or "不会" in focus


def test_rejection_skill_suggests_growth_and_keeps_the_reason():
    suggest, focus = judge_rejection_for_growth("感觉你不太会沟通，聊几句就冷掉。")
    assert suggest is True
    assert "不太会" in focus


def test_rejection_logistics_do_not_suggest():
    assert judge_rejection_for_growth("距离太远") == (False, "")
    assert judge_rejection_for_growth("年龄差太大，暂时不想恋爱") == (False, "")
    assert judge_rejection_for_growth("性格不符") == (False, "")
    assert judge_rejection_for_growth("不合适") == (False, "")
    assert judge_rejection_for_growth("") == (False, "")


def test_mixed_rejection_keeps_only_the_practiceable_clause():
    suggest, focus = judge_rejection_for_growth("距离太远，而且你总是打断我。")
    assert suggest is True
    assert "打断" in focus
    assert "距离" not in focus
