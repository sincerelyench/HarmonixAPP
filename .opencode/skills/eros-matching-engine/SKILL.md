---
name: harmonix-matching-engine
description: Deterministic match scoring algorithm for Harmonix — trait compatibility weights, attachment matrix, scoring functions, ANN recall pipeline, and decision engine stage rules
license: MIT
compatibility: opencode
metadata:
  project: harmonix
  layer: services
---

## Core Principle

**Matching is 100% deterministic and LLM-free.**

- Matching must be explainable: every score must decompose into per-factor contributions
- Matching must be reproducible: same inputs always produce same output
- LLM is only invoked *after* scoring to generate a human-readable explanation of an already-computed score

## Pipeline

```
user_id
  ↓
1. Redis cache check (matches:{user_id}, TTL 15min)
  ↓ miss
2. Load user's traits from user_traits table
  ↓
3. pgvector ANN search → top-50 embedding-similar candidates
  ↓
4. For each candidate: load traits → compute_score()
  ↓
5. Sort by score DESC, take top-10
  ↓
6. Persist to matches table using canonical pair `(user_low, user_high)` (upsert)
  ↓
7. Write to Redis cache
  ↓
8. Return ranked list with per-factor score breakdown
```

## Trait Data Model (Input to Scorer)

```python
@dataclass
class UserTraits:
    user_id: int
    extroversion: float           # 0.0–1.0
    attachment_style: str         # secure|anxious|avoidant|disorganized
    communication_style: str      # direct|indirect|expressive|reserved
    love_language: str            # words|acts|gifts|time|touch
    conflict_style: str           # collaborative|avoidant|competitive|accommodating
    financial_attitude: str       # saver|spender|balanced|risk_taker
    family_vision: str            # free text
    lifestyle: str                # adventurous|homebody|balanced|social
    marriage_priority: float      # 0.0–1.0
    values: list[str]             # top 3 life values
```

## Scoring Weights

Total score sums to 1.0 across all factors:

| Factor | Weight | Notes |
|---|---|---|
| Attachment style compatibility | 0.25 | Matrix-based (see below) |
| Communication style compatibility | 0.15 | Matrix-based |
| Conflict style compatibility | 0.15 | Matrix-based |
| Extroversion similarity | 0.15 | `1 - abs(a - b)` |
| Love language compatibility | 0.10 | Matrix-based |
| Financial attitude alignment | 0.10 | Matrix-based |
| Marriage priority alignment | 0.10 | `1 - abs(a - b)` |

## Attachment Style Compatibility Matrix

Research-based pairings (not symmetric in all cases):

```python
ATTACHMENT_MATRIX: dict[tuple[str, str], float] = {
    ("secure",       "secure"):       1.0,
    ("secure",       "anxious"):      0.7,
    ("secure",       "avoidant"):     0.6,
    ("secure",       "disorganized"): 0.5,
    ("anxious",      "secure"):       0.7,
    ("anxious",      "anxious"):      0.3,
    ("anxious",      "avoidant"):     0.2,  # high conflict pairing
    ("anxious",      "disorganized"): 0.3,
    ("avoidant",     "secure"):       0.6,
    ("avoidant",     "anxious"):      0.2,
    ("avoidant",     "avoidant"):     0.5,
    ("avoidant",     "disorganized"): 0.3,
    ("disorganized", "secure"):       0.5,
    ("disorganized", "anxious"):      0.3,
    ("disorganized", "avoidant"):     0.3,
    ("disorganized", "disorganized"): 0.2,
}
```

## Communication Style Matrix

```python
COMMUNICATION_MATRIX: dict[tuple[str, str], float] = {
    ("direct",      "direct"):      1.0,
    ("direct",      "indirect"):    0.4,
    ("direct",      "expressive"):  0.8,
    ("direct",      "reserved"):    0.5,
    ("indirect",    "indirect"):    0.7,
    ("indirect",    "expressive"):  0.5,
    ("indirect",    "reserved"):    0.8,
    ("expressive",  "expressive"):  0.9,
    ("expressive",  "reserved"):    0.4,
    ("reserved",    "reserved"):    0.8,
}

def matrix_score(matrix, a: str, b: str) -> float:
    """Symmetric lookup with fallback to 0.5."""
    return matrix.get((a, b)) or matrix.get((b, a)) or 0.5
```

## Full Scoring Function

```python
# utils/scoring.py

WEIGHTS = {
    "attachment":    0.25,
    "communication": 0.15,
    "conflict":      0.15,
    "extroversion":  0.15,
    "love_language": 0.10,
    "financial":     0.10,
    "marriage":      0.10,
}

def compute_score(a: UserTraits, b: UserTraits) -> dict:
    """
    Returns total score and per-factor breakdown.
    All factor scores are 0.0–1.0; total is weighted sum.
    """
    factors = {
        "attachment":    matrix_score(ATTACHMENT_MATRIX, a.attachment_style, b.attachment_style),
        "communication": matrix_score(COMMUNICATION_MATRIX, a.communication_style, b.communication_style),
        "conflict":      matrix_score(CONFLICT_MATRIX, a.conflict_style, b.conflict_style),
        "extroversion":  1.0 - abs(a.extroversion - b.extroversion),
        "love_language": matrix_score(LOVE_LANGUAGE_MATRIX, a.love_language, b.love_language),
        "financial":     matrix_score(FINANCIAL_MATRIX, a.financial_attitude, b.financial_attitude),
        "marriage":      1.0 - abs(a.marriage_priority - b.marriage_priority),
    }

    total = sum(factors[k] * WEIGHTS[k] for k in factors)

    return {
        "total": round(total, 4),
        "factors": {k: round(v, 4) for k, v in factors.items()},
    }
```

The `factors` dict is stored as `score_breakdown` in the `matches` table, and LLM-generated explanation text is stored in `ai_reason_text`.

## Decision Engine Rules

Stage transitions are purely rule-based — no LLM:

```python
def should_prompt_heartbeat(score: float, user_a_active: bool, user_b_active: bool) -> bool:
    return score >= 0.80 and user_a_active and user_b_active

def apply_heartbeat(match_id: int, confirmed_by: set[int], both_user_ids: set[int]) -> str:
    """Returns new match status."""
    if confirmed_by == both_user_ids:
        return "heartbeat"   # both confirmed → exclusive mode
    return "mutual"          # one confirmed
```

On `heartbeat` status:
- Both users are removed from active candidate pools of all other matches
- Their `onboarding_stage` remains `active` but match engine skips them

## Match Status Lifecycle

```
pending → mutual → heartbeat → closed
              ↑
       (one confirms)
```

- `pending` — system-generated, neither user has acted
- `mutual` — one user has confirmed interest
- `heartbeat` — both confirmed, entering exclusive focus mode
- `closed` — match ended (no mutual interest, or relationship ended)

## Cache Invalidation

Invalidate `matches:{user_id}` when:
1. User's traits are re-extracted (trait extraction pipeline)
2. A heartbeat is confirmed for the user (their pool changes)
3. Manually triggered via admin endpoint

Never serve stale match results longer than 15 minutes.

## Explainability

Every match response must include a score breakdown:

```json
{
  "user_id": 42,
  "score": 0.847,
  "factors": {
    "attachment": 0.70,
    "communication": 0.80,
    "conflict": 0.75,
    "extroversion": 0.90,
    "love_language": 0.60,
    "financial": 0.80,
    "marriage": 0.95
  },
  "ai_reason_text": "你们都重视稳定的沟通和长期承诺，在冲突处理和婚姻优先级上高度一致。"
}
```

The `ai_reason_text` string is generated by LLM using the `factors` dict as input — the LLM explains the numbers, it does not compute them.

## Canonical Match Pair

All match records must use canonical ordering to prevent duplicates:

```python
def canonical_pair(user_x: int, user_y: int) -> tuple[int, int]:
    if user_x == user_y:
        raise ValueError("self-match is not allowed")
    return (user_x, user_y) if user_x < user_y else (user_y, user_x)
```

Store and query only `(user_low, user_high)`.
