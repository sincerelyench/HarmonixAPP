"""
Scoring algorithm test suite.

Coverage:
  A. 原有基础测试 — 区间约束 + 对称性
  B. 边界行为测试 — None/缺失 trait、极端数值、未知 attachment
  C. 精确值验证  — 逐维度对照矩阵精确断言
  D. 排名单调性测试 — ceteris paribus 只改一个维度，分数方向必须正确
  E. 大规模随机一致性测试 — 500 对随机 persona，验证分数区间/加权求和/对称性
"""

from __future__ import annotations

import random
from typing import Any

import pytest

from app.schemas.user import UserTraitItem
from app.utils.scoring import (
    ATTACHMENT_MATRIX,
    BREAKDOWN_EXTRA_KEYS,
    WEIGHTS,
    ArchiveSignals,
    compose_match_score,
    compute_score,
)

# ---------------------------------------------------------------------------
# 辅助工厂函数
# ---------------------------------------------------------------------------

def _traits(
    extroversion: float,
    attachment: str,
    communication: str,
    love_language: str,
    conflict: str,
    financial: str,
    marriage_priority: float,
    *,
    lifestyle: str = "balanced",
    values: str = "成长, 真诚",
    family_vision: str = "希望建立稳定温馨的家庭",
) -> list[UserTraitItem]:
    return [
        UserTraitItem(trait_key="extroversion", trait_value=extroversion, confidence=0.9),
        UserTraitItem(trait_key="attachment_style", trait_text=attachment, confidence=0.9),
        UserTraitItem(trait_key="communication_style", trait_text=communication, confidence=0.9),
        UserTraitItem(trait_key="love_language", trait_text=love_language, confidence=0.9),
        UserTraitItem(trait_key="conflict_style", trait_text=conflict, confidence=0.9),
        UserTraitItem(trait_key="financial_attitude", trait_text=financial, confidence=0.9),
        UserTraitItem(trait_key="marriage_priority", trait_value=marriage_priority, confidence=0.9),
        UserTraitItem(trait_key="lifestyle", trait_text=lifestyle, confidence=0.9),
        UserTraitItem(trait_key="values", trait_text=values, confidence=0.9),
        UserTraitItem(trait_key="family_vision", trait_text=family_vision, confidence=0.9),
    ]


def _traits_partial(**kwargs: Any) -> list[UserTraitItem]:
    """仅包含指定 trait 的列表，用于缺失测试。"""
    items: list[UserTraitItem] = []
    for key, val in kwargs.items():
        if isinstance(val, str):
            items.append(UserTraitItem(trait_key=key, trait_text=val, confidence=0.8))
        else:
            items.append(UserTraitItem(trait_key=key, trait_value=float(val), confidence=0.8))
    return items


# ---------------------------------------------------------------------------
# 大规模随机 persona 生成器（固定种子，可复现）
# ---------------------------------------------------------------------------

_ATTACHMENT_OPTS = list(ATTACHMENT_MATRIX.keys())
_COMMUNICATION_OPTS = ["direct", "expressive", "indirect", "reserved"]
_LOVE_OPTS = ["words", "acts", "gifts", "time", "touch"]
_CONFLICT_OPTS = ["collaborative", "accommodating", "avoidant", "competitive"]
_FINANCIAL_OPTS = ["saver", "balanced", "spender", "risk_taker"]
_LIFESTYLE_OPTS = ["adventurous", "homebody", "balanced", "social"]
_VALUE_OPTS = ["成长", "真诚", "家庭", "自由", "责任", "独立"]
_FAMILY_OPTS = [
    "希望建立稳定温馨的家庭",
    "希望两人共同成长",
    "重视平等的伴侣关系",
]


def _random_traits(rng: random.Random) -> list[UserTraitItem]:
    values = ", ".join(rng.sample(_VALUE_OPTS, k=2))
    return _traits(
        extroversion=round(rng.uniform(0.0, 1.0), 4),
        attachment=rng.choice(_ATTACHMENT_OPTS),
        communication=rng.choice(_COMMUNICATION_OPTS),
        love_language=rng.choice(_LOVE_OPTS),
        conflict=rng.choice(_CONFLICT_OPTS),
        financial=rng.choice(_FINANCIAL_OPTS),
        marriage_priority=round(rng.uniform(0.0, 1.0), 4),
        lifestyle=rng.choice(_LIFESTYLE_OPTS),
        values=values,
        family_vision=rng.choice(_FAMILY_OPTS),
    )


def _generate_random_pairs(n: int = 500, seed: int = 42) -> list[tuple[list[UserTraitItem], list[UserTraitItem]]]:
    rng = random.Random(seed)
    return [(_random_traits(rng), _random_traits(rng)) for _ in range(n)]


# 在模块级预计算，所有测试共用（避免重复计算）
_RANDOM_PAIRS = _generate_random_pairs(500)


# ===========================================================================
# A. 原有基础测试（保留，扩充注释）
# ===========================================================================

@pytest.mark.smoke
def test_compute_score_is_bounded() -> None:
    """分数和所有 breakdown 项必须在 [0, 1] 内。"""
    a = _traits(0.65, "secure", "direct", "acts", "collaborative", "balanced", 0.8)
    b = _traits(0.55, "secure", "expressive", "words", "collaborative", "saver", 0.7)

    score, breakdown = compute_score(a, b)

    assert 0.0 <= score <= 1.0
    assert breakdown
    assert all(0.0 <= part <= 1.0 for part in breakdown.values())


@pytest.mark.smoke
def test_compute_score_is_symmetric() -> None:
    """compute_score(A, B) 必须等于 compute_score(B, A)。"""
    a = _traits(0.72, "anxious", "expressive", "time", "avoidant", "saver", 0.86)
    b = _traits(0.48, "secure", "direct", "acts", "collaborative", "balanced", 0.73)

    score_ab, breakdown_ab = compute_score(a, b)
    score_ba, breakdown_ba = compute_score(b, a)

    assert score_ab == score_ba
    assert breakdown_ab == breakdown_ba


# ===========================================================================
# B. 边界行为测试
# ===========================================================================

def test_all_empty_traits_returns_valid_score() -> None:
    """两个用户均无任何 trait，不应崩溃；缺维不再按 secure 抬分。"""
    score, breakdown = compute_score([], [])
    assert 0.0 <= score <= 1.0
    assert set(WEIGHTS.keys()).issubset(breakdown.keys())
    assert set(BREAKDOWN_EXTRA_KEYS).issubset(breakdown.keys())
    assert breakdown["attachment"] == 0.5
    assert breakdown["completeness"] == 0.0
    assert score == pytest.approx(0.225, abs=1e-4)


def test_unknown_attachment_style_falls_back_gracefully() -> None:
    """未知 attachment 按缺维处理，不得默认为 secure–secure=1.0。"""
    a = _traits_partial(attachment_style="unknown_type", extroversion=0.5)
    b = _traits_partial(attachment_style="secure", extroversion=0.5)
    score, breakdown = compute_score(a, b)
    assert 0.0 <= score <= 1.0
    assert breakdown["attachment"] == 0.5
    assert breakdown["completeness"] < 1.0


def test_extroversion_identical_gives_full_dimension_score() -> None:
    """extroversion 完全相同时，该维度分 = 1.0。"""
    a = _traits_partial(extroversion=0.7)
    b = _traits_partial(extroversion=0.7)
    _, breakdown = compute_score(a, b)
    assert breakdown["extroversion"] == 1.0


def test_extroversion_max_diff_gives_zero_dimension_score() -> None:
    """extroversion 差距 = 1.0（0.0 vs 1.0）时，该维度分 = 0.0。"""
    a = _traits_partial(extroversion=0.0)
    b = _traits_partial(extroversion=1.0)
    _, breakdown = compute_score(a, b)
    assert breakdown["extroversion"] == 0.0


def test_marriage_priority_max_diff_gives_zero() -> None:
    """marriage_priority 差距最大时得 0。"""
    a = _traits_partial(marriage_priority=0.0)
    b = _traits_partial(marriage_priority=1.0)
    _, breakdown = compute_score(a, b)
    assert breakdown["marriage_priority"] == 0.0


def test_marriage_priority_same_gives_one() -> None:
    """marriage_priority 完全一致时得 1.0。"""
    for val in [0.0, 0.5, 1.0]:
        a = _traits_partial(marriage_priority=val)
        b = _traits_partial(marriage_priority=val)
        _, breakdown = compute_score(a, b)
        assert breakdown["marriage_priority"] == 1.0


def test_single_missing_trait_does_not_crash() -> None:
    """缺少单个 trait（如 love_language）不应崩溃。"""
    a = _traits(0.7, "secure", "direct", "acts", "collaborative", "balanced", 0.8)
    # b 缺少 love_language
    b = [t for t in a if t.trait_key != "love_language"]
    score, breakdown = compute_score(a, b)
    assert 0.0 <= score <= 1.0
    assert 0.0 <= breakdown["love_language"] <= 1.0


def test_none_trait_value_uses_midpoint_default() -> None:
    """trait_value=None 时，_num_score 返回 0.5，不崩溃。"""
    a = [UserTraitItem(trait_key="extroversion", trait_value=None, confidence=0.5)]
    b = [UserTraitItem(trait_key="extroversion", trait_value=0.5, confidence=0.5)]
    _, breakdown = compute_score(a, b)
    # None 侧默认 0.5，另侧 0.5，差距 = 0 → 1.0；但 None 时返回 0.5
    assert breakdown["extroversion"] == 0.5


# ===========================================================================
# C. 精确值验证
# ===========================================================================

# ── C1. ATTACHMENT_MATRIX 精确值 ────────────────────────────────────────────

@pytest.mark.parametrize("style_a,style_b,expected", [
    ("secure", "secure", 1.0),
    ("secure", "anxious", 0.82),
    ("secure", "avoidant", 0.78),
    ("secure", "disorganized", 0.6),
    ("anxious", "secure", 0.82),
    ("anxious", "anxious", 0.64),
    ("anxious", "avoidant", 0.38),
    ("anxious", "disorganized", 0.45),
    ("avoidant", "secure", 0.78),
    ("avoidant", "anxious", 0.38),
    ("avoidant", "avoidant", 0.58),
    ("avoidant", "disorganized", 0.4),
    ("disorganized", "secure", 0.6),
    ("disorganized", "anxious", 0.45),
    ("disorganized", "avoidant", 0.4),
    ("disorganized", "disorganized", 0.3),
])
def test_attachment_matrix_exact_values(style_a: str, style_b: str, expected: float) -> None:
    """直接验证 ATTACHMENT_MATRIX 中每个已知格的精确值。"""
    a = _traits_partial(attachment_style=style_a)
    b = _traits_partial(attachment_style=style_b)
    _, breakdown = compute_score(a, b)
    assert breakdown["attachment"] == pytest.approx(expected, abs=1e-4), (
        f"attachment {style_a}↔{style_b}: expected {expected}, got {breakdown['attachment']}"
    )


# ── C2. 权重之和 = 1.0 ───────────────────────────────────────────────────────

@pytest.mark.smoke
def test_weights_sum_to_one() -> None:
    """所有维度权重之和必须恰好等于 1.0。"""
    total = sum(WEIGHTS.values())
    assert total == pytest.approx(1.0, abs=1e-9)


# ── C3. STYLE_COMPATIBILITY 精确值（抽样关键条目）──────────────────────────

@pytest.mark.parametrize("dimension,val_a,val_b,expected", [
    # communication_style
    ("communication_style", "direct", "direct", 1.0),
    ("communication_style", "expressive", "expressive", 0.92),
    ("communication_style", "indirect", "indirect", 0.88),
    ("communication_style", "direct", "expressive", 0.85),
    ("communication_style", "direct", "reserved", 0.68),
    ("communication_style", "expressive", "reserved", 0.65),
    # love_language
    ("love_language", "words", "words", 1.0),
    ("love_language", "acts", "time", 0.80),
    ("love_language", "acts", "words", 0.78),
    ("love_language", "gifts", "touch", 0.62),
    # conflict_style
    ("conflict_style", "collaborative", "collaborative", 1.0),
    ("conflict_style", "accommodating", "collaborative", 0.84),
    ("conflict_style", "avoidant", "competitive", 0.35),
    ("conflict_style", "competitive", "competitive", 0.42),
    # financial_attitude
    ("financial_attitude", "saver", "saver", 1.0),
    ("financial_attitude", "balanced", "saver", 0.82),
    ("financial_attitude", "saver", "spender", 0.45),
    ("financial_attitude", "risk_taker", "saver", 0.52),
])
def test_style_compatibility_exact_values(
    dimension: str, val_a: str, val_b: str, expected: float
) -> None:
    """验证 STYLE_COMPATIBILITY 矩阵中关键格的精确值。"""
    trait_key_map = {
        "communication_style": "communication_style",
        "love_language": "love_language",
        "conflict_style": "conflict_style",
        "financial_attitude": "financial_attitude",
    }
    key = trait_key_map[dimension]
    a = _traits_partial(**{key: val_a})
    b = _traits_partial(**{key: val_b})

    dim_score_map = {
        "communication_style": "communication",
        "love_language": "love_language",
        "conflict_style": "conflict",
        "financial_attitude": "financial",
    }
    breakdown_key = dim_score_map[dimension]
    _, breakdown = compute_score(a, b)
    assert breakdown[breakdown_key] == pytest.approx(expected, abs=1e-4), (
        f"{dimension} {val_a}↔{val_b}: expected {expected}, got {breakdown[breakdown_key]}"
    )


# ── C4. breakdown 加权求和 == score ─────────────────────────────────────────

def test_total_score_equals_weighted_sum_of_breakdown() -> None:
    """无档案吸引信号时，完整七维 pair 的 score == 七维加权和。"""
    a = _traits(0.65, "secure", "direct", "acts", "collaborative", "balanced", 0.8)
    b = _traits(0.4, "anxious", "indirect", "time", "avoidant", "saver", 0.55)

    score, breakdown = compute_score(a, b)
    compat = sum(breakdown[k] * WEIGHTS[k] for k in WEIGHTS)
    expected = compose_match_score(
        compat=compat,
        attraction=breakdown["attraction"],
        completeness=breakdown["completeness"],
        has_attraction_signal=False,
    )
    assert score == pytest.approx(expected, abs=1e-6)


# ── C5. breakdown 包含所有预期维度 ───────────────────────────────────────────

def test_breakdown_contains_all_expected_keys() -> None:
    """breakdown 必须包含 WEIGHTS 全部维度键以及 attraction / completeness。"""
    a = _traits(0.5, "secure", "direct", "acts", "collaborative", "balanced", 0.7)
    b = _traits(0.5, "secure", "direct", "acts", "collaborative", "balanced", 0.7)
    _, breakdown = compute_score(a, b)
    assert set(WEIGHTS.keys()).issubset(breakdown.keys())
    assert set(BREAKDOWN_EXTRA_KEYS).issubset(breakdown.keys())


# ── C6. 完全相同 persona 得分接近理论最高值 ──────────────────────────────────

@pytest.mark.parametrize("persona", [
    _traits(0.7, "secure", "direct", "acts", "collaborative", "balanced", 0.8),
    _traits(0.3, "anxious", "indirect", "time", "accommodating", "saver", 0.5),
    _traits(0.9, "avoidant", "reserved", "touch", "avoidant", "risk_taker", 0.2),
])
def test_identical_personas_score_high(persona: list[UserTraitItem]) -> None:
    """完全相同的两个 persona 分数应高于 0.7。"""
    score, _ = compute_score(persona, persona)
    assert score >= 0.7, f"Identical persona score too low: {score}"


# ===========================================================================
# D. 排名单调性测试（Ceteris Paribus）
# ===========================================================================

# 基准 persona（中性）
_BASE = _traits(0.5, "secure", "direct", "acts", "collaborative", "balanced", 0.7)


def test_monotonicity_secure_secure_beats_anxious_avoidant() -> None:
    """attachment 维度：secure+secure > anxious+avoidant，其余条件相同。"""
    good = _traits(0.5, "secure", "direct", "acts", "collaborative", "balanced", 0.7)
    bad = _traits(0.5, "anxious", "direct", "acts", "collaborative", "balanced", 0.7)
    ref = _traits(0.5, "avoidant", "direct", "acts", "collaborative", "balanced", 0.7)

    score_good, _ = compute_score(good, ref)
    score_bad, _ = compute_score(bad, ref)
    assert score_good > score_bad, (
        f"secure vs avoidant ({score_good:.4f}) should beat anxious vs avoidant ({score_bad:.4f})"
    )


def test_monotonicity_collaborative_beats_competitive() -> None:
    """conflict 维度：collaborative+collaborative > competitive+avoidant。"""
    good = _traits(0.5, "secure", "direct", "acts", "collaborative", "balanced", 0.7)
    bad = _traits(0.5, "secure", "direct", "acts", "competitive", "balanced", 0.7)
    ref = _traits(0.5, "secure", "direct", "acts", "avoidant", "balanced", 0.7)

    score_good, _ = compute_score(good, ref)
    score_bad, _ = compute_score(bad, ref)
    assert score_good > score_bad


def test_monotonicity_same_love_language_beats_worst_mismatch() -> None:
    """love_language 维度：同种 > 已知最差搭配。"""
    same = _traits(0.5, "secure", "direct", "acts", "collaborative", "balanced", 0.7)
    worst = _traits(0.5, "secure", "direct", "gifts", "collaborative", "balanced", 0.7)
    ref = _traits(0.5, "secure", "direct", "touch", "collaborative", "balanced", 0.7)

    score_same, _ = compute_score(same, ref)   # acts vs touch = 0.74
    score_worst, _ = compute_score(worst, ref)  # gifts vs touch = 0.62

    assert score_same > score_worst


def test_monotonicity_same_financial_beats_saver_spender() -> None:
    """financial_attitude 维度：saver+saver > saver+spender。"""
    good = _traits(0.5, "secure", "direct", "acts", "collaborative", "saver", 0.7)
    bad = _traits(0.5, "secure", "direct", "acts", "collaborative", "spender", 0.7)
    ref = _traits(0.5, "secure", "direct", "acts", "collaborative", "saver", 0.7)

    score_good, _ = compute_score(good, ref)
    score_bad, _ = compute_score(bad, ref)
    assert score_good > score_bad


def test_monotonicity_closer_extroversion_scores_higher() -> None:
    """extroversion 维度：差距小的 pair 分数 > 差距大的 pair。"""
    close = _traits(0.52, "secure", "direct", "acts", "collaborative", "balanced", 0.7)
    far = _traits(0.05, "secure", "direct", "acts", "collaborative", "balanced", 0.7)
    ref = _traits(0.5, "secure", "direct", "acts", "collaborative", "balanced", 0.7)

    score_close, _ = compute_score(close, ref)
    score_far, _ = compute_score(far, ref)
    assert score_close > score_far


def test_monotonicity_closer_marriage_priority_scores_higher() -> None:
    """marriage_priority 维度：差距小的 pair 分数 > 差距大的 pair。"""
    close = _traits(0.5, "secure", "direct", "acts", "collaborative", "balanced", 0.72)
    far = _traits(0.5, "secure", "direct", "acts", "collaborative", "balanced", 0.1)
    ref = _traits(0.5, "secure", "direct", "acts", "collaborative", "balanced", 0.7)

    score_close, _ = compute_score(close, ref)
    score_far, _ = compute_score(far, ref)
    assert score_close > score_far


def test_monotonicity_direct_direct_beats_expressive_reserved() -> None:
    """communication 维度：direct+direct > expressive+reserved（0.65 < 1.0）。"""
    good = _traits(0.5, "secure", "direct", "acts", "collaborative", "balanced", 0.7)
    bad = _traits(0.5, "secure", "expressive", "acts", "collaborative", "balanced", 0.7)
    ref = _traits(0.5, "secure", "direct", "acts", "collaborative", "balanced", 0.7)
    ref_reserved = _traits(0.5, "secure", "reserved", "acts", "collaborative", "balanced", 0.7)

    score_good, _ = compute_score(good, ref)          # direct:direct = 1.0
    score_bad, _ = compute_score(bad, ref_reserved)    # expressive:reserved = 0.65
    assert score_good > score_bad


@pytest.mark.parametrize("high_attach,low_attach", [
    ("secure", "anxious"),
    ("secure", "avoidant"),
    ("secure", "disorganized"),
    ("anxious", "avoidant"),
    ("anxious", "disorganized"),
    ("avoidant", "disorganized"),
])
def test_attachment_ordering_consistent_with_matrix(high_attach: str, low_attach: str) -> None:
    """
    对于每对 (high_attach, low_attach)，与 secure partner 搭配时：
    high_attach 的兼容分必须 >= low_attach 的兼容分（按矩阵定义排序）。
    """
    secure_compat_high = ATTACHMENT_MATRIX["secure"].get(high_attach, 0.6)
    secure_compat_low = ATTACHMENT_MATRIX["secure"].get(low_attach, 0.6)
    if secure_compat_high < secure_compat_low:
        pytest.skip("Matrix doesn't order this pair as expected — test precondition not met.")

    a_high = _traits_partial(attachment_style=high_attach)
    a_low = _traits_partial(attachment_style=low_attach)
    ref = _traits_partial(attachment_style="secure")

    _, bd_high = compute_score(a_high, ref)
    _, bd_low = compute_score(a_low, ref)
    assert bd_high["attachment"] >= bd_low["attachment"]


# ===========================================================================
# E. 大规模随机一致性测试（500 对，固定种子 42）
# ===========================================================================

@pytest.mark.parametrize("pair_idx", range(500))
def test_random_score_bounded(pair_idx: int) -> None:
    """随机 persona 对的 score 必须在 [0, 1]。"""
    a, b = _RANDOM_PAIRS[pair_idx]
    score, _ = compute_score(a, b)
    assert 0.0 <= score <= 1.0, f"pair {pair_idx}: score={score} out of range"


@pytest.mark.parametrize("pair_idx", range(500))
def test_random_breakdown_bounded(pair_idx: int) -> None:
    """随机 persona 对的所有 breakdown 项必须在 [0, 1]。"""
    a, b = _RANDOM_PAIRS[pair_idx]
    _, breakdown = compute_score(a, b)
    for dim, val in breakdown.items():
        assert 0.0 <= val <= 1.0, f"pair {pair_idx}: breakdown[{dim}]={val} out of range"


@pytest.mark.parametrize("pair_idx", range(500))
def test_random_score_equals_weighted_sum(pair_idx: int) -> None:
    """随机对：无档案信号时 score 必须等于 compose_match_score（完整七维 = 加权和）。"""
    a, b = _RANDOM_PAIRS[pair_idx]
    score, breakdown = compute_score(a, b)
    compat = sum(breakdown[k] * WEIGHTS[k] for k in WEIGHTS)
    expected = compose_match_score(
        compat=compat,
        attraction=breakdown["attraction"],
        completeness=breakdown["completeness"],
        has_attraction_signal=False,
    )
    assert abs(score - expected) < 1e-6, (
        f"pair {pair_idx}: score={score} != composed={expected}"
    )


@pytest.mark.parametrize("pair_idx", range(500))
def test_random_score_is_symmetric(pair_idx: int) -> None:
    """随机对：compute_score(A, B) 必须等于 compute_score(B, A)。"""
    a, b = _RANDOM_PAIRS[pair_idx]
    score_ab, bd_ab = compute_score(a, b)
    score_ba, bd_ba = compute_score(b, a)
    assert score_ab == score_ba, f"pair {pair_idx}: asymmetry {score_ab} != {score_ba}"
    assert bd_ab == bd_ba, f"pair {pair_idx}: breakdown asymmetry"


@pytest.mark.parametrize("pair_idx", range(500))
def test_random_breakdown_has_all_keys(pair_idx: int) -> None:
    """随机对：breakdown 必须包含全部 WEIGHTS 键以及 attraction / completeness。"""
    a, b = _RANDOM_PAIRS[pair_idx]
    _, breakdown = compute_score(a, b)
    missing = (set(WEIGHTS.keys()) | set(BREAKDOWN_EXTRA_KEYS)) - set(breakdown.keys())
    assert not missing, f"pair {pair_idx}: missing breakdown keys {missing}"


# ===========================================================================
# F. 完整度 / 双向吸引 / 家庭愿景冲突
# ===========================================================================

_FULL = _traits(0.7, "secure", "direct", "acts", "collaborative", "balanced", 0.8)


def test_missing_attachment_does_not_use_secure_default() -> None:
    """缺依恋风格时，不得按 secure–secure=1.0 抬高 attachment 维。"""
    missing = [t for t in _FULL if t.trait_key != "attachment_style"]
    complete = _FULL
    _, bd_missing = compute_score(missing, complete)
    _, bd_secure = compute_score(complete, complete)
    assert bd_missing["attachment"] == 0.5
    assert bd_secure["attachment"] == 1.0
    assert bd_missing["completeness"] < bd_secure["completeness"]


def test_incomplete_profile_scores_lower_than_complete() -> None:
    """同样中等维分时，完整档案分必须高于空档案。"""
    empty_score, _ = compute_score([], [])
    full_score, _ = compute_score(_FULL, _FULL)
    assert full_score > empty_score
    assert full_score >= 0.7


def test_attraction_is_symmetric() -> None:
    """有档案时 compute_score(A,B) 仍必须等于 compute_score(B,A)。"""
    a_archive = ArchiveSignals(
        self_profile=("表达直接", "重视安全感"),
        ideal_partner_profile=("情绪稳定", "愿意沟通"),
        relationship_priorities=("长期承诺",),
    )
    b_archive = ArchiveSignals(
        self_profile=("情绪稳定", "愿意沟通"),
        ideal_partner_profile=("重视安全感",),
        relationship_priorities=("长期承诺",),
    )
    score_ab, bd_ab = compute_score(_FULL, _FULL, a_archive=a_archive, b_archive=b_archive)
    score_ba, bd_ba = compute_score(_FULL, _FULL, a_archive=b_archive, b_archive=a_archive)
    assert score_ab == score_ba
    assert bd_ab == bd_ba


def test_matching_ideals_raise_score() -> None:
    """同样七维时，理想/优先级命中对方自我画像的 pair 应高于未命中。"""
    matched = ArchiveSignals(
        self_profile=("情绪稳定", "愿意倾听", "长期承诺"),
        ideal_partner_profile=("情绪稳定", "愿意倾听"),
        relationship_priorities=("长期承诺",),
    )
    missed = ArchiveSignals(
        self_profile=("喜欢熬夜打游戏",),
        ideal_partner_profile=("必须会滑雪", "只想环游世界"),
        relationship_priorities=("短期试试",),
    )
    hit_score, hit_bd = compute_score(
        _FULL, _FULL, a_archive=matched, b_archive=matched
    )
    miss_score, miss_bd = compute_score(
        _FULL, _FULL, a_archive=matched, b_archive=missed
    )
    assert hit_score > miss_score
    assert hit_bd["attraction"] > miss_bd["attraction"]
    assert hit_bd["completeness"] == 1.0


def test_family_vision_conflict_lowers_attraction() -> None:
    """要孩子 vs 丁克 应降低吸引分，但不硬过滤。"""
    wants_kids = [
        *_FULL,
        UserTraitItem(trait_key="family_vision", trait_text="希望有两个孩子", confidence=0.9),
    ]
    dink = [
        *_FULL,
        UserTraitItem(trait_key="family_vision", trait_text="倾向于丁克，更看重两人相处", confidence=0.9),
    ]
    aligned = [
        *_FULL,
        UserTraitItem(trait_key="family_vision", trait_text="希望有两个孩子，重视家庭", confidence=0.9),
    ]
    conflict_score, conflict_bd = compute_score(wants_kids, dink)
    aligned_score, aligned_bd = compute_score(wants_kids, aligned)
    assert conflict_bd["attraction"] < aligned_bd["attraction"]
    assert conflict_bd["family_vision"] < aligned_bd["family_vision"]
    assert conflict_score < aligned_score
    assert 0.0 <= conflict_score <= 1.0


def test_lifestyle_same_scores_full_dimension() -> None:
    a = _traits_partial(lifestyle="social")
    b = _traits_partial(lifestyle="social")
    _, breakdown = compute_score(a, b)
    assert breakdown["lifestyle"] == 1.0


def test_lifestyle_adventurous_homebody_is_low() -> None:
    a = _traits_partial(lifestyle="adventurous")
    b = _traits_partial(lifestyle="homebody")
    _, breakdown = compute_score(a, b)
    assert breakdown["lifestyle"] == pytest.approx(0.38, abs=1e-4)


def test_overlapping_values_score_higher_than_disjoint() -> None:
    shared = _traits_partial(values="成长, 真诚, 家庭")
    other_shared = _traits_partial(values="真诚, 成长")
    disjoint = _traits_partial(values="享乐, 冲动, 刺激")
    _, hit = compute_score(shared, other_shared)
    _, miss = compute_score(shared, disjoint)
    assert hit["values"] > miss["values"]


def test_family_vision_enters_weighted_total() -> None:
    """family_vision 必须在 WEIGHTS 里，冲突会拉低总分。"""
    assert "family_vision" in WEIGHTS
    assert "lifestyle" in WEIGHTS
    assert "values" in WEIGHTS
    wants_kids = _traits(
        0.7, "secure", "direct", "acts", "collaborative", "balanced", 0.8,
        family_vision="希望有两个孩子",
    )
    dink = _traits(
        0.7, "secure", "direct", "acts", "collaborative", "balanced", 0.8,
        family_vision="倾向于丁克",
    )
    aligned = _traits(
        0.7, "secure", "direct", "acts", "collaborative", "balanced", 0.8,
        family_vision="希望有两个孩子，重视家庭",
    )
    conflict, _ = compute_score(wants_kids, dink)
    match, _ = compute_score(wants_kids, aligned)
    assert match > conflict


def test_preferred_city_boosts_displayed_score() -> None:
    from app.utils.scoring import LOCATION_MIX_WEIGHT, apply_location_fit

    boosted, bd_hit = apply_location_fit(0.80, {}, 1.0)
    missed, bd_miss = apply_location_fit(0.80, {}, 0.12)
    assert bd_hit["location"] == 1.0
    assert boosted - missed >= 0.15
    assert boosted - missed == pytest.approx(LOCATION_MIX_WEIGHT * (1.0 - 0.12), abs=1e-4)


def test_preferred_city_can_outrank_higher_remote_compat() -> None:
    from app.utils.scoring import apply_location_fit

    preferred, _ = apply_location_fit(0.70, {}, 1.0)
    remote, _ = apply_location_fit(0.85, {}, 0.12)
    assert preferred > remote
