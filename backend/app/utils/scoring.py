from typing import Literal, cast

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

# Location is the heaviest factor. The other weights are the previous
# trait weights scaled by 0.6 so the total stays 1. LLM does not set these.
WEIGHTS: dict[str, float] = {
    "location": 0.40,
    "attachment": 0.15,
    "extroversion": 0.09,
    "communication": 0.09,
    "love_language": 0.06,
    "conflict": 0.09,
    "financial": 0.06,
    "marriage_priority": 0.06,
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


def _trait_text(traits: dict[str, UserTraitItem], key: str) -> str | None:
    item = traits.get(key)
    return item.trait_text if item is not None else None


def _trait_value(traits: dict[str, UserTraitItem], key: str) -> float | None:
    item = traits.get(key)
    return item.trait_value if item is not None else None


def _as_attachment(style: str) -> Attachment | None:
    if style in {"secure", "anxious", "avoidant", "disorganized"}:
        return cast(Attachment, style)
    return None


def _attachment_score(a_style: str, b_style: str) -> float:
    row = ATTACHMENT_MATRIX[_as_attachment(a_style) or "secure"]
    other = _as_attachment(b_style)
    if other is None:
        return 0.6
    return row[other]


def _city_key(value: str | None) -> str:
    if not value:
        return ""
    city = value.strip().split(",")[0].split("，")[0].strip().replace(" ", "")
    if city.endswith("市") and len(city) > 1:
        city = city[:-1]
    return city


def location_factor(a_location: str | None, b_location: str | None) -> float:
    """1 when both cities match, 0 when they differ, 0.5 when either is missing."""
    left, right = _city_key(a_location), _city_key(b_location)
    if not left or not right:
        return 0.5
    return 1.0 if left == right else 0.0


def compute_score(
    a_traits: list[UserTraitItem],
    b_traits: list[UserTraitItem],
    a_location: str | None = None,
    b_location: str | None = None,
) -> tuple[float, dict[str, float]]:
    a = _trait_map(a_traits)
    b = _trait_map(b_traits)

    attachment = _attachment_score(
        _trait_text(a, "attachment_style") or "secure",
        _trait_text(b, "attachment_style") or "secure",
    )
    extroversion = _num_score(
        _trait_value(a, "extroversion"),
        _trait_value(b, "extroversion"),
    )
    communication = _style_score(
        "communication_style",
        _trait_text(a, "communication_style"),
        _trait_text(b, "communication_style"),
    )
    love_language = _style_score(
        "love_language",
        _trait_text(a, "love_language"),
        _trait_text(b, "love_language"),
    )
    conflict = _style_score(
        "conflict_style",
        _trait_text(a, "conflict_style"),
        _trait_text(b, "conflict_style"),
    )
    financial = _style_score(
        "financial_attitude",
        _trait_text(a, "financial_attitude"),
        _trait_text(b, "financial_attitude"),
    )
    marriage_priority = _num_score(
        _trait_value(a, "marriage_priority"),
        _trait_value(b, "marriage_priority"),
    )

    breakdown = {
        "location": round(location_factor(a_location, b_location), 4),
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
