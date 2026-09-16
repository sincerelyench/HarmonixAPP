"""Deterministic preference recall/ranking filters for the match engine.

These cover the pure helpers that make match_preferences (age band, dealbreakers,
preferred locations, priority tags) and gender actually drive candidate recall and
ordering, while keeping the displayed compatibility score untouched. No DB needed.
"""

from __future__ import annotations

from types import SimpleNamespace

from app.schemas.user import UserTraitItem
from app.services.match_engine import (
    _PRIORITY_TAG_RANK_BONUS,
    _opposite_gender,
    _passes_age_band,
    _preference_rank_bonus,
    _resolve_target_gender,
    _violates_dealbreakers,
)
from app.utils.scoring import apply_location_fit, viewer_location_fit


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


def _candidate(**kwargs):
    base = dict(age=28, location="上海", gender="female")
    base.update(kwargs)
    return SimpleNamespace(**base)


def _trait(text: str) -> UserTraitItem:
    return UserTraitItem(trait_key="性格", trait_value=None, trait_text=text, confidence=0.9)


# ── gender ──────────────────────────────────────────────────────────────────

def test_opposite_gender_binary():
    assert _opposite_gender("male") == "female"
    assert _opposite_gender("female") == "male"


def test_opposite_gender_unknown_or_nonbinary_disables_filter():
    assert _opposite_gender(None) is None
    assert _opposite_gender("") is None
    assert _opposite_gender("nonbinary") is None


# ── resolved recall target gender ───────────────────────────────────────────

def test_resolve_target_gender_defaults_to_hetero_opposite():
    assert _resolve_target_gender("male", None) == "female"
    assert _resolve_target_gender("female", None) == "male"


def test_resolve_target_gender_explicit_preference_wins():
    # A male viewer who prefers men should recall men, overriding the default.
    assert _resolve_target_gender("male", "male") == "male"
    assert _resolve_target_gender("female", "female") == "female"


def test_resolve_target_gender_any_disables_filter():
    assert _resolve_target_gender("male", "any") is None
    assert _resolve_target_gender("female", "any") is None


def test_resolve_target_gender_unknown_viewer_without_pref_no_filter():
    assert _resolve_target_gender(None, None) is None


def test_resolve_target_gender_unknown_viewer_with_explicit_pref():
    # Even when the viewer's own gender is unknown, an explicit preference applies.
    assert _resolve_target_gender(None, "female") == "female"


# ── age band (hard filter) ──────────────────────────────────────────────────

def test_age_band_within_range_passes():
    assert _passes_age_band(_prefs(), 28) is True


def test_age_band_below_min_fails():
    assert _passes_age_band(_prefs(), 22) is False


def test_age_band_above_max_fails():
    assert _passes_age_band(_prefs(), 40) is False


def test_age_band_unknown_age_is_acceptable():
    assert _passes_age_band(_prefs(), None) is True


def test_age_band_no_prefs_passes():
    assert _passes_age_band(None, 99) is True


def test_age_band_open_ended_bounds():
    assert _passes_age_band(_prefs(min_age=None), 18) is True
    assert _passes_age_band(_prefs(max_age=None), 80) is True


# ── dealbreakers (hard filter) ──────────────────────────────────────────────

def test_dealbreaker_token_in_trait_blob_excludes():
    assert _violates_dealbreakers(_prefs(), [_trait("偶尔吸烟")]) is True


def test_dealbreaker_absent_keeps_candidate():
    assert _violates_dealbreakers(_prefs(), [_trait("热爱运动")]) is False


def test_dealbreaker_empty_or_no_prefs_never_excludes():
    assert _violates_dealbreakers(_prefs(dealbreakers=[]), [_trait("吸烟")]) is False
    assert _violates_dealbreakers(None, [_trait("吸烟")]) is False


# ── ranking bonus (soft) ────────────────────────────────────────────────────

def test_rank_bonus_does_not_include_location():
    """地点已混入展示分，不再走 0.05 排名加分。"""
    bonus = _preference_rank_bonus(
        _prefs(priority_tags=[]), _candidate(location="上海"), []
    )
    assert bonus == 0.0


def test_viewer_location_fit_hits_preferred_city():
    assert viewer_location_fit(["上海", "杭州"], "上海") == 1.0
    assert viewer_location_fit(["上海", "杭州"], "广州") == 0.12
    assert viewer_location_fit([], "上海") is None
    assert viewer_location_fit(None, "上海") is None


def test_rank_bonus_zero_for_non_preferred_location():
    bonus = _preference_rank_bonus(
        _prefs(priority_tags=[]), _candidate(location="广州"), []
    )
    assert bonus == 0.0


def test_rank_bonus_rewards_priority_tag_hits_and_is_capped():
    prefs = _prefs(
        preferred_locations=[], priority_tags=["稳定", "幽默", "上进", "顾家"]
    )
    traits = [_trait("稳定 幽默 上进 顾家")]
    bonus = _preference_rank_bonus(prefs, _candidate(location="广州"), traits)
    # 4 hits but capped at 3.
    assert bonus == 3 * _PRIORITY_TAG_RANK_BONUS


def test_rank_bonus_combines_only_priority_tags():
    prefs = _prefs(priority_tags=["稳定"])
    bonus = _preference_rank_bonus(prefs, _candidate(location="上海"), [_trait("稳定")])
    assert bonus == _PRIORITY_TAG_RANK_BONUS


def test_rank_bonus_zero_without_prefs():
    assert _preference_rank_bonus(None, _candidate(), [_trait("稳定")]) == 0.0


def test_rank_order_prefers_score_over_preference_bonus():
    """偏好加分只能打平手，不能让 0.70+0.14 排到 0.83 前面。"""
    low_score_high_bonus = (1, 0.70, {}, 0.14)
    high_score_no_bonus = (2, 0.83, {}, 0.00)
    ranked = [low_score_high_bonus, high_score_no_bonus]
    ranked.sort(key=lambda x: (x[1], x[3]), reverse=True)
    assert [row[0] for row in ranked] == [2, 1]


def test_rank_order_uses_bonus_as_tiebreaker():
    """合拍分相同时，偏好加分高的排前面。"""
    with_bonus = (1, 0.80, {}, 0.08)
    without_bonus = (2, 0.80, {}, 0.00)
    ranked = [without_bonus, with_bonus]
    ranked.sort(key=lambda x: (x[1], x[3]), reverse=True)
    assert [row[0] for row in ranked] == [1, 2]


def test_preferred_city_displayed_score_outranks_remote():
    preferred, _ = apply_location_fit(0.70, {}, 1.0)
    remote, _ = apply_location_fit(0.83, {}, 0.12)
    ranked = [(1, remote, {}, 0.0), (2, preferred, {}, 0.0)]
    ranked.sort(key=lambda x: (x[1], x[3]), reverse=True)
    assert [row[0] for row in ranked] == [2, 1]
