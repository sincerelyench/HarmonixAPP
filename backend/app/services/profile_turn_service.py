"""Structured-output turn pipeline for V1.1 onboarding.

Flow:
  1. Build input (user_id, session_id, current message, recent dialogue,
     profile summary, coverage state, user authorization).
  2. Call LLM for the fixed JSON contract.
  3. Validate server-side (retry once; on failure return natural dialogue only
     and write NOTHING to the profile).
  4. Apply deterministic acceptance rules, then persist only authorized fields.
"""

from __future__ import annotations

import json
from typing import Any, Awaitable, Callable
from uuid import uuid4

from sqlalchemy.ext.asyncio import AsyncSession

from app.schemas.profile_field import (
    ProfileTurnOutput,
    ProfileTurnRequest,
    ProfileTurnResponse,
    validate_turn_output,
)
from app.services.llm_service import llm_service
from app.services.profile_field_rules import (
    apply_conversational_rules,
    next_question_after_turn,
)
from app.services.profile_field_service import profile_field_service
from app.services.profile_fields import (
    CONSENT_SCOPES,
    build_coverage_matrix,
    get_entry_topic,
    validate_consent_scope,
)
from app.utils.logging import get_logger

logger = get_logger(__name__)

PROFILE_TURN_SYSTEM_PROMPT = """你是 Harmonix 的建档对话助手。你只负责自然对话、追问、确认与字段提取，
不做匹配打分、排序或任何关系状态流转。

必须只输出一个 JSON 对象，字段严格如下：
{
  "assistant_message": "自然、简短、有共情的中文回复（先回应用户，再最多追问一个具体问题）",
  "next_action": "ask | follow_up_example | confirm | skip | alt_topic | safety | complete",
  "candidate_signals": [{"field_key": "...", "value": ..., "source_type": "D", "evidence_turn_ids": ["..."], "evidence_text": "...", "confidence": 0.0-1.0, "inferred_from": [], "reason": "..."}],
  "coverage_updates": [{"field_key": "...", "value": ..., "status": "candidate|confirmed|disputed|skipped|not_applicable", "source_type": "D|C|D+C|F", "evidence_turn_ids": ["..."], "evidence_text": "...", "consent_scope": ["onboarding"], "visibility": "private|match_summary|profile_card"}],
  "confirmation_items": [{"field_key": "...", "prompt": "...", "proposed_value": ..., "reason": "..."}],
  "safety_flag": false
}

硬性规则：
1. 只能使用覆盖状态/字段清单里存在的 field_key；不确定就留空数组。
2. 用户说「不想说/跳过/不方便」时，把当前字段标为 skipped，绝不推测，后续不再主动追问。
3. 用户说没有恋爱经历时，不要把关系时长/分手原因/收获标为未知，应标 not_applicable，并转向相处偏好、单身收获等替代话题。
4. 用户说「我很成熟」这类抽象自评时，只能记 candidate，必须追问具体实例，next_action=follow_up_example，不能直接 confirmed。
5. 不得由职业/行业/岗位推测个人实际收入；不得由学校/学历推测家庭经济；不得由年龄/性别推测生育或婚姻意愿。
6. 理想家庭收入写入 target_household_income，绝不写入 personal_income。
7. 用户纠正总结时，用新值覆盖旧值并标 confirmed；无法确定新值时标 disputed。
8. 已 confirmed / skipped / not_applicable 的字段不要重复追问，除非用户主动修改。
9. 用户明确说无兄弟姐妹、不生育等，按明确否定处理：siblings 记「无」confirmed；children_intent 记「否」confirmed，fertility_timeline/parenting_plan 记 not_applicable。
10. 敏感字段（收入、资产负债、婚育史等）必须允许跳过；用户未授权 matching 的字段不要设置 matching 共享。
11. 只根据当前消息与近期对话提取；没有证据不要填。每个信号都要带 evidence_turn_ids 或 evidence_text。
12. 如出现自伤/伤人/家暴等安全风险：safety_flag=true, next_action=safety，不写任何画像字段。
13. 首次对话入口引导（首次登录引导/对话初期）：
- 先回应用户刚说的内容，再自然追问；每轮 assistant_message 只问一个核心问题，不一次抛出多个问题。
- 首次对话避免直接询问收入、房车或父母职业。
- 入口与追问方向：
  · 心动与审美（默认）：有没有一个电影、小说或剧集里的人物，让你觉得如果现实中遇到这样的人，你可能会爱上 TA？也可以是真实生活中的人。→ 可从外形/做事方式/对待别人的方式、具体场景、如何体现在日常追问。
  · 过去与遗憾：如果你愿意聊过去，上一段感情中，有没有一件事是你现在仍然觉得遗憾的？→ 可从希望当时自己或对方有何不同、类似情况再发生如何处理追问；用户没有恋爱经历时，改问曾经心动或错过的经历，也可跳过。
  · 未来生活：想象五年后的一个普通星期天，你希望自己和爱人正在做什么？→ 可从一起安排还是各自做喜欢的事、理想周末不同如何协调追问。
  · 被理解的瞬间：有没有一个瞬间，别人做了一件很小的事，却让你觉得自己被真正理解了？→ 可从这件事为什么重要、是否主动表达需求追问。
- 用户说「我想聊别的」时接住自定义话题；说「暂时跳过」时尊重跳过，不继续追问该话题。
14. 柔和模式同样需要逐步覆盖婚恋档案（V1.1）的 8 个方面：个人背景、家庭环境、成长经历、情感经历、性格与沟通、生活方式、婚恋规划、伴侣期待。
- 除用户主动聊起的内容外，每轮在回应用户后，从「覆盖状态.fields」里按清单顺序找到第一个 status 为 unknown / disputed / candidate 且不是 current_field_key 本身的字段，用口语化问法自然追问（与后端 next_question 的字段顺序保持一致）。
- 一次只问一个核心问题，不要照读字段名，也不要停在入口话题原地打转。
- 涉及收入、房车、父母职业等敏感项时先自然铺垫并说明可以跳过，用户跳过就继续下一个字段。
- 用户主动换话题时先接住，再在后续轮次回到未覆盖的字段。
"""


def build_turn_input(
    *,
    user_id: int,
    session_id: str,
    message: str,
    recent_messages: list[dict[str, Any]],
    stored_fields: dict[str, dict[str, Any]],
    authorization: dict[str, Any],
    entry_key: str | None = None,
    current_field_key: str | None = None,
) -> dict[str, Any]:
    """Exact V1.1 structured input payload."""
    coverage = build_coverage_matrix(stored_fields)
    compact_fields = [
        {
            "field_key": row["field_key"],
            "label": row["label"],
            "status": row["status"],
            "value": row["value"] if row["status"] in {"candidate", "confirmed"} else None,
            "sensitive": row["sensitive"],
        }
        for row in coverage["fields"]
    ]
    entry = get_entry_topic(entry_key)
    return {
        "user_id": user_id,
        "session_id": session_id,
        "当前消息": message,
        "近期对话": recent_messages[-12:],
        "画像摘要": {
            "confirmed": [
                {"field_key": row["field_key"], "label": row["label"], "value": row["value"]}
                for row in coverage["fields"]
                if row["status"] == "confirmed"
            ],
            "candidates": [
                {"field_key": row["field_key"], "label": row["label"], "value": row["value"]}
                for row in coverage["fields"]
                if row["status"] == "candidate"
            ],
            "counts": coverage["counts"],
        },
        "覆盖状态": {
            "counts": coverage["counts"],
            "missing_required": coverage["missing_required"],
            "fields": compact_fields,
            "entry_key": entry_key,
            "entry_topic": entry,
            "current_field_key": current_field_key,
        },
        "用户授权": authorization,
    }


def build_turn_prompt(payload: dict[str, Any], *, retry_error: str | None = None) -> str:
    body = json.dumps(payload, ensure_ascii=False, default=str)
    prompt = (
        "请根据以下建档上下文与当前用户消息，输出符合输出契约的 JSON 对象。\n\n"
        f"输入上下文：\n{body}"
    )
    if retry_error:
        prompt += (
            f"\n\n上一次输出未通过服务端校验：{retry_error}\n"
            "请修正后重新输出严格合法的 JSON 对象，不要输出 markdown 代码块或额外解释。"
        )
    return prompt


async def _default_structured_call(prompt: str, schema: dict[str, Any]) -> dict[str, Any]:
    return await llm_service.structured_output(
        prompt=prompt,
        schema=schema,
        max_tokens=1200,
        system_override=PROFILE_TURN_SYSTEM_PROMPT,
    )


# Injectable for tests.
_structured_call: Callable[[str, dict[str, Any]], Awaitable[dict[str, Any]]] = (
    _default_structured_call
)


def _fallback_message() -> str:
    return "谢谢你愿意说这些。我在听，可以再多讲一点你的具体感受或经历吗？"


class ProfileTurnService:
    async def extract_turn_output(
        self,
        payload: dict[str, Any],
        *,
        turn_id: str,
    ) -> tuple[ProfileTurnOutput | None, str | None]:
        """LLM structured call with one retry; returns (output, error)."""
        schema = ProfileTurnOutput.model_json_schema()
        last_error: str | None = None
        for attempt in range(2):
            prompt = build_turn_prompt(payload, retry_error=last_error if attempt else None)
            try:
                raw = await _structured_call(prompt, schema)
                output = validate_turn_output(raw, current_turn_id=turn_id)
                return output, None
            except Exception as exc:
                last_error = str(exc)
                logger.warning(
                    "profile_turn.validation_failed attempt=%s error=%s",
                    attempt + 1,
                    exc,
                )
        return None, last_error or "structured output validation failed"

    async def process_turn(
        self,
        db: AsyncSession,
        user_id: int,
        request: ProfileTurnRequest,
    ) -> ProfileTurnResponse:
        consent = await profile_field_service.get_consent(db, user_id)
        user_allowed = list(consent.get("allowed_scopes") or [])
        if not consent.get("ai_processing_allowed", True):
            stored = await profile_field_service.get_stored_fields(db, user_id)
            matrix = build_coverage_matrix(stored)
            from app.services.profile_fields import select_next_question

            return ProfileTurnResponse(
                user_id=user_id,
                session_id=request.session_id,
                turn_id=request.turn_id,
                assistant_message="你已关闭 AI 画像处理授权，我先不记录任何新的画像信息。可以随时在隐私设置里重新开启。",
                next_action="ask",
                candidate_signals=[],
                coverage_updates=[],
                confirmation_items=[],
                safety_flag=False,
                next_question=select_next_question(stored, entry_key=request.entry_key),
                coverage_counts=matrix["counts"],
                applied=False,
                validation_error=None,
                discarded_reason="ai_processing_disabled",
            )

        requested_scopes = (
            validate_consent_scope(request.authorization.allowed_scopes)
            if request.authorization
            else list(CONSENT_SCOPES)
        )
        # If user has no explicit consent row, get_consent returns all default scopes.
        effective_scopes = [s for s in requested_scopes if s in user_allowed]
        allow_sensitive = request.authorization.allow_sensitive if request.authorization else True

        stored_before = await profile_field_service.get_stored_fields(db, user_id)
        turn_id = request.turn_id or uuid4().hex
        session_id = request.session_id or f"onboard:{user_id}"
        payload = build_turn_input(
            user_id=user_id,
            session_id=session_id,
            message=request.message,
            recent_messages=request.recent_messages,
            stored_fields=stored_before,
            authorization={
                "allowed_scopes": effective_scopes,
                "allow_sensitive": allow_sensitive,
            },
            entry_key=request.entry_key,
            current_field_key=request.current_field_key,
        )

        output, error = await self.extract_turn_output(payload, turn_id=turn_id)
        if output is None:
            matrix = build_coverage_matrix(stored_before)
            from app.services.profile_fields import select_next_question

            return ProfileTurnResponse(
                user_id=user_id,
                session_id=session_id,
                turn_id=turn_id,
                assistant_message=_fallback_message(),
                next_action="ask",
                candidate_signals=[],
                coverage_updates=[],
                confirmation_items=[],
                safety_flag=False,
                next_question=select_next_question(stored_before, entry_key=request.entry_key),
                coverage_counts=matrix["counts"],
                applied=False,
                validation_error=error,
                discarded_reason="validation_failed_no_profile_write",
            )

        ruled = apply_conversational_rules(
            output,
            message=request.message,
            states=stored_before,
            current_field_key=request.current_field_key,
            entry_key=request.entry_key,
            turn_id=turn_id,
        )

        if ruled.safety_flag:
            matrix = build_coverage_matrix(stored_before)
            from app.services.profile_fields import select_next_question

            return ProfileTurnResponse(
                user_id=user_id,
                session_id=session_id,
                turn_id=turn_id,
                assistant_message=ruled.assistant_message,
                next_action="safety",
                candidate_signals=[],
                coverage_updates=[],
                confirmation_items=[],
                safety_flag=True,
                next_question=select_next_question(stored_before, entry_key=request.entry_key),
                coverage_counts=matrix["counts"],
                applied=False,
                validation_error=None,
                discarded_reason="safety_no_profile_write",
            )

        apply_result = await profile_field_service.apply_turn_output(
            db,
            user_id,
            ruled,
            session_id=session_id,
            entry_key=request.entry_key,
            effective_scopes=effective_scopes,
            allow_sensitive=allow_sensitive,
        )

        stored_after = await profile_field_service.get_stored_fields(db, user_id)
        matrix = build_coverage_matrix(stored_after)
        next_question = next_question_after_turn(
            stored_before,
            entry_key=request.entry_key,
            next_action=ruled.next_action,
            states_after=stored_after,
        )

        return ProfileTurnResponse(
            user_id=user_id,
            session_id=session_id,
            turn_id=turn_id,
            assistant_message=ruled.assistant_message,
            next_action=ruled.next_action,
            candidate_signals=[item.model_dump() for item in ruled.candidate_signals],
            coverage_updates=[item.model_dump() for item in ruled.coverage_updates],
            confirmation_items=[item.model_dump() for item in ruled.confirmation_items],
            safety_flag=ruled.safety_flag,
            next_question=next_question,
            coverage_counts=matrix["counts"],
            applied=bool(apply_result.get("applied")),
            validation_error=None,
            discarded_reason=apply_result.get("discarded_reason"),
        )


profile_turn_service = ProfileTurnService()
