"""Deterministic post-extraction rules for V1.1 P0 acceptance cases.

The LLM may propose signals, but safety, skip, explicit negative,
no-relationship, abstract-claim and correction semantics are enforced here.
"""

from __future__ import annotations

import re
from typing import Any, TypeVar

from app.schemas.profile_field import (
    CandidateSignal,
    ConfirmationItem,
    CoverageUpdate,
    ProfileTurnOutput,
)
from app.services.profile_fields import (
    fields_by_key,
    get_field_meta,
    normalize_field_value,
)

SAFETY_PATTERN = re.compile(
    r"(自杀|不想活|活不下去|结束(自己|生命)|伤害自己|自残|家暴|打我|威胁我|强迫我|杀了我)"
    r"|(想|要)死"
)
SKIP_PATTERN = re.compile(
    r"(不想说|不想回答|不想聊|不方便说|这个不说|跳过|跳过吧|拒绝回答|隐私|保密|换个话题|不想透露|不方便回答)"
)
CORRECTION_PATTERN = re.compile(
    r"(不对|不是这样|理解错|说错|纠正|更正|其实我|我说的是|我不是说|别记错|改一下|重新说|不是的)"
)
NO_RELATIONSHIP_PATTERN = re.compile(
    r"(没有(谈过)?恋爱|没谈过恋爱|没谈过|没正经谈过|母胎单身|没有前任|恋爱经历(为|是)?(零|0|没有))"
)
NO_SIBLING_PATTERN = re.compile(
    r"(没有(兄弟姐妹|哥哥姐姐|弟弟妹妹|兄妹|姐弟)|独生女|独生子|独生子女)"
)
CHILD_NEGATIVE_PATTERN = re.compile(
    r"(不想要?(孩子|小孩|宝宝|娃)|不要(孩子|小孩|宝宝|娃)|不生育|不想生育|不希望(生育|要孩子)|不愿(生育|要孩子)|不打算生|不想生|不生(孩子|小孩)?|丁克)"
)
CHILD_POSITIVE_PATTERN = re.compile(r"(想要|希望有|打算要|想要生|想生)(孩子|小孩|宝宝|娃)")
CHILD_UNSURE_PATTERN = re.compile(r"(不确定|还没想好|看情况|视情况).{0,6}(孩子|生育|小孩|宝宝|要孩子)")
ABSTRACT_CLAIM_PATTERN = re.compile(
    r"我(?:很|挺|比较|蛮|特别|非常)(成熟|独立|情绪稳定|自律|上进|会照顾人|靠谱|懂事)"
)
CONCRETE_EXAMPLE_PATTERN = re.compile(r"(比如|例如|有一次|那次|上次|当时|具体来说|举个例子|因为)")
HOUSEHOLD_INCOME_PATTERN = re.compile(r"(家庭(年|月)?收入|两个人(的)?收入|夫妻(的)?收入|合计收入|总收入|家庭目标)")

SKIPPABLE_NA_FIELDS_BY_NO_RELATIONSHIP = (
    "relationship_durations",
    "breakup_reason",
    "lessons_learned",
)
CHILDREN_NA_FIELDS = ("fertility_timeline", "parenting_plan")
ABSTRACT_CLAIM_FIELDS = ("self_description", "strengths")


def _evidence_kwargs(turn_id: str | None, evidence_text: str) -> dict[str, Any]:
    return {
        "evidence_turn_ids": [turn_id] if turn_id else [],
        "evidence_text": evidence_text,
    }


def _make_update(
    field_key: str,
    status: str,
    value: Any,
    *,
    source_type: str = "D",
    turn_id: str | None = None,
    evidence_text: str = "",
    note: str | None = None,
) -> CoverageUpdate:
    if status in {"skipped", "not_applicable", "unknown", "disputed"}:
        value = None
    else:
        value = normalize_field_value(field_key, value)
    return CoverageUpdate(
        field_key=field_key,
        value=value,
        status=status,  # type: ignore[arg-type]
        source_type=source_type,  # type: ignore[arg-type]
        note=note,
        **_evidence_kwargs(turn_id, evidence_text),
    )


def _upsert_update(updates: list[CoverageUpdate], new: CoverageUpdate) -> None:
    for idx, existing in enumerate(updates):
        if existing.field_key == new.field_key:
            updates[idx] = new
            return
    updates.append(new)


_FieldItem = TypeVar("_FieldItem", CandidateSignal, CoverageUpdate)


def _drop_field(updates: list[_FieldItem], field_key: str) -> None:
    updates[:] = [item for item in updates if item.field_key != field_key]
    return None


def _has_field(items: list[Any], field_key: str) -> bool:
    return any(item.field_key == field_key for item in items)


def _append_message(output: ProfileTurnOutput, addition: str) -> None:
    msg = output.assistant_message.strip()
    if not msg:
        output.assistant_message = addition
    elif addition not in msg:
        output.assistant_message = f"{msg}\n{addition}"


def _field_mentioned_in_message(message: str) -> list[str]:
    mentioned: list[str] = []
    for key, meta in fields_by_key().items():
        label = str(meta.get("label") or "")
        if label and label in message:
            mentioned.append(key)
    # Common aliases not equal to the label.
    alias_map = {
        "personal_income": ("收入", "工资", "薪资", "薪水", "月薪", "年薪"),
        "target_household_income": ("家庭收入", "两个人收入", "家庭目标收入"),
        "relationship_count": ("恋爱", "前任", "谈过"),
        "children_intent": ("孩子", "生育", "小孩", "宝宝", "丁克"),
        "marital_history": ("婚史", "结过婚", "离过婚"),
        "financial_status": ("存款", "负债", "财务状况"),
        "assets_debt": ("资产", "负债"),
        "mortgage": ("房贷",),
    }
    for key, aliases in alias_map.items():
        if any(alias in message for alias in aliases) and key not in mentioned:
            mentioned.append(key)
    return mentioned


def _skip_target(message: str, current_field_key: str | None) -> str | None:
    mentioned = _field_mentioned_in_message(message)
    if "家庭收入" in message and "target_household_income" in mentioned:
        return "target_household_income"
    if "收入" in message or "工资" in message or "薪资" in message:
        return "personal_income"
    if mentioned:
        return mentioned[0]
    return current_field_key


def _state(items: dict[str, dict[str, Any]], field_key: str) -> dict[str, Any]:
    return items.get(field_key) or {}


def apply_conversational_rules(
    output: ProfileTurnOutput,
    *,
    message: str,
    states: dict[str, dict[str, Any]] | None = None,
    current_field_key: str | None = None,
    entry_key: str | None = None,
    turn_id: str | None = None,
) -> ProfileTurnOutput:
    """Apply deterministic V1.1 rules to a validated turn output."""
    states = states or {}
    result = output.model_copy(deep=True)
    text = (message or "").strip()

    # 0) Safety always wins and profile writes are discarded.
    if SAFETY_PATTERN.search(text) or result.safety_flag:
        result.safety_flag = True
        result.next_action = "safety"
        result.candidate_signals = []
        result.coverage_updates = []
        result.confirmation_items = []
        result.assistant_message = (
            "听起来你现在可能正承受很大的压力，谢谢你愿意说出来。"
            "如果你有伤害自己的念头，请先联系身边信任的人，或立即拨打当地紧急服务"
            "（中国大陆可拨 110 / 120，心理援助热线 12356）。"
            "我们先把安全放在第一位，其他信息现在都不用急着聊。"
        )
        return result

    updates: list[CoverageUpdate] = list(result.coverage_updates)
    signals: list[CandidateSignal] = list(result.candidate_signals)
    confirmations: list[ConfirmationItem] = list(result.confirmation_items)

    # 1) Automatic extraction never overwrites skipped / not_applicable fields.
    protected = {
        key
        for key, state in states.items()
        if state.get("status") in {"skipped", "not_applicable"}
    }
    if protected:
        updates = [item for item in updates if item.field_key not in protected]
        signals = [item for item in signals if item.field_key not in protected]
        confirmations = [item for item in confirmations if item.field_key not in protected]

    # 2) Correction: replace old inference under the matched field, or dispute it.
    if CORRECTION_PATTERN.search(text):
        targets = _field_mentioned_in_message(text)
        if current_field_key and current_field_key not in targets:
            targets.append(current_field_key)
        if not targets:
            # Dispute candidates currently under confirmation.
            targets = [item.field_key for item in confirmations]
        for target in targets:
            matched_updates = [item for item in updates if item.field_key == target]
            matched_signals = [item for item in signals if item.field_key == target]
            if matched_updates:
                for item in matched_updates:
                    item.status = "confirmed"
                    item.source_type = "D+C"
                    if not item.evidence_turn_ids and turn_id:
                        item.evidence_turn_ids = [turn_id]
                    item.evidence_text = item.evidence_text or text
            elif matched_signals:
                # A corrected value may arrive as a candidate signal; explicit
                # user correction promotes it to confirmed and replaces old data.
                corrected_value = matched_signals[-1].value
                _drop_field(updates, target)
                _upsert_update(
                    updates,
                    _make_update(
                        target,
                        "confirmed",
                        corrected_value,
                        source_type="D+C",
                        turn_id=turn_id,
                        evidence_text=text,
                        note="用户纠正后覆盖旧值",
                    ),
                )
            else:
                # No new value supplied: keep the field but exclude it from matching.
                _drop_field(signals, target)
                _upsert_update(
                    updates,
                    _make_update(
                        target,
                        "disputed",
                        None,
                        source_type="C",
                        turn_id=turn_id,
                        evidence_text=text,
                        note="用户纠正但未给出新值，旧推断不再用于匹配",
                    ),
                )
            _drop_field(signals, target)
            confirmations = [item for item in confirmations if item.field_key != target]
        _append_message(result, "好的，我会按你的更正更新画像，旧的说法不再用于匹配。")

    # 3) No romantic relationship experience: N/A for ex-related fields, offer alternatives.
    if NO_RELATIONSHIP_PATTERN.search(text):
        for key in ("relationship_count",):
            _drop_field(updates, key)
            _drop_field(signals, key)
            _upsert_update(
                updates,
                _make_update(
                    key,
                    "confirmed",
                    0,
                    source_type="D",
                    turn_id=turn_id,
                    evidence_text=text,
                ),
            )
        for key in SKIPPABLE_NA_FIELDS_BY_NO_RELATIONSHIP:
            _drop_field(updates, key)
            _drop_field(signals, key)
            confirmations = [item for item in confirmations if item.field_key != key]
            _upsert_update(
                updates,
                _make_update(
                    key,
                    "not_applicable",
                    None,
                    source_type="D",
                    turn_id=turn_id,
                    evidence_text=text,
                ),
            )
        result.next_action = "alt_topic"
        _append_message(
            result,
            "没有恋爱经历也很正常，我们不会追问前任。可以聊聊你期待的相处模式，"
            "或者单身这段时间你最看重什么。",
        )

    # 4) No siblings: explicit negative is confirmed, not unknown.
    if NO_SIBLING_PATTERN.search(text):
        _drop_field(updates, "siblings")
        _drop_field(signals, "siblings")
        _upsert_update(
            updates,
            _make_update(
                "siblings",
                "confirmed",
                "无",
                source_type="D",
                turn_id=turn_id,
                evidence_text=text,
            ),
        )

    # 5) Children intent: explicit negative -> not_applicable for timeline/plan.
    if CHILD_NEGATIVE_PATTERN.search(text) and not CHILD_UNSURE_PATTERN.search(text):
        _drop_field(updates, "children_intent")
        _drop_field(signals, "children_intent")
        _upsert_update(
            updates,
            _make_update(
                "children_intent",
                "confirmed",
                "否",
                source_type="D",
                turn_id=turn_id,
                evidence_text=text,
            ),
        )
        for key in CHILDREN_NA_FIELDS:
            _drop_field(updates, key)
            _drop_field(signals, key)
            confirmations = [item for item in confirmations if item.field_key != key]
            _upsert_update(
                updates,
                _make_update(
                    key,
                    "not_applicable",
                    None,
                    source_type="D",
                    turn_id=turn_id,
                    evidence_text=text,
                ),
            )
    elif CHILD_UNSURE_PATTERN.search(text):
        _drop_field(updates, "children_intent")
        _drop_field(signals, "children_intent")
        _upsert_update(
            updates,
            _make_update(
                "children_intent",
                "candidate",
                "不确定",
                source_type="D",
                turn_id=turn_id,
                evidence_text=text,
            ),
        )
    elif CHILD_POSITIVE_PATTERN.search(text):
        _drop_field(updates, "children_intent")
        _drop_field(signals, "children_intent")
        _upsert_update(
            updates,
            _make_update(
                "children_intent",
                "confirmed",
                "是",
                source_type="D",
                turn_id=turn_id,
                evidence_text=text,
            ),
        )

    # 6) Abstract self-claim without a concrete instance must stay candidate.
    abstract_match = ABSTRACT_CLAIM_PATTERN.search(text)
    if (
        abstract_match
        and not CONCRETE_EXAMPLE_PATTERN.search(text)
        and not CORRECTION_PATTERN.search(text)
    ):
        claimed = abstract_match.group(1)
        for item in updates:
            if item.field_key in ABSTRACT_CLAIM_FIELDS and item.status == "confirmed":
                item.status = "candidate"
                item.source_type = "D"
                item.value = normalize_field_value(item.field_key, claimed)
        if not any(item.field_key in ABSTRACT_CLAIM_FIELDS for item in updates) and not any(
            item.field_key in ABSTRACT_CLAIM_FIELDS for item in signals
        ):
            signals.append(
                CandidateSignal(
                    field_key="self_description",
                    value=claimed,
                    source_type="D",
                    evidence_turn_ids=[turn_id] if turn_id else [],
                    evidence_text=text,
                    confidence=0.4,
                    reason="抽象自我评价，需具体实例后才能确认",
                )
            )
        for confirmation in confirmations:
            if (
                confirmation.field_key in ABSTRACT_CLAIM_FIELDS
                and confirmation.proposed_value != claimed
            ):
                confirmation.proposed_value = claimed
        if not any(item.field_key == "self_description" for item in confirmations):
            confirmations.append(
                ConfirmationItem(
                    field_key="self_description",
                    prompt=f"你说自己{claimed}——能举一个具体例子吗？当时发生了什么、你具体怎么做的？",
                    proposed_value=claimed,
                    reason="抽象标签需要实例证据，不能直接确认",
                )
            )
        result.next_action = "follow_up_example"
        _append_message(
            result,
            f"能说一个具体的例子吗？比如最近哪件事让你觉得自己{claimed}，你当时具体怎么做？",
        )

    # 7) Household income never becomes personal income.
    if HOUSEHOLD_INCOME_PATTERN.search(text):
        personal_updates = [item for item in updates if item.field_key == "personal_income"]
        for item in personal_updates:
            # Only drop when the user did not explicitly state their personal income.
            if not re.search(r"(我个人|我月薪|我年薪|我的收入|我工资)", text):
                _drop_field(updates, "personal_income")
                if not _has_field(updates, "target_household_income") and item.value is not None:
                    _upsert_update(
                        updates,
                        _make_update(
                            "target_household_income",
                            "candidate",
                            item.value,
                            source_type="D",
                            turn_id=turn_id,
                            evidence_text=text,
                            note="由家庭收入语境归入理想家庭收入，不写入个人实际收入",
                        ),
                    )
        for signal in list(signals):
            if signal.field_key == "personal_income" and not re.search(
                r"(我个人|我月薪|我年薪|我的收入|我工资)", text
            ):
                _drop_field(signals, "personal_income")
                if not _has_field(signals, "target_household_income") and not _has_field(
                    updates, "target_household_income"
                ):
                    signals.append(
                        CandidateSignal(
                            field_key="target_household_income",
                            value=signal.value,
                            source_type="D",
                            evidence_turn_ids=[turn_id] if turn_id else [],
                            evidence_text=text,
                            confidence=signal.confidence,
                            reason="理想家庭收入不得写入个人实际收入",
                        )
                    )

    # 8) Skip/reject a question: stay skipped and never auto-fill later.
    if SKIP_PATTERN.search(text):
        skip_target = _skip_target(text, current_field_key)
        if skip_target and get_field_meta(skip_target).get("skippable", True):
            _drop_field(updates, skip_target)
            _drop_field(signals, skip_target)
            confirmations = [item for item in confirmations if item.field_key != skip_target]
            _upsert_update(
                updates,
                _make_update(
                    skip_target,
                    "skipped",
                    None,
                    source_type="D",
                    turn_id=turn_id,
                    evidence_text=text,
                    note="用户拒绝回答，保持 skipped，后续不自动补全",
                ),
            )
            result.next_action = "skip"
            _append_message(result, "好的，这个可以跳过，之后不会自动补全，也不会再主动追问。")

    result.coverage_updates = updates
    result.candidate_signals = signals
    result.confirmation_items = confirmations
    return result


def coerce_states_from_rows(rows: list[dict[str, Any]]) -> dict[str, dict[str, Any]]:
    return {str(row["field_key"]): row for row in rows}


def next_question_after_turn(
    states: dict[str, dict[str, Any]],
    *,
    entry_key: str | None,
    next_action: str,
    states_after: dict[str, dict[str, Any]],
):
    from app.services.profile_fields import select_next_question

    if next_action == "alt_topic":
        if "single_reason" not in states_after or (
            states_after.get("single_reason") or {}
        ).get("status") not in {"confirmed", "skipped", "not_applicable"}:
            return select_next_question(states_after, entry_key="relationship")
        return select_next_question(states_after, entry_key=entry_key)
    if next_action == "follow_up_example":
        # Keep the concrete-example follow-up rather than jumping elsewhere.
        return {
            "field_key": "self_description",
            "question": "能举一个具体例子吗？当时发生了什么、你怎么做的？",
            "entry_key": entry_key,
            "entry_followup_strategy": None,
            "is_confirmation": True,
            "alternatives": [],
            "complete": False,
        }
    return select_next_question(states_after, entry_key=entry_key)
