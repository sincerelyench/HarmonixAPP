"""V1.1 onboarding profile field registry and pure helpers.

The JSON registry is shared verbatim with the Next.js projects app.
LLM output is never trusted directly: every field key, status, source type,
value shape and inference relation is validated against this module.
"""

from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path
from typing import Any

_REGISTRY_PATH = Path(__file__).resolve().parents[1] / "data" / "profile_fields_v1_1.json"

STATUSES: tuple[str, ...] = (
    "unknown",
    "candidate",
    "confirmed",
    "disputed",
    "skipped",
    "not_applicable",
)
SOURCE_TYPES: tuple[str, ...] = ("D", "C", "D+C", "F", "C_derived")
VISIBILITIES: tuple[str, ...] = ("private", "match_summary", "profile_card")
CONSENT_SCOPES: tuple[str, ...] = ("onboarding", "matching", "ai_coaching")
NEXT_ACTIONS: tuple[str, ...] = (
    "ask",
    "follow_up_example",
    "confirm",
    "skip",
    "alt_topic",
    "safety",
    "complete",
)

SETTLED_STATUSES = {"confirmed", "skipped", "not_applicable"}


class ProfileFieldValidationError(ValueError):
    """Raised when a structured turn or manual update violates the contract."""

    def __init__(self, message: str, *, field_key: str | None = None) -> None:
        super().__init__(message)
        self.field_key = field_key


@lru_cache(maxsize=1)
def load_registry() -> dict[str, Any]:
    with _REGISTRY_PATH.open("r", encoding="utf-8") as fp:
        loaded = json.load(fp)
    if not isinstance(loaded, dict):
        raise ProfileFieldValidationError("profile field registry must be an object")
    return loaded


@lru_cache(maxsize=1)
def _indexes() -> tuple[dict[str, dict[str, Any]], dict[str, dict[str, Any]]]:
    registry = load_registry()
    fields = {item["field_key"]: item for item in registry["fields"]}
    entries = {item["entry_key"]: item for item in registry["entry_topics"]}
    return fields, entries


def fields_by_key() -> dict[str, dict[str, Any]]:
    return _indexes()[0]


def entry_topics_by_key() -> dict[str, dict[str, Any]]:
    return _indexes()[1]


def all_field_keys() -> list[str]:
    return [item["field_key"] for item in load_registry()["fields"]]


def required_field_keys() -> list[str]:
    return [item["field_key"] for item in load_registry()["fields"] if item.get("required", True)]


def optional_field_keys() -> list[str]:
    return [item["field_key"] for item in load_registry()["fields"] if not item.get("required", True)]


def get_field_meta(field_key: str) -> dict[str, Any]:
    meta = fields_by_key().get(field_key)
    if meta is None:
        raise ProfileFieldValidationError(f"未知字段: {field_key}", field_key=field_key)
    return meta


def list_entry_topics() -> list[dict[str, Any]]:
    return list(load_registry()["entry_topics"])


def get_entry_topic(entry_key: str | None) -> dict[str, Any] | None:
    if not entry_key:
        return None
    return entry_topics_by_key().get(entry_key)


def validate_status(status: str) -> str:
    if status not in STATUSES:
        raise ProfileFieldValidationError(f"无效字段状态: {status}")
    return status


def validate_source_type(source_type: str) -> str:
    if source_type not in SOURCE_TYPES:
        raise ProfileFieldValidationError(f"无效来源类型: {source_type}")
    return source_type


def validate_consent_scope(scopes: Any) -> list[str]:
    if scopes is None:
        return []
    if isinstance(scopes, str):
        scopes = [scopes]
    if not isinstance(scopes, (list, tuple)):
        raise ProfileFieldValidationError("consent_scope 必须是列表")
    cleaned: list[str] = []
    for scope in scopes:
        if scope not in CONSENT_SCOPES:
            raise ProfileFieldValidationError(f"无效授权范围: {scope}")
        if scope not in cleaned:
            cleaned.append(scope)
    return cleaned


def validate_visibility(visibility: str) -> str:
    if visibility not in VISIBILITIES:
        raise ProfileFieldValidationError(f"无效可见性: {visibility}")
    return visibility


def _normalize_boolean(value: Any) -> bool:
    if isinstance(value, bool):
        return value
    if isinstance(value, (int, float)) and value in (0, 1):
        return bool(value)
    if isinstance(value, str):
        text = value.strip().lower()
        if text in {"true", "1", "yes", "y", "有", "是", "想要", "愿意", "接受"}:
            return True
        if text in {"false", "0", "no", "n", "无", "否", "不要", "不想要", "不愿意", "不接受"}:
            return False
    raise ProfileFieldValidationError("布尔字段值无效")


def normalize_field_value(field_key: str, value: Any) -> Any:
    """Validate/normalize a value for a registered field.

    None is allowed by callers only for non-value statuses; this function
    expects a concrete value.
    """
    meta = get_field_meta(field_key)
    value_type = meta.get("value_type", "string")
    extra = meta.get("extra") or {}

    if value_type == "number":
        if isinstance(value, bool):
            raise ProfileFieldValidationError("数字字段不接受布尔值", field_key=field_key)
        try:
            number = float(value)
        except (TypeError, ValueError) as exc:
            raise ProfileFieldValidationError("数字字段值无效", field_key=field_key) from exc
        if number.is_integer():
            number = int(number)
        if "min" in extra and number < extra["min"]:
            raise ProfileFieldValidationError("数字字段低于最小值", field_key=field_key)
        if "max" in extra and number > extra["max"]:
            raise ProfileFieldValidationError("数字字段超过最大值", field_key=field_key)
        return number

    if value_type == "boolean":
        try:
            return _normalize_boolean(value)
        except ProfileFieldValidationError as exc:
            raise ProfileFieldValidationError(str(exc), field_key=field_key) from exc

    if value_type == "string_list":
        if isinstance(value, str):
            parts = [part.strip() for part in value.replace("，", ",").split(",")]
            cleaned = [part for part in parts if part]
        elif isinstance(value, list):
            if not all(isinstance(item, (str, int, float)) for item in value):
                raise ProfileFieldValidationError("列表字段只能包含标量", field_key=field_key)
            cleaned = [str(item).strip() for item in value if str(item).strip()]
        else:
            raise ProfileFieldValidationError("列表字段值无效", field_key=field_key)
        if not cleaned:
            raise ProfileFieldValidationError("列表字段不能为空", field_key=field_key)
        return cleaned

    if value_type == "json":
        if not isinstance(value, (dict, list, str, int, float, bool)):
            raise ProfileFieldValidationError("字段值无法序列化", field_key=field_key)
        return value

    # default: string
    if isinstance(value, (dict, list)):
        raise ProfileFieldValidationError("文本字段不接受对象或数组", field_key=field_key)
    if isinstance(value, bool):
        text = "是" if value else "否"
    else:
        text = str(value).strip()
    if not text:
        raise ProfileFieldValidationError("文本字段不能为空", field_key=field_key)
    if len(text) > 2000:
        raise ProfileFieldValidationError("文本字段过长", field_key=field_key)
    return text


def check_inference_guard(
    field_key: str,
    *,
    inferred_from: list[str] | None = None,
    evidence_text: str | None = None,
) -> None:
    """Reject cross-field inferences explicitly forbidden by V1.1."""
    meta = get_field_meta(field_key)
    forbidden = set(meta.get("forbidden_inferences") or [])
    sources = {str(item) for item in (inferred_from or [])}
    violated = sorted(forbidden & sources)
    if violated:
        raise ProfileFieldValidationError(
            f"禁止由 {', '.join(violated)} 推断 {field_key}",
            field_key=field_key,
        )

    text = (evidence_text or "").strip()
    if not text:
        return

    if field_key == "personal_income" and any(
        marker in text for marker in ("家庭收入", "家庭年收入", "两人收入", "夫妻收入", "合计收入", "总收入")
    ) and not any(marker in text for marker in ("我个人", "我月薪", "我年薪", "我的收入")):
        raise ProfileFieldValidationError(
            "理想家庭收入不得写入个人实际收入",
            field_key=field_key,
        )

    if field_key in {"financial_status", "assets_debt", "mortgage"}:
        school_markers = ("学校", "学历", "名校", "毕业院校")
        if any(marker in text for marker in school_markers) and not any(
            marker in text for marker in ("存款", "负债", "房贷", "资产", "收入", "经济")
        ):
            raise ProfileFieldValidationError(
                "不得由学校或学历推测家庭经济/财务状况",
                field_key=field_key,
            )

    if field_key in {"children_intent", "fertility_timeline", "parenting_plan"}:
        if not any(
            marker in text
            for marker in ("孩子", "生育", "生娃", "小孩", "丁克", "育儿", "怀孕", "要宝宝")
        ) and any(marker in text for marker in ("年龄", "岁数", "性别", "男生", "女生")):
            raise ProfileFieldValidationError(
                "不得由年龄或性别推测生育意愿",
                field_key=field_key,
            )


def question_for(field_key: str) -> str:
    meta = get_field_meta(field_key)
    question = str(meta.get("prompt") or f"能聊聊{meta['label']}吗？")
    if meta.get("skippable") and meta.get("sensitive") and "跳过" not in question:
        question = f"{question} 不想说也可以跳过。"
    return question


def select_next_question(
    states: dict[str, dict[str, Any]],
    *,
    entry_key: str | None = None,
    asked_keys: set[str] | None = None,
) -> dict[str, Any]:
    """Pick the next field without re-asking confirmed/skipped/not-applicable.

    When an entry topic is selected, stay inside its target fields so the
    conversation never jumps back to age/education after e.g. "movie_role".
    """
    asked = asked_keys or set()
    entry = get_entry_topic(entry_key)
    registry = load_registry()
    candidates: list[str]
    if entry:
        candidates = list(entry["target_fields"])
    else:
        candidates = [item["field_key"] for item in registry["fields"]]

    def _eligible(key: str) -> bool:
        state = states.get(key) or {}
        return state.get("status", "unknown") in {"unknown", "disputed", "candidate"} and key not in asked

    chosen: str | None = None
    for key in candidates:
        if _eligible(key):
            # Candidate fields should be confirmed, not asked as a fresh question.
            state = states.get(key) or {}
            if state.get("status") == "candidate":
                chosen = key
                break
            chosen = key
            break

    if chosen is None and entry:
        # Offer an alternate topic rather than falling back to age/education.
        alternatives = [
            key
            for key in (
                "single_reason",
                "preferred_dynamics",
                "ideal_life",
                "hobbies",
                "relationship_motivation",
                "emotional_needs",
            )
            if (states.get(key) or {}).get("status", "unknown") not in SETTLED_STATUSES
        ]
        return {
            "field_key": alternatives[0] if alternatives else None,
            "question": question_for(alternatives[0]) if alternatives else "还有哪些方面你想让我更了解你？",
            "entry_key": entry["entry_key"],
            "entry_followup_strategy": entry.get("followup_strategy"),
            "is_confirmation": False,
            "alternatives": alternatives,
            "complete": alternatives == [],
        }

    if chosen is None:
        return {
            "field_key": None,
            "question": "核心信息已经聊得差不多了，有想补充或修改的随时告诉我。",
            "entry_key": None,
            "is_confirmation": False,
            "alternatives": [],
            "complete": True,
        }

    state = states.get(chosen) or {}
    is_confirmation = state.get("status") == "candidate"
    if is_confirmation:
        question = f"关于「{get_field_meta(chosen)['label']}」，我目前理解是：{state.get('value')!r}，这样理解对吗？"
    else:
        question = question_for(chosen)
    return {
        "field_key": chosen,
        "question": question,
        "entry_key": entry["entry_key"] if entry else None,
        "entry_followup_strategy": entry.get("followup_strategy") if entry else None,
        "is_confirmation": is_confirmation,
        "alternatives": [],
        "complete": False,
    }


def build_coverage_matrix(
    stored_fields: dict[str, dict[str, Any]],
) -> dict[str, Any]:
    """Merge registry with stored rows; missing fields are explicitly unknown."""
    registry = load_registry()
    field_rows: list[dict[str, Any]] = []
    counts = {status: 0 for status in STATUSES}
    layer_counts: dict[str, dict[str, int]] = {}

    for meta in registry["fields"]:
        key = meta["field_key"]
        stored = stored_fields.get(key) or {}
        status = stored.get("status") or "unknown"
        if status not in STATUSES:
            status = "unknown"
        counts[status] += 1
        layer = meta["profile_layer"]
        layer_counts.setdefault(layer, {s: 0 for s in STATUSES})
        layer_counts[layer][status] += 1
        field_rows.append(
            {
                "field_key": key,
                "question_no": meta["question_no"],
                "label": meta["label"],
                "profile_layer": layer,
                "required": bool(meta.get("required", True)),
                "sensitive": bool(meta.get("sensitive", False)),
                "skippable": bool(meta.get("skippable", True)),
                "value": stored.get("value"),
                "status": status,
                "source_type": stored.get("source_type"),
                "evidence_turn_ids": stored.get("evidence_turn_ids") or [],
                "updated_at": stored.get("updated_at"),
                "consent_scope": stored.get("consent_scope") or meta.get("default_consent_scope") or [],
                "visibility": stored.get("visibility") or meta.get("visibility") or "match_summary",
            }
        )

    missing_required = [
        row["field_key"]
        for row in field_rows
        if row["required"] and row["status"] == "unknown"
    ]
    return {
        "version": registry["version"],
        "total_fields": len(field_rows),
        "required_fields": len(required_field_keys()),
        "optional_fields": len(optional_field_keys()),
        "counts": counts,
        "layer_counts": layer_counts,
        "missing_required": missing_required,
        "fields": field_rows,
    }


def safe_match_context(
    stored_fields: dict[str, dict[str, Any]],
    *,
    allowed_user_scopes: list[str] | None = None,
) -> dict[str, Any]:
    """Build matching context using only confirmed, authorized, non-private fields.

    Raw values of private fields and evidence/story text are never included.
    Unknown fields are reported as unknown (never as conflicts).
    """
    user_scopes = set(CONSENT_SCOPES if allowed_user_scopes is None else allowed_user_scopes)
    usable: list[dict[str, Any]] = []
    unknown_or_unusable: list[str] = []
    for meta in load_registry()["fields"]:
        key = meta["field_key"]
        stored = stored_fields.get(key) or {}
        status = stored.get("status") or "unknown"
        field_scopes = set(stored.get("consent_scope") or meta.get("default_consent_scope") or [])
        visibility = stored.get("visibility") or meta.get("visibility") or "private"
        authorized = bool(field_scopes & user_scopes) and "matching" in field_scopes and "matching" in user_scopes
        if status != "confirmed" or not authorized:
            unknown_or_unusable.append(key)
            continue
        if visibility == "private":
            # Private fields may inform matching only as non-quoted summary labels;
            # keep them out of explanation context entirely.
            unknown_or_unusable.append(key)
            continue
        usable.append(
            {
                "field_key": key,
                "label": meta["label"],
                "profile_layer": meta["profile_layer"],
                "value": stored.get("value"),
                "visibility": visibility,
                "source_type": stored.get("source_type"),
            }
        )

    return {
        "usable_fields": usable,
        "unknown_fields": unknown_or_unusable,
        "rules": {
            "no_private_story": True,
            "unknown_is_not_conflict": True,
            "uses_only_confirmed_and_authorized": True,
        },
    }
