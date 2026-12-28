from __future__ import annotations

from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

from app.api.deps import get_current_user
from app.db.database import get_db_session
from app.main import app
from app.schemas.profile_field import (
    CandidateSignal,
    ProfileTurnOutput,
    ProfileTurnResponse,
    validate_turn_output,
)
from app.services import profile_turn_service as turn_service_module
from app.services.profile_field_rules import (
    apply_conversational_rules,
    next_question_after_turn,
)
from app.services.profile_fields import (
    ProfileFieldValidationError,
    build_coverage_matrix,
    check_inference_guard,
    load_registry,
    select_next_question,
    safe_match_context,
)


def _output(**overrides) -> ProfileTurnOutput:
    payload = {
        "assistant_message": "我在听，能具体说说吗？",
        "next_action": "ask",
        "candidate_signals": [],
        "coverage_updates": [],
        "confirmation_items": [],
        "safety_flag": False,
    }
    payload.update(overrides)
    return ProfileTurnOutput.model_validate(payload)


def _update(field_key, value, status="candidate", source_type="D", **extra):
    return {
        "field_key": field_key,
        "value": value,
        "status": status,
        "source_type": source_type,
        "evidence_turn_ids": ["t1"],
        **extra,
    }


# ── Registry / coverage / schema ─────────────────────────────────────────────


def test_registry_has_100_required_plus_2_optional_fields_across_32_groups() -> None:
    registry = load_registry()
    fields = registry["fields"]
    key_set = {f["field_key"] for f in fields}

    assert len(fields) == 102
    assert sum(1 for f in fields if f["required"]) == 100
    assert {f["field_key"] for f in fields if not f["required"]} == {
        "assets_debt",
        "mortgage",
    }
    assert {f["question_no"] for f in fields} == {f"{i:02d}" for i in range(1, 33)}
    assert {f["profile_layer"] for f in fields} == {"O", "A", "F"}
    assert all(f["skippable"] for f in fields)
    for required_key in (
        "age", "city", "personal_income", "target_household_income",
        "children_intent", "marriage_intent", "relationship_count",
        "partner_income_preference", "dealbreakers", "emotional_needs",
    ):
        assert required_key in key_set
    assert set(registry["statuses"]) == {
        "unknown", "candidate", "confirmed", "disputed", "skipped", "not_applicable"
    }


def test_coverage_matrix_marks_missing_fields_unknown_and_counts_statuses() -> None:
    stored = {
        "age": {
            "status": "confirmed", "value": 30, "source_type": "D",
            "evidence_turn_ids": ["t1"], "consent_scope": ["onboarding", "matching"],
            "visibility": "match_summary",
        },
        "personal_income": {
            "status": "skipped", "value": None, "source_type": "D",
            "evidence_turn_ids": ["t2"], "consent_scope": ["onboarding"],
            "visibility": "private",
        },
    }
    matrix = build_coverage_matrix(stored)
    assert matrix["total_fields"] == 102
    assert matrix["counts"]["confirmed"] == 2 - 1  # age only (optional duplicate none)
    assert matrix["counts"]["skipped"] == 1
    assert "city" in matrix["missing_required"]
    assert "personal_income" not in matrix["missing_required"]
    by_key = {row["field_key"]: row for row in matrix["fields"]}
    assert by_key["city"]["status"] == "unknown"
    assert by_key["personal_income"]["status"] == "skipped"


def test_structured_output_contract_requires_all_fields_and_rejects_unknown_field() -> None:
    with pytest.raises(ProfileFieldValidationError):
        validate_turn_output({"assistant_message": "hi", "next_action": "ask"})

    with pytest.raises(ProfileFieldValidationError):
        validate_turn_output(
            {
                "assistant_message": "hi",
                "next_action": "ask",
                "candidate_signals": [],
                "coverage_updates": [],
                "confirmation_items": [],
                "safety_flag": False,
                "unexpected": "x",
            }
        )

    with pytest.raises(ProfileFieldValidationError):
        validate_turn_output(
            {
                "assistant_message": "hi",
                "next_action": "ask",
                "candidate_signals": [{"field_key": "not_a_field", "value": "x"}],
                "coverage_updates": [],
                "confirmation_items": [],
                "safety_flag": False,
            },
            current_turn_id="t1",
        )


def test_inference_guards_block_forbidden_cross_field_inference() -> None:
    with pytest.raises(ProfileFieldValidationError):
        check_inference_guard("personal_income", inferred_from=["occupation"])
    with pytest.raises(ProfileFieldValidationError):
        check_inference_guard("financial_status", inferred_from=["school"])
    with pytest.raises(ProfileFieldValidationError):
        check_inference_guard("children_intent", inferred_from=["age"])
    with pytest.raises(ProfileFieldValidationError):
        check_inference_guard(
            "personal_income", evidence_text="希望家庭年收入50万，两个人一起努力"
        )

    # Direct user statement with explicit personal markers is allowed.
    check_inference_guard("personal_income", evidence_text="我月薪两万")


def test_validate_turn_output_injects_current_turn_id_as_evidence() -> None:
    output = validate_turn_output(
        {
            "assistant_message": "好的",
            "next_action": "ask",
            "candidate_signals": [{"field_key": "city", "value": "杭州"}],
            "coverage_updates": [],
            "confirmation_items": [],
            "safety_flag": False,
        },
        current_turn_id="turn-123",
    )
    assert output.candidate_signals[0].evidence_turn_ids == ["turn-123"]


# ── Acceptance A–G ───────────────────────────────────────────────────────────


def test_acceptance_a_entry_topic_stays_on_character_behavior() -> None:
    entry = next(
        e for e in load_registry()["entry_topics"] if e["entry_key"] == "movie_role"
    )
    assert "角色" in entry["opening_question"]
    assert "age" in entry["never_open_with"]
    assert "education" in entry["never_open_with"]

    next_q = select_next_question({}, entry_key="movie_role")
    assert next_q["field_key"] in entry["target_fields"]
    assert next_q["field_key"] not in {"age", "origin", "education", "school"}
    assert "角色" in (next_q.get("entry_followup_strategy") or "")

    states = {
        key: {"status": "confirmed", "value": "x"} for key in entry["target_fields"]
    }
    exhausted = select_next_question(states, entry_key="movie_role")
    assert exhausted["field_key"] not in {"age", "origin", "education", "school"}
    assert exhausted["entry_key"] == "movie_role"


def test_acceptance_b_no_relationship_marks_na_and_offers_alternatives() -> None:
    states = {}
    raw = _output(
        coverage_updates=[
            _update("relationship_count", 0, "confirmed"),
            _update("breakup_reason", "性格不合", "confirmed"),
        ],
        confirmation_items=[
            {"field_key": "breakup_reason", "prompt": "上一段为什么分手？"}
        ],
    )
    ruled = apply_conversational_rules(
        raw, message="我没有谈过恋爱，没有恋爱经历", states=states, turn_id="t1"
    )
    by_key = {u.field_key: u for u in ruled.coverage_updates}
    assert by_key["relationship_count"].status == "confirmed"
    assert by_key["relationship_count"].value == 0
    for key in ("relationship_durations", "breakup_reason", "lessons_learned"):
        assert by_key[key].status == "not_applicable"
        assert by_key[key].value is None
    assert all(c.field_key != "breakup_reason" for c in ruled.confirmation_items)
    assert ruled.next_action == "alt_topic"
    assert "前任" in ruled.assistant_message and "不会追问" in ruled.assistant_message

    states_after = {
        key: {"status": u.status, "value": u.value} for key, u in by_key.items()
    }
    next_q = next_question_after_turn(
        states, entry_key=None, next_action=ruled.next_action, states_after=states_after
    )
    assert next_q["field_key"] not in {
        "breakup_reason", "relationship_durations", "lessons_learned"
    }
    assert next_q["field_key"] in {"single_reason", "preferred_dynamics", "ideal_life", "hobbies"}


def test_acceptance_c_abstract_claim_requires_example_not_confirmed() -> None:
    raw = _output(
        coverage_updates=[_update("strengths", "成熟", "confirmed")],
        next_action="confirm",
    )
    ruled = apply_conversational_rules(
        raw, message="我很成熟", states={}, turn_id="t1"
    )
    strength_updates = [u for u in ruled.coverage_updates if u.field_key == "strengths"]
    assert strength_updates
    assert all(u.status == "candidate" for u in strength_updates)
    assert not any(
        u.status == "confirmed" for u in ruled.coverage_updates
        if u.field_key in {"strengths", "self_description"}
    )
    assert ruled.next_action == "follow_up_example"
    assert any("例子" in c.prompt for c in ruled.confirmation_items)
    assert "例子" in ruled.assistant_message

    next_q = next_question_after_turn(
        {},
        entry_key=None,
        next_action=ruled.next_action,
        states_after={
            u.field_key: {"status": u.status, "value": u.value}
            for u in ruled.coverage_updates
        },
    )
    assert next_q["field_key"] == "self_description"
    assert "例子" in next_q["question"]


def test_acceptance_d_income_skip_stays_skipped_and_never_autofills() -> None:
    # Inferring income from occupation fails schema validation before rules.
    with pytest.raises(ProfileFieldValidationError):
        validate_turn_output(
            {
                "assistant_message": "好的",
                "next_action": "ask",
                "candidate_signals": [],
                "coverage_updates": [
                    _update("personal_income", 30000, "confirmed", inferred_from=["occupation"])
                ],
                "confirmation_items": [],
                "safety_flag": False,
            },
            current_turn_id="t1",
        )

    raw = _output(
        coverage_updates=[_update("personal_income", 30000, "candidate")]
    )
    ruled = apply_conversational_rules(
        raw,
        message="收入不太方便说，跳过吧",
        states={},
        current_field_key="personal_income",
        turn_id="t1",
    )
    by_key = {u.field_key: u for u in ruled.coverage_updates}
    assert by_key["personal_income"].status == "skipped"
    assert by_key["personal_income"].value is None
    assert ruled.next_action == "skip"
    assert "跳过" in ruled.assistant_message

    # Later automatic extraction must not fill a skipped field.
    later = _output(
        coverage_updates=[_update("personal_income", 50000, "confirmed")],
        candidate_signals=[
            CandidateSignal(
                field_key="personal_income", value=50000, evidence_turn_ids=["t2"]
            )
        ],
    )
    ruled_later = apply_conversational_rules(
        later,
        message="我随便说说，月薪五万",
        states={"personal_income": {"status": "skipped", "value": None}},
        turn_id="t2",
    )
    assert all(u.field_key != "personal_income" for u in ruled_later.coverage_updates)
    assert all(s.field_key != "personal_income" for s in ruled_later.candidate_signals)

    # And the field is never selected as a question again.
    all_prior = {
        key: {"status": "confirmed", "value": "x"}
        for key in [
            "age", "origin", "education", "school", "height", "city",
            "occupation", "industry", "work_type", "role", "personal_income",
        ]
    }
    all_prior["personal_income"] = {"status": "skipped", "value": None}
    next_q = select_next_question(all_prior)
    assert next_q["field_key"] == "workload"


def test_acceptance_e_correction_replaces_old_inference_and_excludes_from_matching() -> None:
    states = {
        "self_description": {
            "status": "confirmed",
            "value": "不成熟",
            "consent_scope": ["onboarding", "matching"],
            "visibility": "match_summary",
        }
    }
    raw = _output(
        coverage_updates=[_update("self_description", "独立", "candidate")],
        next_action="confirm",
    )
    ruled = apply_conversational_rules(
        raw,
        message="你总结得不对，其实我挺独立的",
        states=states,
        current_field_key="self_description",
        turn_id="t2",
    )
    update = next(u for u in ruled.coverage_updates if u.field_key == "self_description")
    assert update.status == "confirmed"
    assert update.value == "独立"
    assert update.source_type == "D+C"
    assert "更正" in ruled.assistant_message

    # Dispute without a new value: old value is unusable for matching.
    raw_dispute = _output(assistant_message="好的")
    ruled_dispute = apply_conversational_rules(
        raw_dispute,
        message="不对，不是这样",
        states=states,
        current_field_key="self_description",
        turn_id="t3",
    )
    dispute = next(
        u for u in ruled_dispute.coverage_updates if u.field_key == "self_description"
    )
    assert dispute.status == "disputed"
    assert dispute.value is None

    stored = {
        "self_description": {
            "status": "disputed", "value": "不成熟",
            "consent_scope": ["onboarding", "matching"], "visibility": "match_summary",
        }
    }
    ctx = safe_match_context(stored, allowed_user_scopes=["onboarding", "matching"])
    assert all(f["field_key"] != "self_description" for f in ctx["usable_fields"])
    assert "self_description" in ctx["unknown_fields"]


def test_acceptance_f_confirmed_marriage_children_not_reasked() -> None:
    states = {
        "ideal_life": {"status": "confirmed", "value": "稳定"},
        "settlement_city": {"status": "confirmed", "value": "杭州"},
        "marriage_intent": {"status": "confirmed", "value": "想结婚"},
        "children_intent": {"status": "confirmed", "value": "否"},
    }
    next_q = select_next_question(states, entry_key="future")
    assert next_q["field_key"] == "career_plan"
    assert next_q["field_key"] not in {"marriage_intent", "children_intent"}

    # General scan also skips settled fields.
    full_states = {
        "age": {"status": "confirmed", "value": 30},
        "origin": {"status": "skipped", "value": None},
        "education": {"status": "not_applicable", "value": None},
    }
    assert select_next_question(full_states)["field_key"] == "school"


def test_acceptance_g_match_context_never_leaks_private_story_or_unknown_as_conflict() -> None:
    stored = {
        "city": {
            "status": "confirmed", "value": "杭州", "source_type": "D",
            "consent_scope": ["onboarding", "matching"], "visibility": "match_summary",
            "evidence_turn_ids": ["t1"],
        },
        "personal_income": {
            "status": "confirmed", "value": 30000, "source_type": "D",
            "consent_scope": ["onboarding", "matching"], "visibility": "private",
            "evidence_turn_ids": ["t2"],
        },
        "formative_events": {
            "status": "confirmed", "value": "我父母离婚时我躲在房间哭了一夜",
            "source_type": "D", "consent_scope": ["onboarding", "matching"],
            "visibility": "private", "evidence_turn_ids": ["t3"],
        },
        "children_intent": {"status": "skipped", "value": None},
    }
    ctx = safe_match_context(stored, allowed_user_scopes=["onboarding", "matching"])
    usable_keys = {f["field_key"] for f in ctx["usable_fields"]}
    assert usable_keys == {"city"}
    city = ctx["usable_fields"][0]
    assert "evidence" not in city
    assert "我父母离婚" not in str(ctx)
    assert "30000" not in str(ctx)
    assert "children_intent" in ctx["unknown_fields"]
    assert ctx["rules"]["no_private_story"] is True
    assert ctx["rules"]["unknown_is_not_conflict"] is True

    revoked = safe_match_context(stored, allowed_user_scopes=["onboarding"])
    assert revoked["usable_fields"] == []


def test_acceptance_multi_field_single_turn_and_household_income_guard() -> None:
    raw = _output(
        coverage_updates=[_update(k, v, "candidate") for k, v in [
            ("city", "成都"),
            ("housing", "租房"),
            ("settlement_city", "成都"),
            ("household_finance", "共同账户，购房首付各出一半"),
        ]],
    )
    out = validate_turn_output(raw.model_dump(), current_turn_id="t1")
    ruled = apply_conversational_rules(
        out, message="我在成都租房，打算定居成都，婚后共同账户购房首付各一半", turn_id="t1"
    )
    keys = {u.field_key for u in ruled.coverage_updates}
    assert {"city", "housing", "settlement_city", "household_finance"} <= keys

    # Household target must not leak into personal income.
    household_raw = _output(
        coverage_updates=[_update("personal_income", 500000, "candidate")],
    )
    ruled_household = apply_conversational_rules(
        household_raw,
        message="我希望未来家庭年收入能到50万",
        turn_id="t2",
    )
    assert all(u.field_key != "personal_income" for u in ruled_household.coverage_updates)
    target = next(
        u for u in ruled_household.coverage_updates
        if u.field_key == "target_household_income"
    )
    assert target.value == 500000


def test_explicit_negative_children_and_siblings() -> None:
    raw = _output()
    ruled = apply_conversational_rules(
        raw,
        message="我不希望生育，也不想生孩子；另外我没有兄弟姐妹",
        turn_id="t1",
    )
    by_key = {u.field_key: u for u in ruled.coverage_updates}
    assert by_key["children_intent"].status == "confirmed"
    assert by_key["children_intent"].value == "否"
    assert by_key["fertility_timeline"].status == "not_applicable"
    assert by_key["parenting_plan"].status == "not_applicable"
    assert by_key["siblings"].status == "confirmed"
    assert by_key["siblings"].value == "无"


def test_safety_flag_discards_all_profile_writes() -> None:
    raw = _output(
        coverage_updates=[_update("formative_events", "最近不想活了", "candidate")]
    )
    ruled = apply_conversational_rules(
        raw, message="最近压力很大，我不想活了", turn_id="t1"
    )
    assert ruled.safety_flag is True
    assert ruled.next_action == "safety"
    assert ruled.coverage_updates == []
    assert ruled.candidate_signals == []
    assert "110" in ruled.assistant_message and "12356" in ruled.assistant_message


# ── LLM retry / validation fallback ──────────────────────────────────────────


@pytest.mark.asyncio
async def test_extract_turn_output_retries_once_then_succeeds(monkeypatch) -> None:
    calls = {"n": 0}

    async def _fake_call(_prompt, _schema):
        calls["n"] += 1
        if calls["n"] == 1:
            return {"assistant_message": "bad", "next_action": "ask"}  # invalid
        return {
            "assistant_message": "好的",
            "next_action": "ask",
            "candidate_signals": [],
            "coverage_updates": [],
            "confirmation_items": [],
            "safety_flag": False,
        }

    monkeypatch.setattr(turn_service_module, "_structured_call", _fake_call)
    output, error = await turn_service_module.profile_turn_service.extract_turn_output(
        {"当前消息": "hi"}, turn_id="t1"
    )
    assert output is not None
    assert error is None
    assert calls["n"] == 2


@pytest.mark.asyncio
async def test_extract_turn_output_returns_no_output_after_two_failures(monkeypatch) -> None:
    calls = {"n": 0}

    async def _fake_call(_prompt, _schema):
        calls["n"] += 1
        return {"unexpected": True}

    monkeypatch.setattr(turn_service_module, "_structured_call", _fake_call)
    output, error = await turn_service_module.profile_turn_service.extract_turn_output(
        {"当前消息": "hi"}, turn_id="t1"
    )
    assert output is None
    assert error
    assert calls["n"] == 2


def test_build_turn_input_contains_required_contract_keys() -> None:
    from app.services.profile_turn_service import build_turn_input

    payload = build_turn_input(
        user_id=7,
        session_id="s1",
        message="你好",
        recent_messages=[],
        stored_fields={},
        authorization={"allowed_scopes": ["onboarding"]},
        entry_key="movie_role",
        current_field_key="self_description",
    )
    assert set(payload) == {
        "user_id", "session_id", "当前消息", "近期对话",
        "画像摘要", "覆盖状态", "用户授权",
    }
    assert payload["覆盖状态"]["entry_key"] == "movie_role"
    assert payload["覆盖状态"]["current_field_key"] == "self_description"
    assert payload["覆盖状态"]["fields"][0]["status"] == "unknown"


# ── API smoke tests (service monkeypatched; no DB required) ──────────────────


async def _noop() -> None:
    return None


def _install_overrides() -> None:
    async def _current_user_override() -> int:
        return 101

    async def _db_override():
        yield SimpleNamespace()

    app.dependency_overrides[get_current_user] = _current_user_override
    app.dependency_overrides[get_db_session] = _db_override


def _clear() -> None:
    app.dependency_overrides.clear()


def _client(monkeypatch) -> TestClient:
    monkeypatch.setattr("app.main.init_db", _noop)
    monkeypatch.setattr("app.main.init_redis", _noop)
    monkeypatch.setattr("app.main.close_db", _noop)
    monkeypatch.setattr("app.main.close_redis", _noop)
    _install_overrides()
    return TestClient(app)


def test_profile_fields_api_matrix_entry_topics_and_patch(monkeypatch) -> None:
    from app.services.profile_field_service import profile_field_service

    matrix = build_coverage_matrix({})
    matrix["user_id"] = 101
    matrix["entry_topics"] = load_registry()["entry_topics"]
    matrix["next_question"] = select_next_question({})

    async def _get_matrix(*_args, **_kwargs):
        return matrix

    captured = {}

    async def _update_field(_db, _user_id, field_key, payload):
        captured["field_key"] = field_key
        captured["action"] = payload.action
        return {"field_key": field_key, "status": "skipped", "value": None}

    monkeypatch.setattr(profile_field_service, "get_matrix", _get_matrix)
    monkeypatch.setattr(profile_field_service, "update_field", _update_field)

    client = _client(monkeypatch)
    try:
        resp = client.get("/ha/api/v1/profile-fields")
        assert resp.status_code == 200
        data = resp.json()
        assert data["total_fields"] == 102
        assert data["counts"]["unknown"] == 102

        entry_resp = client.get("/ha/api/v1/profile-fields/entry-topics")
        assert entry_resp.status_code == 200
        assert any(e["entry_key"] == "movie_role" for e in entry_resp.json()["entry_topics"])

        patch_resp = client.patch(
            "/ha/api/v1/profile-fields/personal_income",
            json={"action": "skip", "note": "用户拒绝回答"},
        )
        assert patch_resp.status_code == 200
        assert captured == {"field_key": "personal_income", "action": "skip"}
    finally:
        _clear()


def test_profile_fields_api_turn_and_consent_and_delete(monkeypatch) -> None:
    from app.services.profile_field_service import profile_field_service
    from app.services.profile_turn_service import profile_turn_service

    async def _process_turn(_db, user_id, request):
        assert request.message == "我没有谈过恋爱"
        assert request.entry_key == "relationship"
        return ProfileTurnResponse(
            user_id=user_id,
            session_id=request.session_id,
            turn_id="t1",
            assistant_message="没有恋爱经历也很正常，我们聊聊你期待的相处模式。",
            next_action="alt_topic",
            candidate_signals=[],
            coverage_updates=[
                {
                    "field_key": "relationship_count",
                    "value": 0,
                    "status": "confirmed",
                }
            ],
            confirmation_items=[],
            safety_flag=False,
            next_question={"field_key": "single_reason", "question": "为什么单身？"},
            coverage_counts={s: 0 for s in ["unknown", "candidate", "confirmed", "disputed", "skipped", "not_applicable"]},
            applied=True,
        )

    async def _revoke(_db, user_id, scopes):
        assert user_id == 101
        assert scopes == ["matching"]
        return {
            "user_id": user_id,
            "allowed_scopes": ["onboarding", "ai_coaching"],
            "revoked_scopes": ["matching"],
            "ai_processing_allowed": True,
            "updated_at": None,
        }

    async def _delete_all(_db, user_id):
        return {"user_id": user_id, "deleted_fields": 3, "deleted_events": 4}

    monkeypatch.setattr(profile_turn_service, "process_turn", _process_turn)
    monkeypatch.setattr(profile_field_service, "revoke_scopes", _revoke)
    monkeypatch.setattr(profile_field_service, "delete_all", _delete_all)

    client = _client(monkeypatch)
    try:
        turn_resp = client.post(
            "/ha/api/v1/profile-fields/turn",
            json={
                "message": "我没有谈过恋爱",
                "session_id": "s1",
                "entry_key": "relationship",
            },
        )
        assert turn_resp.status_code == 200
        turn_data = turn_resp.json()
        assert turn_data["next_action"] == "alt_topic"
        assert turn_data["next_question"]["field_key"] == "single_reason"

        revoke_resp = client.post(
            "/ha/api/v1/profile-fields/consent/revoke",
            json={"scopes": ["matching"]},
        )
        assert revoke_resp.status_code == 200
        assert revoke_resp.json()["revoked_scopes"] == ["matching"]

        delete_resp = client.delete("/ha/api/v1/profile-fields")
        assert delete_resp.status_code == 200
        assert delete_resp.json()["deleted_fields"] == 3
    finally:
        _clear()


def test_profile_fields_api_maps_validation_error_to_422(monkeypatch) -> None:
    from app.services.profile_field_service import profile_field_service

    async def _bad_update(*_args, **_kwargs):
        raise ProfileFieldValidationError("禁止由 occupation 推断 personal_income")

    monkeypatch.setattr(profile_field_service, "update_field", _bad_update)
    client = _client(monkeypatch)
    try:
        resp = client.patch(
            "/ha/api/v1/profile-fields/personal_income",
            json={
                "action": "set",
                "value": 10000,
                "source_type": "D",
                "note": "来自职业推断",
            },
        )
        assert resp.status_code == 422
    finally:
        _clear()
