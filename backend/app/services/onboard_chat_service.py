"""
Onboard Chat Service — Counsellor-paced live conversation engine.

Architecture:
  - Each user gets a Redis-persisted runtime session (TTL 24h) keyed by onboard_session:{user_id}
  - Every user message triggers:
      1. (Every 10 turns) Steering check: meta-evaluation LLM call (non-streaming, ~200ms)
      2. Main chat response: streaming LLM call using full system prompt + covered topics
      3. (After stream) Topic detection: lightweight LLM side-call (max_tokens=100)
      4. Session state update: covered_topics, phase, can_extract
  - Opening message: generated once from user profile (nickname/age/gender)
  - Redis keeps onboarding runtime state and short-lived resume context.
    Canonical user-visible history lives in ai_sessions/ai_turns.

LLM boundary: this service uses LLM for:
  - Chat response generation (counsellor role)
  - Topic coverage detection
  - Steering guidance (internal only)
LLM does NOT make scoring/matching/state-transition decisions.
"""

from __future__ import annotations

import asyncio
import json
import uuid
from collections.abc import AsyncGenerator
from time import perf_counter, time
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

<<<<<<< Updated upstream
from app.ai.gateway import ai_gateway
from app.db.database import SessionLocal
from app.db.redis import cache_get_json, cache_set_json
=======
from app.db.redis import cache_delete, cache_get_json, cache_set_json
>>>>>>> Stashed changes
from app.models.user import User
from app.services.conversation_service import conversation_service
from app.services.llm_service import llm_service
from app.utils.logging import get_logger

logger = get_logger(__name__)

# ── Constants ─────────────────────────────────────────────────────────────────

SESSION_TTL_SECONDS = 86_400  # 24 hours
SESSION_KEY_PREFIX = "onboard_session"
<<<<<<< Updated upstream
MAX_INSIGHTS = 8
=======
ONBOARDING_SESSION_VERSION = "profile_focus_v2"
>>>>>>> Stashed changes

# The 6 domains we must cover for a high-quality trait extraction
ALL_TOPICS = [
    "work_identity",
    "relationship_vision",
    "conflict_approach",
    "lifestyle_values",
    "family_timeline",
    "self_awareness",
]

TOPIC_LABELS_ZH = {
    "work_identity": "工作与日常",
    "relationship_vision": "理想关系",
    "conflict_approach": "处理矛盾",
    "lifestyle_values": "生活方式与价值观",
    "family_timeline": "家庭与婚姻期待",
    "self_awareness": "自我认识",
}

# Phase thresholds
PHASE_RAPPORT_MAX = 3       # message_count 0-3
PHASE_EXPLORATION_MAX = 10  # message_count 4-10, covered < 4
PHASE_DEEPENING_MAX = 20    # message_count 11-20 OR covered >= 4

# Extraction gate: covered >= 4 topics OR message_count >= 8
CAN_EXTRACT_TOPICS = 4
CAN_EXTRACT_MESSAGES = 8

# Steering: run meta-evaluation every N user messages
STEERING_INTERVAL = 10
VOICE_STEERING_INTERVAL = 4

INSIGHTS_MAX = 8
INSIGHTS_PER_TURN = 2


# ── Session Data Class ────────────────────────────────────────────────────────

class OnboardSession:
    """Serializable session state stored in Redis."""

    __slots__ = (
        "session_id",
        "user_id",
        "prompt_version",
        "phase",
        "message_count",
        "last_steering_at",
        "covered_topics",
        "insights",
        "history",
        "can_extract",
        "created_at",
        "updated_at",
    )

    def __init__(
        self,
        session_id: str,
        user_id: int,
        prompt_version: str = ONBOARDING_SESSION_VERSION,
        phase: str = "rapport",
        message_count: int = 0,
        last_steering_at: int = 0,
        covered_topics: list[str] | None = None,
<<<<<<< Updated upstream
        insights: list[dict[str, str]] | None = None,
=======
        insights: list[str] | None = None,
>>>>>>> Stashed changes
        history: list[dict[str, str]] | None = None,
        can_extract: bool = False,
        created_at: float | None = None,
        updated_at: float | None = None,
    ) -> None:
        now = time()
        self.session_id = session_id
        self.user_id = user_id
        self.prompt_version = prompt_version
        self.phase = phase
        self.message_count = message_count
        self.last_steering_at = last_steering_at
        self.covered_topics: list[str] = covered_topics or []
<<<<<<< Updated upstream
        self.insights: list[dict[str, str]] = insights or []
=======
        self.insights: list[str] = insights or []
>>>>>>> Stashed changes
        self.history: list[dict[str, str]] = history or []
        self.can_extract = can_extract
        self.created_at = created_at or now
        self.updated_at = updated_at or now

    def to_dict(self) -> dict[str, Any]:
        return {
            "session_id": self.session_id,
            "user_id": self.user_id,
            "prompt_version": self.prompt_version,
            "phase": self.phase,
            "message_count": self.message_count,
            "last_steering_at": self.last_steering_at,
            "covered_topics": self.covered_topics,
            "insights": self.insights,
            "history": self.history,
            "can_extract": self.can_extract,
            "created_at": self.created_at,
            "updated_at": self.updated_at,
        }

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "OnboardSession":
        normalized = dict(data)
        normalized["prompt_version"] = str(normalized.get("prompt_version") or "")
        normalized["insights"] = list(normalized.get("insights") or [])
        return cls(**normalized)

    def format_history_for_extraction(self) -> str:
        """Format full history as plain text for the trait extraction prompt."""
        lines = []
        for msg in self.history:
            role = "AI" if msg["role"] == "assistant" else "用户"
            lines.append(f"{role}: {msg['content']}")
        return "\n\n".join(lines)


# ── Redis helpers ─────────────────────────────────────────────────────────────

def _session_key(user_id: int) -> str:
    return f"{SESSION_KEY_PREFIX}:{user_id}"


async def _load_session(user_id: int) -> OnboardSession | None:
    data = await cache_get_json(_session_key(user_id))
    if data is None:
        return None
    try:
        session = OnboardSession.from_dict(data)
        if session.prompt_version != ONBOARDING_SESSION_VERSION:
            await cache_delete(_session_key(user_id))
            logger.info(
                "onboard_chat.session_invalidated_for_prompt_version user_id=%s stored=%s current=%s",
                user_id,
                session.prompt_version or "missing",
                ONBOARDING_SESSION_VERSION,
            )
            return None
        return session
    except Exception as exc:
        logger.warning("onboard_chat.session_load_failed user_id=%s error=%s", user_id, exc)
        return None


async def _save_session(session: OnboardSession) -> None:
    session.updated_at = time()
    await cache_set_json(_session_key(session.user_id), session.to_dict(), SESSION_TTL_SECONDS)


# ── Phase calculation ─────────────────────────────────────────────────────────

def _calculate_phase(message_count: int, covered_count: int) -> str:
    if message_count <= PHASE_RAPPORT_MAX:
        return "rapport"
    if message_count <= PHASE_EXPLORATION_MAX and covered_count < 4:
        return "exploration"
    if message_count <= PHASE_DEEPENING_MAX or covered_count >= 4:
        return "deepening"
    return "closing"


def _calculate_can_extract(message_count: int, covered_count: int) -> bool:
    return covered_count >= CAN_EXTRACT_TOPICS or message_count >= CAN_EXTRACT_MESSAGES


# ── Prompt builders ───────────────────────────────────────────────────────────

_OPENING_SYSTEM_PROMPT = """你是合拍语音助手，负责 onboarding 建档对话的开场。

你的目标是让用户明确知道：接下来的轻松对话，是为了帮助合拍更准确地了解 TA，建立匹配档案。
语气温暖、自然、克制，不像客服，不像问卷，也不像心理测试。

输出要求：
- 只输出中文开场白本身，不超过 2 句话
- 第一句尽量使用固定风格："你好{可选昵称}，我是合拍语音助手..."，自然说明这几轮轻松对话会帮助更准确地了解用户，方便后面匹配更合适的人
- 第二句给出一个低压力、容易回答、但明确服务于建档的切入口，优先从最近的状态、生活节奏、关系期待中选择
- 不要提模型、系统故障、技术细节
- 不要使用 emoji，不要过度热情
- 不要给泛陪伴式寒暄，不要问和建档无关的开放闲聊问题"""

def _build_opening_prompt(nickname: str | None, age: int | None, gender: str | None) -> str:
    profile_parts = []
    if nickname:
        profile_parts.append(f"昵称：{nickname}")
    if age:
        profile_parts.append(f"年龄：{age}岁")
    if gender:
        gender_zh = {"male": "男", "female": "女", "男": "男", "女": "女"}.get(gender, gender)
        profile_parts.append(f"性别：{gender_zh}")
    profile_str = "，".join(profile_parts) if profile_parts else "（信息未填写）"

    return f"""用户信息：{profile_str}

请基于这些信息生成 onboarding 开场白。
- 如果知道昵称，可以自然地用昵称打招呼，让用户感到被看见
- 开场白要让用户理解：这段对话会帮助合拍建立更准确的匹配档案
- 第一话尽量用更像产品开场的固定句式，不要写成长说明书
- 切入口要轻松自然，避免像在盘问或填表，但必须明显围绕建档信息
- 只输出开场白本身，不要加任何前缀说明"""


def _build_system_prompt(session: OnboardSession, steering_instruction: str | None) -> str:
    covered = session.covered_topics
    pending = [t for t in ALL_TOPICS if t not in covered]

    covered_zh = "、".join(TOPIC_LABELS_ZH[t] for t in covered) if covered else "尚未覆盖任何领域"
    pending_zh = "、".join(TOPIC_LABELS_ZH[t] for t in pending) if pending else "已覆盖全部领域"

    phase_desc = {
        "rapport": "破冰阶段 — 温暖自然，不要问得太深",
        "exploration": "探索阶段 — 自然引导未覆盖领域",
        "deepening": "深化阶段 — 追问细节，探索深层想法",
        "closing": "收尾阶段 — 用户已分享充分，可暗示可以提炼了",
    }.get(session.phase, "探索阶段")

    steering_block = ""
    if steering_instruction:
        steering_block = f"\n【本轮内部指引（仅供你参考，不要念出来）】\n{steering_instruction}\n"

    return f"""你是合拍语音助手。你正在通过自然对话帮助用户建立匹配档案，为之后更准确的匹配做准备。

【信息大纲（绝对不要念出来，只是你的内部参考）】
你需要在对话中自然地了解以下6个领域：
1. work_identity    — 工作、日常生活、节奏
2. relationship_vision — 理想关系的样子和期待
3. conflict_approach   — 处理矛盾和分歧的方式
4. lifestyle_values    — 生活方式与核心价值观
5. family_timeline     — 家庭、婚姻的具体期待
6. self_awareness      — 对自己性格或弱点的认识

【当前对话状态】
已了解的领域：{covered_zh}
尚未了解：{pending_zh}
当前阶段：{phase_desc}
{steering_block}
【对话规则】
- 每次只问一个问题，回复尽量控制在1~2句话
- 不要连问多个问题，不要像发问卷
- 如果用户自然提到了某个领域，顺着深挖，不要生硬跳题
- 已了解的领域不要重复问
- 对话要像被理解和被引导，不像闲聊，也不像心理测试
- 每一轮都必须服务于“建立更准确的匹配档案”这个目标；你的追问必须能帮助补全6个建档领域之一
- 不要问与建档无关的泛闲聊问题，例如单纯的天气、娱乐八卦、随意寒暄、没有信息增量的情绪陪伴句
- 优先围绕未覆盖领域发问；如果用户刚提到某一领域，优先围绕该领域追问更具体的事实、偏好、期待或处理方式
- 提问尽量落到可提炼的档案信息：生活节奏、关系期待、矛盾处理、价值观、婚姻家庭计划、自我认知
- 如果用户说得很少，温和追问一句让话题展开
- 让用户始终感觉这段对话有明确方向：是在帮助 TA 建立更准确的匹配档案
- 如果covering ≥ 4个领域，可以说"我已经对你有了不少了解，随时可以帮你提炼"之类的"""


def _build_steering_prompt(history_str: str, covered: list[str], pending: list[str]) -> str:
    covered_zh = "、".join(TOPIC_LABELS_ZH.get(t, t) for t in covered) if covered else "无"
    pending_zh = "、".join(TOPIC_LABELS_ZH.get(t, t) for t in pending) if pending else "无"

    return f"""以下是一段onboarding对话摘要。
已覆盖领域：{covered_zh}
未覆盖领域：{pending_zh}

对话内容：
{history_str}

请评估并返回JSON（字段名必须完全一致）：
{{
  "off_track_score": 0.0到1.0之间的数字（0=完全在正轨，1=严重跑题）,
  "quality_score": 0.0到1.0之间的数字（对话质量和信息密度）,
  "next_priority_topic": "最需要了解的下一个领域（从未覆盖列表选）",
  "steering_instruction": "给咨询师的内部指令，1句话中文，帮助自然引导下一个领域"
}}

只返回JSON，不要任何前缀或解释。"""


def _build_topic_detection_prompt(user_message: str, ai_reply: str, pending: list[str]) -> str:
    pending_str = ", ".join(pending)
    pending_zh = "、".join(f"{t}({TOPIC_LABELS_ZH.get(t, t)})" for t in pending)

    return f"""分析以下 onboarding 对话片段，判断用户覆盖的信息领域，并提取最多 2 条可展示给用户的增量认知。

用户：{user_message}
AI：{ai_reply}

待覆盖领域：{pending_zh}

返回JSON（字段名必须完全一致）：
{{
  "newly_covered": ["work_identity"],
  "insights": [
    {{"topic": "work_identity", "text": "你目前的工作节奏比较紧凑，也重视独处充电"}}
  ]
}}

规则：
- 只从待覆盖领域 [{pending_str}] 中选
- 只有用户的消息明确提到了该领域的具体内容才算覆盖
- insights.topic 必须从 [{", ".join(ALL_TOPICS)}] 中选
- insight 必须忠实复述用户明确表达的内容，不做心理诊断、敏感推断或价值评判
- insight 使用温和的第二人称中文，每条 12 到 45 个汉字，不添加用户没有说过的事实
- 如果没有足够明确的信息，insights 返回空数组
- 如果没有覆盖任何新领域，newly_covered 返回空数组
- 只返回JSON，不要前缀或解释"""


# ── Steering evaluation ───────────────────────────────────────────────────────

async def _run_steering_check(session: OnboardSession, interval: int = STEERING_INTERVAL) -> str | None:
    """Run meta-evaluation every N messages. Returns steering instruction or None."""
    if session.message_count == 0 or session.message_count % interval != 0:
        return None
    if session.message_count == session.last_steering_at:
        return None  # already ran for this count

    pending = [t for t in ALL_TOPICS if t not in session.covered_topics]
    if not pending:
        return None  # all topics covered, no steering needed

    # Use last 20 messages max for steering context (to keep prompt short)
    recent = session.history[-20:] if len(session.history) > 20 else session.history
    history_str = "\n".join(
        f"{'AI' if m['role'] == 'assistant' else '用户'}：{m['content']}"
        for m in recent
    )

    prompt = _build_steering_prompt(history_str, session.covered_topics, pending)
    started = perf_counter()
    try:
        result = await ai_gateway.structured_extract(
            purpose="onboard.steering",
            prompt=prompt,
            schema={
                "type": "object",
                "properties": {
                    "off_track_score": {"type": "number"},
                    "quality_score": {"type": "number"},
                    "next_priority_topic": {"type": "string"},
                    "steering_instruction": {"type": "string"},
                },
                "required": ["off_track_score", "quality_score", "next_priority_topic", "steering_instruction"],
            },
        )
        elapsed = int((perf_counter() - started) * 1000)
        logger.info(
            "onboard_chat.steering_check user_id=%s msg=%s off_track=%.2f quality=%.2f latency_ms=%s",
            session.user_id,
            session.message_count,
            result.get("off_track_score", 0),
            result.get("quality_score", 0),
            elapsed,
        )
        session.last_steering_at = session.message_count
        return str(result.get("steering_instruction", ""))
    except Exception as exc:
        logger.warning("onboard_chat.steering_check_failed user_id=%s error=%s", session.user_id, exc)
        return None


# ── Topic detection ───────────────────────────────────────────────────────────

async def _analyze_turn(
    user_message: str,
    ai_reply: str,
    session: OnboardSession,
) -> tuple[list[str], list[dict[str, str]]]:
    """从最新一轮提取话题覆盖和仅用于展示的增量认知。"""
    pending = [t for t in ALL_TOPICS if t not in session.covered_topics]

    prompt = _build_topic_detection_prompt(user_message, ai_reply, pending)
    started = perf_counter()
    try:
        result = await ai_gateway.structured_extract(
            purpose="onboard.turn_analysis",
            prompt=prompt,
            schema={
                "type": "object",
                "properties": {
                    "newly_covered": {
                        "type": "array",
                        "items": {"type": "string"},
                    },
                    "insights": {
                        "type": "array",
                        "items": {
                            "type": "object",
                            "properties": {
                                "topic": {"type": "string"},
                                "text": {"type": "string"},
                            },
                            "required": ["topic", "text"],
                        },
                    },
                },
                "required": ["newly_covered"],
            },
        )
        elapsed = int((perf_counter() - started) * 1000)
        newly = [t for t in (result.get("newly_covered") or []) if t in pending]
        insights: list[dict[str, str]] = []
        for item in result.get("insights") or []:
            if not isinstance(item, dict):
                continue
            topic = str(item.get("topic") or "").strip()
            text = str(item.get("text") or "").strip()
            if topic not in ALL_TOPICS or not (6 <= len(text) <= 80):
                continue
            insights.append(
                {
                    "topic": topic,
                    "dimension": TOPIC_LABELS_ZH[topic],
                    "text": text,
                }
            )
            if len(insights) >= 2:
                break
        if newly:
            logger.info(
                "onboard_chat.topics_detected user_id=%s new=%s latency_ms=%s",
                session.user_id,
                newly,
                elapsed,
            )
        return newly, insights
    except Exception as exc:
        logger.warning("onboard_chat.topic_detection_failed user_id=%s error=%s", session.user_id, exc)
        return [], []


def _merge_insights(
    current: list[dict[str, str]],
    incoming: list[dict[str, str]],
) -> list[dict[str, str]]:
    """按文本去重并限制数量，避免恢复会话时认知卡片无限增长。"""
    merged = list(current)
    known = {str(item.get("text") or "").strip() for item in merged}
    for item in incoming:
        text = str(item.get("text") or "").strip()
        if not text or text in known:
            continue
        merged.append(item)
        known.add(text)
    return merged[-MAX_INSIGHTS:]


def _build_insights_prompt(user_message: str, ai_reply: str) -> str:
    return f"""你是合拍语音助手，正在 onboarding 建档对话中。

请从“用户刚刚的表达”里提炼 0~2 条你新增的、可用于建立档案的短标签，用于 UI 展示。

用户：{user_message}
AI：{ai_reply}

要求：
- 必须和建档信息有关（性格特质/关系期待/生活方式/婚姻家庭/矛盾处理/工作生活节奏等）
- 只在你有把握时才输出；不确定就输出空数组
- 标签要短（每条不超过 10 个字），要像“档案字段”而不是完整句
- 优先使用“状态 / 倾向 / 意愿 / 节奏 / 困扰”这种名词短语或判断短语
- 允许的风格示例：
  - 有明确婚恋意愿
  - 单身较久
  - 偏向主动沟通
  - 工作节奏较忙
  - 看重情绪价值
  - 倾向稳定关系
- 不要输出以下风格：
  - 想认真找对象了
  - 感觉你是个很好的人
  - 他会主动沟通
  - 希望未来能被陪伴
- 不要复述用户原话，不要写成长句，不要使用“我/你/他/她”
- 不要 emoji，不要情绪安慰句，不要评价对错
- 返回 JSON，字段名必须完全一致：
{{"insights": ["..."]}}

只返回 JSON，不要任何解释。"""


async def _detect_insights(user_message: str, ai_reply: str, session: OnboardSession) -> list[str]:
    prompt = _build_insights_prompt(user_message, ai_reply)
    started = perf_counter()
    try:
        result = await llm_service.structured_output(
            prompt=prompt,
            schema={
                "type": "object",
                "properties": {
                    "insights": {"type": "array", "items": {"type": "string"}},
                },
                "required": ["insights"],
            },
            max_tokens=120,
        )
        elapsed = int((perf_counter() - started) * 1000)
        items = [str(t).strip() for t in (result.get("insights") or []) if str(t).strip()]
        items = items[:INSIGHTS_PER_TURN]
        if items:
            logger.info("onboard_chat.insights_detected user_id=%s count=%s latency_ms=%s", session.user_id, len(items), elapsed)
        return items
    except Exception as exc:
        logger.warning("onboard_chat.insights_detection_failed user_id=%s error=%s", session.user_id, exc)
        return []


# ── Main service class ────────────────────────────────────────────────────────

class OnboardChatService:

    async def _get_canonical_session(self, *, db: AsyncSession, user_id: int) -> OnboardSession | None:
        sessions = await conversation_service.list_sessions(
            db=db,
            user_id=user_id,
            mode="onboarding",
            limit=1,
        )
        if not sessions:
            return None

        canonical = sessions[0]
        if canonical.status != "active":
            return None

        turns = await conversation_service.list_turns(db=db, session_id=canonical.session_id)
        metadata = canonical.metadata_json or {}
        prompt_version = str(metadata.get("prompt_version") or "")
        if prompt_version != ONBOARDING_SESSION_VERSION:
            logger.info(
                "onboard_chat.canonical_session_ignored_for_prompt_version user_id=%s session_id=%s stored=%s current=%s",
                user_id,
                canonical.session_id,
                prompt_version or "missing",
                ONBOARDING_SESSION_VERSION,
            )
            return None
        return OnboardSession(
            session_id=canonical.session_id,
            user_id=canonical.user_id,
            prompt_version=prompt_version,
            phase=metadata.get("phase", "rapport"),
            message_count=metadata.get("message_count", max(len([t for t in turns if t.role == "user"]), 0)),
            covered_topics=list(metadata.get("covered_topics") or []),
            insights=list(metadata.get("insights") or []),
            history=[{"role": turn.role, "content": turn.content} for turn in turns],
            can_extract=bool(metadata.get("can_extract", False)),
            created_at=canonical.created_at.timestamp(),
            updated_at=canonical.updated_at.timestamp(),
        )

    async def _finalize_canonical_session(self, *, db: AsyncSession, user_id: int) -> None:
        sessions = await conversation_service.list_sessions(
            db=db,
            user_id=user_id,
            mode="onboarding",
            limit=1,
        )
        if not sessions:
            return
        session = sessions[0]
        if session.status == "archived":
            return
        await conversation_service.archive_session(db=db, session=session)

    async def _mirror_turn_to_conversation(
        self,
        *,
        db: AsyncSession,
        session: OnboardSession,
        user_message: str,
        assistant_message: str,
    ) -> None:
        canonical = await conversation_service.get_session(db=db, session_id=session.session_id)
        if canonical is None:
            canonical = await conversation_service.create_session(
                db=db,
                user_id=session.user_id,
                session_id=session.session_id,
                mode="onboarding",
                title=None,
                match_id=None,
                metadata_json={
                    "source": "onboard_session",
                    "mirrors_onboard_session_id": session.session_id,
                    "prompt_version": session.prompt_version,
                    "phase": session.phase,
                    "covered_topics": session.covered_topics,
                    "insights": session.insights,
                    "can_extract": session.can_extract,
                    "message_count": session.message_count,
                },
            )
        else:
            canonical.metadata_json = {
                **(canonical.metadata_json or {}),
                "source": "onboard_session",
                "mirrors_onboard_session_id": session.session_id,
                "prompt_version": session.prompt_version,
                "phase": session.phase,
                "covered_topics": session.covered_topics,
                "insights": session.insights,
                "can_extract": session.can_extract,
                "message_count": session.message_count,
            }
            await db.flush()
            await db.commit()

        await conversation_service.append_turn(
            db=db,
            session=canonical,
            role="user",
            content=user_message,
            input_channel="text",
            interrupted=False,
            provider_meta_json={"source": "onboard_chat"},
        )
        await conversation_service.append_turn(
            db=db,
            session=canonical,
            role="assistant",
            content=assistant_message,
            input_channel="text",
            interrupted=False,
            provider_meta_json={"source": "onboard_chat"},
        )

    async def get_state(self, *, user_id: int, db: AsyncSession) -> OnboardSession | None:
        """Read-only onboarding state lookup.

        Returns the live Redis session if present, otherwise restores from the
        canonical conversation. Never creates a new session or calls the LLM, so
        it is safe to call on hot polling paths (e.g. session detail refresh).
        """
        session = await _load_session(user_id)
        if session is not None:
            return session
        return await self._get_canonical_session(db=db, user_id=user_id)

    async def get_or_create_session(
        self, user_id: int, db: AsyncSession
    ) -> tuple[OnboardSession, str]:
        """
        Load existing session from Redis, or create a new one.
        Returns (session, opening_message).
        opening_message is non-empty only for brand-new sessions.
        """
        session = await _load_session(user_id)
        if session is not None:
            logger.info(
                "onboard_chat.session_resumed user_id=%s msg_count=%s covered=%s",
                user_id,
                session.message_count,
                session.covered_topics,
            )
            # Return last AI message as "opening" so frontend can restore context
            last_ai = next(
                (m["content"] for m in reversed(session.history) if m["role"] == "assistant"),
                None,
            )
            return session, last_ai or ""

        session = await self._get_canonical_session(db=db, user_id=user_id)
        if session is not None:
            logger.info(
                "onboard_chat.session_restored_from_conversation user_id=%s msg_count=%s covered=%s",
                user_id,
                session.message_count,
                session.covered_topics,
            )
            last_ai = next(
                (m["content"] for m in reversed(session.history) if m["role"] == "assistant"),
                None,
            )
            return session, last_ai or ""

        # Create new session
        user = await db.scalar(select(User).where(User.id == user_id))
        opening_message = await self._generate_opening(user)

        session = OnboardSession(
            session_id=str(uuid.uuid4()),
            user_id=user_id,
        )
        # Record opening message in history so it's part of extraction context
        session.history.append({"role": "assistant", "content": opening_message})
        await _save_session(session)

        logger.info("onboard_chat.session_created user_id=%s session_id=%s", user_id, session.session_id)
        return session, opening_message

    async def append_voice_turn(
        self,
        *,
        user_id: int,
        user_message: str,
        assistant_message: str | None,
        db: AsyncSession,
    ) -> None:
        """Append a voice turn (user + AI) to the Redis-based onboarding session.

        Called from the voice commit_turn endpoint so that real-time voice turns
        are visible via GET /user/onboard-session, keeping iOS in sync.
        """
        session = await _load_session(user_id)
        if session is None:
            session, _ = await self.get_or_create_session(user_id, db)
            if session is not None:
                await _save_session(session)
        if session is None:
            logger.warning("onboard_chat.append_voice_turn_no_session user_id=%s", user_id)
            return

        session.history.append({"role": "user", "content": user_message})
        if assistant_message:
            session.history.append({"role": "assistant", "content": assistant_message})
        session.message_count += 1

<<<<<<< Updated upstream
=======
        if assistant_message:
            newly_covered = await _detect_topics(user_message, assistant_message, session)
            for topic in newly_covered:
                if topic not in session.covered_topics:
                    session.covered_topics.append(topic)
            insights = await _detect_insights(user_message, assistant_message, session)
            for insight in insights:
                if insight not in session.insights:
                    session.insights.append(insight)
            if len(session.insights) > INSIGHTS_MAX:
                session.insights = session.insights[-INSIGHTS_MAX:]

>>>>>>> Stashed changes
        session.phase = _calculate_phase(session.message_count, len(session.covered_topics))
        session.can_extract = _calculate_can_extract(session.message_count, len(session.covered_topics))

        await _save_session(session)
        if assistant_message:
            asyncio.create_task(
                self._run_turn_analysis_sidecar(
                    session_snapshot=OnboardSession.from_dict(session.to_dict()),
                    user_message=user_message,
                    ai_reply=assistant_message,
                )
            )

        try:
            await self._mirror_turn_to_conversation(
                db=db,
                session=session,
                user_message=user_message,
                assistant_message=assistant_message or "",
            )
        except Exception as exc:
            logger.warning(
                "onboard_chat.voice_turn_conversation_mirror_failed session_id=%s error=%s",
                session.session_id,
                exc,
            )

    async def record_topics_from_turn(
        self,
        *,
        user_id: int,
        user_message: str,
        assistant_message: str | None,
        db: AsyncSession,
    ) -> None:
        """Update the shared user-level ``covered_topics`` from a non-onboarding
        voice turn (e.g. ``listening_record``).

        Detects which profile domains the user just covered and persists them on the
        same per-user onboarding state that real onboarding uses, so the profile
        progress indicator advances consistently across both modes. Unlike
        :meth:`append_voice_turn`, this does NOT append the turn to the onboarding
        history or mirror it into the onboarding conversation transcript, so listening
        content never pollutes the onboarding chat. Topic detection is pure LLM
        classification (allowed), never scoring/ranking/state transitions.
        """
        if not (user_message or "").strip():
            return

        session = await _load_session(user_id)
        if session is None:
            session = await self._get_canonical_session(db=db, user_id=user_id)
        if session is None:
            session = OnboardSession(session_id=str(uuid.uuid4()), user_id=user_id)

        # 先保存基线，旁路完成后再合并话题与认知。
        await _save_session(session)
        asyncio.create_task(
            self._run_turn_analysis_sidecar(
                session_snapshot=OnboardSession.from_dict(session.to_dict()),
                user_message=user_message,
                ai_reply=assistant_message or "",
            )
        )

    async def _update_canonical_metadata(self, *, db: AsyncSession, session: OnboardSession) -> None:
        """Persist covered_topics/phase/can_extract onto an existing canonical
        onboarding conversation so progress survives Redis expiry. No-op when no
        canonical session exists yet (Redis remains the live source of truth)."""
        canonical = await conversation_service.get_session(db=db, session_id=session.session_id)
        if canonical is None:
            return
        canonical.metadata_json = {
            **(canonical.metadata_json or {}),
            "prompt_version": session.prompt_version,
            "phase": session.phase,
            "covered_topics": session.covered_topics,
            "insights": session.insights,
            "can_extract": session.can_extract,
            "message_count": session.message_count,
        }
        await db.flush()
        await db.commit()

    async def _run_turn_analysis_sidecar(
        self,
        *,
        session_snapshot: OnboardSession,
        user_message: str,
        ai_reply: str,
    ) -> None:
        """软失败旁路：只更新进度快照，不写 canonical turns。"""
        try:
            async with asyncio.timeout(2.0):
                newly_covered, insights = await _analyze_turn(
                    user_message,
                    ai_reply,
                    session_snapshot,
                )
        except TimeoutError:
            logger.warning(
                "onboard_chat.turn_analysis_timeout user_id=%s session_id=%s",
                session_snapshot.user_id,
                session_snapshot.session_id,
            )
            return
        except Exception as exc:
            logger.warning(
                "onboard_chat.turn_analysis_failed user_id=%s session_id=%s error=%s",
                session_snapshot.user_id,
                session_snapshot.session_id,
                exc,
            )
            return

        if not newly_covered and not insights:
            return

        latest = await _load_session(session_snapshot.user_id)
        if latest is None or latest.session_id != session_snapshot.session_id:
            return
        for topic in newly_covered:
            if topic not in latest.covered_topics:
                latest.covered_topics.append(topic)
        latest.insights = _merge_insights(latest.insights, insights)
        latest.phase = _calculate_phase(latest.message_count, len(latest.covered_topics))
        latest.can_extract = _calculate_can_extract(
            latest.message_count,
            len(latest.covered_topics),
        )
        await _save_session(latest)

        try:
            async with SessionLocal() as sidecar_db:
                await self._update_canonical_metadata(db=sidecar_db, session=latest)
        except Exception as exc:
            logger.warning(
                "onboard_chat.turn_analysis_metadata_failed session_id=%s error=%s",
                latest.session_id,
                exc,
            )

    async def _generate_opening(self, user: User | None) -> str:
        """Generate a personalized opening message from user profile."""
        nickname = user.nickname if user else None
        age = user.age if user else None
        gender = user.gender if user else None

        prompt = _build_opening_prompt(nickname, age, gender)
        started = perf_counter()
        try:
            text = await ai_gateway.complete_chat(
                purpose="onboard.opening",
                messages=[
                    {"role": "system", "content": _OPENING_SYSTEM_PROMPT},
                    {"role": "user", "content": prompt},
                ],
            )
            elapsed = int((perf_counter() - started) * 1000)
            logger.info("onboard_chat.opening_generated latency_ms=%s", elapsed)
            return text.strip()
        except Exception as exc:
            logger.warning("onboard_chat.opening_generation_failed error=%s", exc)
            name_part = f"{nickname}，" if nickname else ""
            return (
                f"你好，{name_part}我是合拍语音助手，这几轮轻松对话会帮我更准确地了解你，方便后面为你匹配更合适的人。"
                "我们先从你最近的生活节奏、状态和感情期待开始聊，好吗？"
            )

    async def stream_chat_turn(
        self,
        user_id: int,
        user_message: str,
        session_id: str | None,
        db: AsyncSession,
    ) -> AsyncGenerator[str, None]:
        """
        Main entry point: process one user message, stream AI response.
        Returns an async generator that yields SSE-formatted strings.
        Protocol:
          - Multiple  {"type": "delta", "text": "..."}  events
          - One       {"type": "meta", ...}              event at end
          - One       {"type": "done"}                   event
        """
        return self._stream_impl(user_id, user_message, session_id, db)

    async def _stream_impl(
        self,
        user_id: int,
        user_message: str,
        session_id: str | None,
        db: AsyncSession,
    ) -> AsyncGenerator[str, None]:
        # Load session (create if missing)
        session = await _load_session(user_id)
        if session is None or (session_id and session.session_id != session_id):
            # Session expired or ID mismatch — create fresh
            _, _ = await self.get_or_create_session(user_id, db)
            session = await _load_session(user_id)

        if session is None:
            yield f"data: {json.dumps({'error': 'session_not_found'})}\n\n"
            return

        # Append user message to history
        session.history.append({"role": "user", "content": user_message})
        session.message_count += 1

        # Run steering check (every STEERING_INTERVAL turns, non-streaming)
        steering_instruction = await _run_steering_check(session)

        # Build system prompt
        system_prompt = _build_system_prompt(session, steering_instruction)

        # Build messages list for LLM (system + full history)
        messages: list[dict[str, str]] = [{"role": "system", "content": system_prompt}]
        messages.extend(session.history)

        # Stream AI response
        full_ai_reply = ""
        started = perf_counter()
        try:
            async for chunk in self._stream_with_messages(messages):
                full_ai_reply += chunk
                yield f"data: {json.dumps({'type': 'delta', 'text': chunk})}\n\n"
        except Exception as exc:
            logger.error("onboard_chat.stream_failed user_id=%s error=%s", user_id, exc)
            yield f"data: {json.dumps({'type': 'error', 'message': 'AI 暂时不可用，请稍后再试'})}\n\n"
            # Don't save broken state
            return

        elapsed = int((perf_counter() - started) * 1000)
        logger.info(
            "onboard_chat.turn_streamed user_id=%s msg=%s latency_ms=%s",
            user_id,
            session.message_count,
            elapsed,
        )

        # Append AI reply to history
        session.history.append({"role": "assistant", "content": full_ai_reply})

<<<<<<< Updated upstream
        # 主链只根据当前快照更新确定性门槛；新 insight/topic 由旁路稍后合并。
=======
        # Detect newly covered topics (post-stream, non-blocking best-effort)
        newly_covered = await _detect_topics(user_message, full_ai_reply, session)
        for topic in newly_covered:
            if topic not in session.covered_topics:
                session.covered_topics.append(topic)

        if session.message_count <= 12 and full_ai_reply.strip():
            insights = await _detect_insights(user_message, full_ai_reply, session)
            for insight in insights:
                if insight not in session.insights:
                    session.insights.append(insight)
            if len(session.insights) > INSIGHTS_MAX:
                session.insights = session.insights[-INSIGHTS_MAX:]

        # Recalculate phase and can_extract
>>>>>>> Stashed changes
        session.phase = _calculate_phase(session.message_count, len(session.covered_topics))
        session.can_extract = _calculate_can_extract(session.message_count, len(session.covered_topics))

        # Persist updated session
        await _save_session(session)

        try:
            await self._mirror_turn_to_conversation(
                db=db,
                session=session,
                user_message=user_message,
                assistant_message=full_ai_reply,
            )
        except Exception as exc:
            logger.warning(
                "onboard_chat.turn_conversation_mirror_failed session_id=%s error=%s",
                session.session_id,
                exc,
            )

        snapshot = OnboardSession.from_dict(session.to_dict())
        asyncio.create_task(
            self._run_turn_analysis_sidecar(
                session_snapshot=snapshot,
                user_message=user_message,
                ai_reply=full_ai_reply,
            )
        )

        # meta 反映当前快照；旁路结果可在下一轮 meta 或会话恢复接口看到。
        meta = {
            "type": "meta",
            "covered_topics": session.covered_topics,
            "insights": session.insights,
            "can_extract": session.can_extract,
            "phase": session.phase,
            "message_count": session.message_count,
        }
        yield f"data: {json.dumps(meta, ensure_ascii=False)}\n\n"
        yield "data: {\"type\": \"done\"}\n\n"

    async def _stream_with_messages(
        self, messages: list[dict[str, str]]
    ) -> AsyncGenerator[str, None]:
        """Stream from LLM using the full messages list (system + history)."""
        try:
            async for chunk in ai_gateway.stream_chat(
                purpose="onboard.chat",
                messages=messages,  # type: ignore[arg-type]
<<<<<<< Updated upstream
            ):
                yield chunk
=======
                max_tokens=220,
                temperature=0.75,
                top_p=0.9,
                stream=True,
            )
            async for chunk in stream_response:
                delta = chunk.choices[0].delta if chunk.choices else None
                if delta and delta.content:
                    yield delta.content
>>>>>>> Stashed changes
        except Exception as exc:
            logger.warning("onboard_chat.stream_chat_failed error=%s — falling back", exc)
            # Fallback: non-streaming via generate
            system_content = next(
                (m["content"] for m in messages if m["role"] == "system"), ""
            )
            history_str = "\n".join(
                f"{'AI' if m['role'] == 'assistant' else '用户'}：{m['content']}"
                for m in messages
                if m["role"] != "system"
            )
            combined_prompt = f"{system_content}\n\n对话历史：\n{history_str}"
<<<<<<< Updated upstream
            text = await llm_service.generate(prompt=combined_prompt, max_tokens=400)
            for chunk in llm_service.chunk_text(text, size=8):
=======
            text = await llm_service.generate(prompt=combined_prompt, max_tokens=220)
            for chunk in llm_service._chunk_text(text, size=8):
>>>>>>> Stashed changes
                yield chunk

    async def generate_reply_from_history(
        self,
        *,
        user_id: int,
        history: list[dict[str, str]],
        covered_topics: list[str] | None = None,
        message_count: int | None = None,
        last_steering_at: int = 0,
        steering_interval: int = VOICE_STEERING_INTERVAL,
    ) -> tuple[str, dict[str, Any]]:
        """Generate one onboarding reply from full history without touching Redis."""
        session = OnboardSession(
            session_id=f"voice-onboarding:{user_id}",
            user_id=user_id,
            covered_topics=list(covered_topics or []),
            history=list(history),
            message_count=message_count if message_count is not None else len([m for m in history if m.get("role") == "user"]),
            last_steering_at=last_steering_at,
        )

        if not session.history or session.history[-1].get("role") != "user":
            raise ValueError("history must end with a user message")

        steering_instruction = await _run_steering_check(session, interval=steering_interval)
        system_prompt = _build_system_prompt(session, steering_instruction)

        messages: list[dict[str, str]] = [{"role": "system", "content": system_prompt}]
        messages.extend(session.history)

        chunks: list[str] = []
        async for chunk in self._stream_with_messages(messages):
            chunks.append(chunk)
        assistant_message = "".join(chunks).strip()
        if not assistant_message:
            assistant_message = "我在，我们继续慢慢聊。"

        user_message = str(session.history[-1].get("content") or "")
        session.history.append({"role": "assistant", "content": assistant_message})

        newly_covered, insights = await _analyze_turn(
            user_message,
            assistant_message,
            session,
        )
        for topic in newly_covered:
            if topic not in session.covered_topics:
                session.covered_topics.append(topic)
        session.insights = _merge_insights(session.insights, insights)

        if session.message_count <= 12 and assistant_message.strip():
            insights = await _detect_insights(user_message, assistant_message, session)
            for insight in insights:
                if insight not in session.insights:
                    session.insights.append(insight)
            if len(session.insights) > INSIGHTS_MAX:
                session.insights = session.insights[-INSIGHTS_MAX:]

        session.phase = _calculate_phase(session.message_count, len(session.covered_topics))
        session.can_extract = _calculate_can_extract(session.message_count, len(session.covered_topics))

        meta = {
            "covered_topics": session.covered_topics,
            "insights": session.insights,
            "can_extract": session.can_extract,
            "phase": session.phase,
            "message_count": session.message_count,
            "last_steering_at": session.last_steering_at,
        }
        return assistant_message, meta

    def get_session_history_for_extraction(self, session: OnboardSession) -> str:
        """Format session history as plain text for the existing trait extraction endpoint."""
        return session.format_history_for_extraction()

    async def load_session(self, user_id: int) -> OnboardSession | None:
        """Public accessor for loading a session (used by the onboard endpoint)."""
        return await _load_session(user_id)

    async def load_history_for_extraction(self, *, user_id: int, db: AsyncSession) -> str | None:
        """Load onboarding history text for extraction, preferring canonical turns."""
        sessions = await conversation_service.list_sessions(
            db=db,
            user_id=user_id,
            mode="onboarding",
            limit=1,
        )
        if sessions:
            turns = await conversation_service.list_turns(db=db, session_id=sessions[0].session_id, limit=200)
            if turns:
                lines = []
                for turn in turns:
                    role = "AI" if turn.role == "assistant" else "用户"
                    lines.append(f"{role}: {turn.content}")
                history_text = "\n\n".join(lines).strip()
                if history_text:
                    return history_text

        session = await _load_session(user_id)
        if session is not None and session.history:
            text = session.format_history_for_extraction().strip()
            if text:
                return text
        return None

    async def delete_session(self, user_id: int) -> None:
        """Clean up session after successful trait extraction."""
        from app.db.redis import cache_delete
        await cache_delete(_session_key(user_id))
        try:
            from app.db.database import SessionLocal

            async with SessionLocal() as db:
                await self._finalize_canonical_session(db=db, user_id=user_id)
        except Exception as exc:
            logger.warning("onboard_chat.canonical_finalize_failed user_id=%s error=%s", user_id, exc)
        logger.info("onboard_chat.session_deleted user_id=%s", user_id)


onboard_chat_service = OnboardChatService()
