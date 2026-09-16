from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Iterable, Literal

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
    "lifestyle": {
        "adventurous:adventurous": 1.0,
        "balanced:balanced": 1.0,
        "homebody:homebody": 1.0,
        "social:social": 1.0,
        "adventurous:social": 0.82,
        "balanced:social": 0.80,
        "adventurous:balanced": 0.78,
        "balanced:homebody": 0.78,
        "homebody:social": 0.48,
        "adventurous:homebody": 0.38,
    },
}

WEIGHTS: dict[str, float] = {
    "attachment": 0.16,
    "extroversion": 0.10,
    "communication": 0.12,
    "love_language": 0.08,
    "conflict": 0.12,
    "financial": 0.08,
    "marriage_priority": 0.08,
    "lifestyle": 0.10,
    "values": 0.08,
    "family_vision": 0.08,
}

# Trait-compatibility mix vs bidirectional attraction. Attraction only mixes
# into the displayed score when at least one side stated ideals/priorities or
# a family-vision keyword conflict is present. Otherwise attraction stays 0.5
# in the breakdown (unknown) and does not dilute a complete trait score.
COMPAT_MIX_WEIGHT = 0.65
ATTRACTION_MIX_WEIGHT = 0.35
COMPLETENESS_FLOOR = 0.45
COMPLETENESS_SPAN = 0.55
CORE_DIM_COUNT = 10
# Preferred-city mix into the displayed score (viewer prefs vs candidate city).
# 0.20 is large vs the old +0.05 ranking-only bump so same-city prefs can
# outrank a moderately higher remote compat score.
LOCATION_MIX_WEIGHT = 0.20
LOCATION_MISS = 0.12
BREAKDOWN_EXTRA_KEYS: tuple[str, ...] = ("attraction", "completeness")

# Keyword conflicts used as a soft attraction penalty (not a hard filter).
_FAMILY_CONFLICTS: tuple[tuple[frozenset[str], frozenset[str]], ...] = (
    (
        frozenset({"要孩子", "想要孩子", "两个孩子", "生孩子", "生育", "希望有孩子"}),
        frozenset({"丁克", "不要孩子", "不生", "不婚育"}),
    ),
    (
        frozenset({"想结婚", "尽快结婚", "期待婚姻"}),
        frozenset({"不婚", "不想结婚"}),
    ),
)
_FAMILY_CONFLICT_PENALTY = 0.2
_FAMILY_CONFLICT_CAP = 0.4
_TOKEN_SPLIT_RE = re.compile(r"[,，、;；/|\s]+")
_EXTRA_TRAIT_KEYS = ("family_vision", "lifestyle", "values")


@dataclass(frozen=True)
class ArchiveSignals:
    """Deterministic archive signals consumed by matching (no LLM)."""

    self_profile: tuple[str, ...] = ()
    ideal_partner_profile: tuple[str, ...] = ()
    relationship_priorities: tuple[str, ...] = ()
    extra_text: tuple[str, ...] = ()

    def has_seeker_prefs(self) -> bool:
        return bool(self.ideal_partner_profile or self.relationship_priorities)


def _clean_phrases(items: Iterable[str] | None) -> tuple[str, ...]:
    return tuple(str(x).strip() for x in (items or []) if str(x).strip())


def archive_from_profile(
    self_profile: list[str] | None = None,
    ideal_partner_profile: list[str] | None = None,
    relationship_priorities: list[str] | None = None,
    extra_text: list[str] | None = None,
) -> ArchiveSignals:
    return ArchiveSignals(
        self_profile=_clean_phrases(self_profile),
        ideal_partner_profile=_clean_phrases(ideal_partner_profile),
        relationship_priorities=_clean_phrases(relationship_priorities),
        extra_text=_clean_phrases(extra_text),
    )


def archive_from_traits(traits: list[UserTraitItem]) -> ArchiveSignals:
    extra: list[str] = []
    mapped = _trait_map(traits)
    for key in _EXTRA_TRAIT_KEYS:
        item = mapped.get(key)
        if item is not None and item.trait_text and item.trait_text.strip():
            extra.append(item.trait_text.strip())
    return ArchiveSignals(extra_text=tuple(extra))


def merge_archive_signals(
    profile: ArchiveSignals | None,
    traits: list[UserTraitItem],
) -> ArchiveSignals:
    from_traits = archive_from_traits(traits)
    if profile is None:
        return from_traits
    return ArchiveSignals(
        self_profile=profile.self_profile,
        ideal_partner_profile=profile.ideal_partner_profile,
        relationship_priorities=profile.relationship_priorities,
        extra_text=profile.extra_text + from_traits.extra_text,
    )


def completeness_factor(completeness: float) -> float:
    return COMPLETENESS_FLOOR + COMPLETENESS_SPAN * completeness


def compose_match_score(
    *,
    compat: float,
    attraction: float,
    completeness: float,
    has_attraction_signal: bool,
) -> float:
    """Single mix used by compute_score and tests. Completeness always applies."""
    factor = completeness_factor(completeness)
    if has_attraction_signal:
        mixed = COMPAT_MIX_WEIGHT * compat + ATTRACTION_MIX_WEIGHT * attraction
    else:
        mixed = compat
    return round(max(0.0, min(1.0, factor * mixed)), 4)


def viewer_location_fit(
    preferred_locations: list[str] | None,
    candidate_location: str | None,
) -> float | None:
    """1.0 if candidate city is in the viewer's preferred list; None if no prefs."""
    if not preferred_locations:
        return None
    if not candidate_location:
        return 0.25
    return 1.0 if candidate_location in preferred_locations else LOCATION_MISS


def apply_location_fit(
    score: float,
    breakdown: dict[str, float],
    location_fit: float | None,
) -> tuple[float, dict[str, float]]:
    """Fold preferred-city fit into the displayed score. No prefs → leave score."""
    updated = dict(breakdown)
    if location_fit is None:
        updated["location"] = 0.5
        return score, updated
    fit = round(max(0.0, min(1.0, location_fit)), 4)
    updated["location"] = fit
    mixed = (1.0 - LOCATION_MIX_WEIGHT) * score + LOCATION_MIX_WEIGHT * fit
    return round(max(0.0, min(1.0, mixed)), 4), updated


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


def _trait_text(mapped: dict[str, UserTraitItem], key: str) -> str | None:
    item = mapped.get(key)
    if item is None or not item.trait_text:
        return None
    text = item.trait_text.strip()
    return text or None


def _trait_value(mapped: dict[str, UserTraitItem], key: str) -> float | None:
    item = mapped.get(key)
    if item is None:
        return None
    return item.trait_value


def _known_attachment(text: str | None) -> Attachment | None:
    if text in ATTACHMENT_MATRIX:
        return text  # type: ignore[return-value]
    return None


def _normalize_text(text: str) -> str:
    return text.strip().lower()


def _tokens(phrases: Iterable[str]) -> list[str]:
    tokens: list[str] = []
    seen: set[str] = set()
    for raw in phrases:
        if not raw:
            continue
        phrase = _normalize_text(str(raw))
        if not phrase:
            continue
        parts = [phrase, *(_TOKEN_SPLIT_RE.split(phrase))]
        for part in parts:
            part = part.strip()
            if len(part) < 2 or part in seen:
                continue
            seen.add(part)
            tokens.append(part)
    return tokens


def _target_bits(archive: ArchiveSignals, traits: list[UserTraitItem]) -> list[str]:
    bits = [
        *archive.self_profile,
        *archive.extra_text,
    ]
    for trait in traits:
        if trait.trait_text:
            bits.append(trait.trait_text)
        if trait.trait_key:
            bits.append(trait.trait_key)
    return bits


def _blob(parts: Iterable[str]) -> str:
    return " ".join(_normalize_text(part) for part in parts if part and str(part).strip())


def _one_way_attraction(
    seeker: ArchiveSignals,
    target: ArchiveSignals,
    target_traits: list[UserTraitItem],
) -> float | None:
    seeker_tokens = _tokens(
        [*seeker.ideal_partner_profile, *seeker.relationship_priorities]
    )
    if not seeker_tokens:
        return None
    blob = _blob(_target_bits(target, target_traits))
    hits = sum(1 for token in seeker_tokens if token in blob)
    rate = hits / len(seeker_tokens)
    return max(0.0, min(1.0, 0.15 + 0.85 * rate))


def _token_overlap_score(a_text: str | None, b_text: str | None) -> float:
    """Symmetric overlap over phrase tokens. Missing → 0.5."""
    if not a_text or not b_text:
        return 0.5
    a_toks = set(_tokens([a_text]))
    b_toks = set(_tokens([b_text]))
    if not a_toks or not b_toks:
        return 0.5
    inter = float(len(a_toks & b_toks))
    extra = 0.0
    for token in a_toks:
        for other in b_toks:
            if token == other:
                continue
            if len(token) >= 2 and len(other) >= 2 and (
                token in other or other in token
            ):
                extra += 0.5
    union = len(a_toks | b_toks)
    return max(0.0, min(1.0, (inter + extra) / union))


def _family_vision_score(a_text: str | None, b_text: str | None) -> float:
    if not a_text or not b_text:
        return 0.5
    a_norm = _normalize_text(a_text)
    b_norm = _normalize_text(b_text)
    penalty = _family_conflict_penalty(a_norm, b_norm)
    if penalty:
        return max(0.0, 0.22 - (penalty - _FAMILY_CONFLICT_PENALTY) * 0.5)
    overlap = _token_overlap_score(a_text, b_text)
    return round(0.35 + 0.65 * overlap, 4)


def _family_conflict_penalty(a_blob: str, b_blob: str) -> float:
    penalty = 0.0
    for left, right in _FAMILY_CONFLICTS:
        a_left = any(token in a_blob for token in left)
        a_right = any(token in a_blob for token in right)
        b_left = any(token in b_blob for token in left)
        b_right = any(token in b_blob for token in right)
        if (a_left and b_right) or (a_right and b_left):
            penalty += _FAMILY_CONFLICT_PENALTY
    return min(penalty, _FAMILY_CONFLICT_CAP)


def _attraction_score(
    a_sig: ArchiveSignals,
    b_sig: ArchiveSignals,
    a_traits: list[UserTraitItem],
    b_traits: list[UserTraitItem],
) -> tuple[float, bool]:
    toward_b = _one_way_attraction(a_sig, b_sig, b_traits)
    toward_a = _one_way_attraction(b_sig, a_sig, a_traits)
    raw: float
    if toward_b is None and toward_a is None:
        raw = 0.5
        has_pref_signal = False
    elif toward_b is None:
        raw = toward_a if toward_a is not None else 0.5
        has_pref_signal = True
    elif toward_a is None:
        raw = toward_b if toward_b is not None else 0.5
        has_pref_signal = True
    else:
        raw = (toward_b + toward_a) / 2
        has_pref_signal = True

    a_blob = _blob(
        [
            *a_sig.self_profile,
            *a_sig.ideal_partner_profile,
            *a_sig.relationship_priorities,
            *a_sig.extra_text,
            *[t.trait_text for t in a_traits if t.trait_text],
        ]
    )
    b_blob = _blob(
        [
            *b_sig.self_profile,
            *b_sig.ideal_partner_profile,
            *b_sig.relationship_priorities,
            *b_sig.extra_text,
            *[t.trait_text for t in b_traits if t.trait_text],
        ]
    )
    penalty = _family_conflict_penalty(a_blob, b_blob)
    if penalty:
        raw = max(0.0, raw - penalty)
        has_pref_signal = True
    return raw, has_pref_signal


def compute_score(
    a_traits: list[UserTraitItem],
    b_traits: list[UserTraitItem],
    *,
    a_archive: ArchiveSignals | None = None,
    b_archive: ArchiveSignals | None = None,
) -> tuple[float, dict[str, float]]:
    a = _trait_map(a_traits)
    b = _trait_map(b_traits)
    a_sig = merge_archive_signals(a_archive, a_traits)
    b_sig = merge_archive_signals(b_archive, b_traits)

    a_attach = _known_attachment(_trait_text(a, "attachment_style"))
    b_attach = _known_attachment(_trait_text(b, "attachment_style"))
    if a_attach is not None and b_attach is not None:
        attachment = ATTACHMENT_MATRIX[a_attach][b_attach]
        attachment_present = True
    else:
        # Missing / unknown attachment is incomplete, not a silent secure default.
        attachment = 0.5
        attachment_present = False

    a_ext = _trait_value(a, "extroversion")
    b_ext = _trait_value(b, "extroversion")
    extroversion = _num_score(a_ext, b_ext)

    a_comm = _trait_text(a, "communication_style")
    b_comm = _trait_text(b, "communication_style")
    communication = _style_score("communication_style", a_comm, b_comm)

    a_love = _trait_text(a, "love_language")
    b_love = _trait_text(b, "love_language")
    love_language = _style_score("love_language", a_love, b_love)

    a_conflict = _trait_text(a, "conflict_style")
    b_conflict = _trait_text(b, "conflict_style")
    conflict = _style_score("conflict_style", a_conflict, b_conflict)

    a_fin = _trait_text(a, "financial_attitude")
    b_fin = _trait_text(b, "financial_attitude")
    financial = _style_score("financial_attitude", a_fin, b_fin)

    a_mp = _trait_value(a, "marriage_priority")
    b_mp = _trait_value(b, "marriage_priority")
    marriage_priority = _num_score(a_mp, b_mp)

    a_life = _trait_text(a, "lifestyle")
    b_life = _trait_text(b, "lifestyle")
    lifestyle = _style_score("lifestyle", a_life, b_life)

    a_values = _trait_text(a, "values")
    b_values = _trait_text(b, "values")
    values = _token_overlap_score(a_values, b_values)

    a_family = _trait_text(a, "family_vision")
    b_family = _trait_text(b, "family_vision")
    family_vision = _family_vision_score(a_family, b_family)

    present = 0
    if attachment_present:
        present += 1
    if a_ext is not None and b_ext is not None:
        present += 1
    if a_comm and b_comm:
        present += 1
    if a_love and b_love:
        present += 1
    if a_conflict and b_conflict:
        present += 1
    if a_fin and b_fin:
        present += 1
    if a_mp is not None and b_mp is not None:
        present += 1
    if a_life and b_life:
        present += 1
    if a_values and b_values:
        present += 1
    if a_family and b_family:
        present += 1
    completeness = present / CORE_DIM_COUNT

    breakdown = {
        "attachment": round(attachment, 4),
        "extroversion": round(extroversion, 4),
        "communication": round(communication, 4),
        "love_language": round(love_language, 4),
        "conflict": round(conflict, 4),
        "financial": round(financial, 4),
        "marriage_priority": round(marriage_priority, 4),
        "lifestyle": round(lifestyle, 4),
        "values": round(values, 4),
        "family_vision": round(family_vision, 4),
    }
    compat = sum(breakdown[k] * WEIGHTS[k] for k in WEIGHTS)
    attraction, has_attraction_signal = _attraction_score(
        a_sig, b_sig, a_traits, b_traits
    )
    attraction = round(attraction, 4)
    completeness = round(completeness, 4)
    breakdown["attraction"] = attraction
    breakdown["completeness"] = completeness
    total = compose_match_score(
        compat=compat,
        attraction=attraction,
        completeness=completeness,
        has_attraction_signal=has_attraction_signal,
    )
    return total, breakdown
