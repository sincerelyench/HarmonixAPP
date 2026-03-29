from app.schemas.user import UserTraitItem
from app.utils.scoring import compute_score


def _traits(
    extroversion: float,
    attachment: str,
    communication: str,
    love_language: str,
    conflict: str,
    financial: str,
    marriage_priority: float,
) -> list[UserTraitItem]:
    return [
        UserTraitItem(trait_key="extroversion", trait_value=extroversion, confidence=0.9),
        UserTraitItem(trait_key="attachment_style", trait_text=attachment, confidence=0.9),
        UserTraitItem(
            trait_key="communication_style", trait_text=communication, confidence=0.9
        ),
        UserTraitItem(trait_key="love_language", trait_text=love_language, confidence=0.9),
        UserTraitItem(trait_key="conflict_style", trait_text=conflict, confidence=0.9),
        UserTraitItem(trait_key="financial_attitude", trait_text=financial, confidence=0.9),
        UserTraitItem(
            trait_key="marriage_priority", trait_value=marriage_priority, confidence=0.9
        ),
    ]


def test_compute_score_is_bounded() -> None:
    a = _traits(0.65, "secure", "direct", "acts", "collaborative", "balanced", 0.8)
    b = _traits(0.55, "secure", "expressive", "words", "collaborative", "saver", 0.7)

    score, breakdown = compute_score(a, b)

    assert 0.0 <= score <= 1.0
    assert breakdown
    assert all(0.0 <= part <= 1.0 for part in breakdown.values())


def test_compute_score_is_symmetric() -> None:
    a = _traits(0.72, "anxious", "expressive", "time", "avoidant", "saver", 0.86)
    b = _traits(0.48, "secure", "direct", "acts", "collaborative", "balanced", 0.73)

    score_ab, breakdown_ab = compute_score(a, b)
    score_ba, breakdown_ba = compute_score(b, a)

    assert score_ab == score_ba
    assert breakdown_ab == breakdown_ba
