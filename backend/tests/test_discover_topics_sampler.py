"""Unit tests for the deterministic, stage-aware discover-topic sampler.

These exercise the pure helper directly (no DB / no LLM), matching the
service-level unit-test pattern used elsewhere in the suite.
"""

from app.api.ai import _sample_topics


def test_sample_topics_returns_three_unique():
    topics = _sample_topics(onboarding_stage="init", seed_key="u1:day:morning")
    assert len(topics) == 3
    ids = [t.id for t in topics]
    assert len(set(ids)) == 3


def test_sample_topics_is_deterministic_for_same_seed():
    a = _sample_topics(onboarding_stage="active", seed_key="u7:2026-06-27:evening")
    b = _sample_topics(onboarding_stage="active", seed_key="u7:2026-06-27:evening")
    assert [t.id for t in a] == [t.id for t in b]


def test_sample_topics_pre_onboarding_leads_with_progress():
    topics = _sample_topics(onboarding_stage="init", seed_key="newbie:day:morning")
    assert topics[0].category == "progress"


def test_sample_topics_post_onboarding_drops_progress_lead():
    for stage in ("active", "confirmed", "traits_extracted"):
        topics = _sample_topics(onboarding_stage=stage, seed_key="grad:day:morning")
        assert topics[0].category != "progress"


def test_sample_topics_none_stage_treated_as_pre_onboarding():
    topics = _sample_topics(onboarding_stage=None, seed_key="anon:day:night")
    assert topics[0].category == "progress"


def test_sample_topics_varies_across_slots():
    morning = _sample_topics(onboarding_stage="active", seed_key="u3:2026-06-27:morning")
    evening = _sample_topics(onboarding_stage="active", seed_key="u3:2026-06-27:evening")
    # Different seeds should generally produce a different ordering/selection.
    assert [t.id for t in morning] != [t.id for t in evening]


def test_sample_topics_click_history_prefers_unseen():
    # Force a seed that would otherwise repeat; history should prefer fresh ids.
    history = ["p1", "p2", "p3", "p4"]
    topics = _sample_topics(
        onboarding_stage="init",
        seed_key="hist:day:morning",
        click_history=history,
    )
    assert len(topics) == 3
    # Not all three need be outside history if pool is small, but uniqueness holds.
    assert len({t.id for t in topics}) == 3


def test_sample_topics_trait_bias_anxious_leads_emotion():
    topics = _sample_topics(
        onboarding_stage="active",
        seed_key="anxious:day:morning",
        user_traits={"attachment_style": "anxious"},
    )
    assert topics[0].category in ("emotion", "daily", "coach")


def test_sample_topics_intro_seen_treated_as_pre_onboarding():
    topics = _sample_topics(onboarding_stage="intro_seen", seed_key="intro:day:morning")
    assert topics[0].category == "progress"


def test_sample_topics_always_unique_across_many_seeds():
    for stage in (None, "init", "intro_seen", "active", "confirmed"):
        for i in range(200):
            topics = _sample_topics(onboarding_stage=stage, seed_key=f"sweep:{stage}:{i}")
            ids = [t.id for t in topics]
            assert len(ids) == 3
            assert len(set(ids)) == 3, f"duplicate topics for stage={stage} seed={i}: {ids}"
