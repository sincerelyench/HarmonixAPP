from typing import Literal

from app.schemas.user import UserTraitItem

Attachment = Literal["secure", "anxious", "avoidant", "disorganized"]


ATTACHMENT_MATRIX: dict[Attachment, dict[Attachment, float]] = {
    "secure": {"secure": 1.0, "anxious": 0.82, "avoidant": 0.78, "disorganized": 0.6},
    "anxious": {
        "secure": 0.82,
        "anxious": 0.64,
        "avoidant": 0.38,
        "disorganized": 0.45,
    },
    "avoidant": {
        "secure": 0.78,
        "anxious": 0.38,
        "avoidant": 0.58,
        "disorganized": 0.4,
    },
    "disorganized": {
        "secure": 0.6,
        "anxious": 0.45,
        "avoidant": 0.4,
        "disorganized": 0.3,
    },
}

STYLE_COMPATIBILITY: dict[str, dict[str, float]] = {
    "communication_style": {
        # Same-style pairings
        "direct:direct": 1.0,
        "expressive:expressive": 0.92,
        "indirect:indirect": 0.88,
        "reserved:reserved": 0.85,
        # Cross-style pairings (normalized: always low:high alphabetically)
        "direct:expressive": 0.85,
        "indirect:reserved": 0.85,
        "direct:indirect": 0.72,
        "direct:reserved": 0.68,
        "expressive:indirect": 0.70,
        "expressive:reserved": 0.65,
    },
    "love_language": {
        "words:words": 1.0,
        "acts:acts": 1.0,
        "gifts:gifts": 1.0,
        "time:time": 1.0,
        "touch:touch": 1.0,
        # Complementary cross-pairings
        "acts:words": 0.78,
        "acts:time": 0.80,
        "gifts:words": 0.72,
        "time:words": 0.75,
        "acts:touch": 0.74,
        "time:touch": 0.73,
        "gifts:time": 0.68,
        "acts:gifts": 0.65,
        "gifts:touch": 0.62,
        "touch:words": 0.70,
    },
    "conflict_style": {
        "collaborative:collaborative": 1.0,
        "accommodating:accommodating": 0.78,
        "avoidant:avoidant": 0.60,
        "competitive:competitive": 0.42,
        # Cross-style pairings
        "accommodating:collaborative": 0.84,
        "avoidant:collaborative": 0.65,
        "collaborative:competitive": 0.55,
        "accommodating:avoidant": 0.62,
        "accommodating:competitive": 0.48,
        "avoidant:competitive": 0.35,
    },
    "financial_attitude": {
        "saver:saver": 1.0,
        "balanced:balanced": 1.0,
        "spender:spender": 0.72,
        "risk_taker:risk_taker": 0.70,
        # Cross-pairings
        "balanced:saver": 0.82,
        "balanced:spender": 0.75,
        "balanced:risk_taker": 0.72,
        "risk_taker:saver": 0.52,
        "saver:spender": 0.45,
        "risk_taker:spender": 0.60,
    },
}

WEIGHTS: dict[str, float] = {
    "attachment": 0.25,
    "extroversion": 0.15,
    "communication": 0.15,
    "love_language": 0.1,
    "conflict": 0.15,
    "financial": 0.1,
    "marriage_priority": 0.1,
}


def _normalize_pair(a: str, b: str) -> tuple[str, str]:
    return (a, b) if a <= b else (b, a)


def _style_score(kind: str, a: str | None, b: str | None) -> float:
    if not a or not b:
        return 0.5
    matrix = STYLE_COMPATIBILITY.get(kind, {})
    p1, p2 = _normalize_pair(a, b)
    key = f"{p1}:{p2}"
    if key in matrix:
        return matrix[key]
    return 1.0 if a == b else 0.7


def _num_score(a: float | None, b: float | None) -> float:
    if a is None or b is None:
        return 0.5
    return max(0.0, 1.0 - abs(a - b))


def _trait_map(traits: list[UserTraitItem]) -> dict[str, UserTraitItem]:
    return {t.trait_key: t for t in traits}


def compute_score(
    a_traits: list[UserTraitItem], b_traits: list[UserTraitItem]
) -> tuple[float, dict[str, float]]:
    a = _trait_map(a_traits)
    b = _trait_map(b_traits)

    a_attach = (
        a.get("attachment_style").trait_text if a.get("attachment_style") else None
    ) or "secure"
    b_attach = (
        b.get("attachment_style").trait_text if b.get("attachment_style") else None
    ) or "secure"
    attachment = ATTACHMENT_MATRIX.get(a_attach, ATTACHMENT_MATRIX["secure"]).get(
        b_attach, 0.6
    )

    extroversion = _num_score(
        a.get("extroversion").trait_value if a.get("extroversion") else None,
        b.get("extroversion").trait_value if b.get("extroversion") else None,
    )

    communication = _style_score(
        "communication_style",
        a.get("communication_style").trait_text
        if a.get("communication_style")
        else None,
        b.get("communication_style").trait_text
        if b.get("communication_style")
        else None,
    )
    love_language = _style_score(
        "love_language",
        a.get("love_language").trait_text if a.get("love_language") else None,
        b.get("love_language").trait_text if b.get("love_language") else None,
    )
    conflict = _style_score(
        "conflict_style",
        a.get("conflict_style").trait_text if a.get("conflict_style") else None,
        b.get("conflict_style").trait_text if b.get("conflict_style") else None,
    )
    financial = _style_score(
        "financial_attitude",
        a.get("financial_attitude").trait_text if a.get("financial_attitude") else None,
        b.get("financial_attitude").trait_text if b.get("financial_attitude") else None,
    )
    marriage_priority = _num_score(
        a.get("marriage_priority").trait_value if a.get("marriage_priority") else None,
        b.get("marriage_priority").trait_value if b.get("marriage_priority") else None,
    )

    breakdown = {
        "attachment": round(attachment, 4),
        "extroversion": round(extroversion, 4),
        "communication": round(communication, 4),
        "love_language": round(love_language, 4),
        "conflict": round(conflict, 4),
        "financial": round(financial, 4),
        "marriage_priority": round(marriage_priority, 4),
    }
    total = round(sum(breakdown[k] * WEIGHTS[k] for k in WEIGHTS), 4)
    return total, breakdown
