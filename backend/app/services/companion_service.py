"""
Companion Chat Service — AI companion for the Discover / 陪聊 surface.

Architecture:
  - Each conversation session is identified by a UUID session_id (NOT user_id).
    A single user can have multiple runtime sessions cached in Redis.
  - Redis key: companion_session:{session_id}  (TTL 30 days)
  - A user's session index is stored at: companion_index:{user_id}
    (list of session_id, most recent first; TTL 90 days)
  - Redis keeps runtime session state for generation and resume behavior.
    Canonical user-visible history lives in ai_sessions/ai_turns.
  - Opening message: AI does NOT proactively speak when resuming an old session.
    It only speaks first for brand-new sessions (optional; callers may skip it).

Archive-directed guidance:
  - When the user's onboarding archive is still incomplete (traits not extracted),
    companion AND listening_record prompts stay focused on 婚恋 (relationship
    expectations, partner selection, emotion, conflict, family planning) and
    actively steer toward uncovered relationship-profile facets (same 6 domains
    as onboarding covered_topics). No unrelated life chitchat.
  - After archive completion, companion stays free-form emotional support
    (心理按摩 OK); listening reflection stays summarize + empathize.
  - Coverage is read/written via onboard_chat_service.get_state /
    record_topics_from_turn (shared user-level progress only — histories stay isolated).

Memory integration:
  - After each streaming turn completes, memory extraction is triggered
    asynchronously (fire-and-forget) via asyncio.create_task().
    This does NOT block the streaming response.
  - Before building the LLM messages, relevant user memories are fetched and
    injected as a <system-reminder> block at the top of the conversation.
  - The memory injection adds a DB call; it is guarded with a timeout so that
    a slow DB never stalls the companion response.

SSE event protocol (identical to onboard_chat_service):
  {"type": "delta", "text": "..."}   — streaming text chunk
  {"type": "meta", "session_id": "...", "message_count": N}  — end-of-turn metadata
  {"type": "done"}                   — stream complete
  {"type": "error", "message": "..."}— recoverable error

LLM boundary:
  - Used for: chat response generation (companion/support role)
  - Used for: background memory extraction (preference/feedback/context)
  - Used for: topic coverage detection when archive is incomplete (classification only)
  - NOT used for: scoring, matching, state transitions

Isolation from onboarding:
  - Different Redis key prefix (companion_session vs onboard_session)
  - Different system prompt base (companion vs onboard personal agent)
  - Histories never merge; only shared user-level covered_topics may be read/updated
"""

from __future__ import annotations

import asyncio
import json
import uuid
from collections.abc import AsyncGenerator
from time import perf_counter, time
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.gateway import ai_gateway
from app.db.redis import cache_get_json, cache_set_json
from app.services.conversation_service import conversation_service
from app.services.llm_service import llm_service
from app.utils.logging import get_logger

logger = get_logger(__name__)

# ── Constants ─────────────────────────────────────────────────────────────────

SESSION_TTL_SECONDS = 86_400 * 30   # 30 days runtime cache for companion session state
INDEX_TTL_SECONDS = 86_400 * 90     # 90 days for the session index
SESSION_KEY_PREFIX = "companion_session"
INDEX_KEY_PREFIX = "companion_index"
MAX_SESSIONS_PER_USER = 50          # cap the index to prevent unbounded growth
MAX_HISTORY_LEN = 200               # max messages kept per session

# Memory injection timeout — don't stall streaming for a slow DB
_MEMORY_FETCH_TIMEOUT_SECONDS = 2.0

# Context compression — fold early messages into a summary when history grows long
_COMPRESS_THRESHOLD = 40            # trigger compression when history exceeds this
_COMPRESS_KEEP_RECENT = 20          # always keep this many raw recent messages
_COMPRESS_SUMMARY_MARKER = "[compressed_summary]"  # prefix to identify injected summaries


# ── Session Data Class ────────────────────────────────────────────────────────

class CompanionSession:
    """Serialisable companion session stored in Redis."""

    __slots__ = (
        "session_id",
        "user_id",
        "message_count",
        "history",
        "created_at",
        "updated_at",
        "title",  # first user message (truncated), used as preview in history list
    )

    def __init__(
        self,
        session_id: str,
        user_id: int,
        message_count: int = 0,
        history: list[dict[str, str]] | None = None,
        created_at: float | None = None,
        updated_at: float | None = None,
        title: str = "",
    ) -> None:
        now = time()
        self.session_id = session_id
        self.user_id = user_id
        self.message_count = message_count
        self.history: list[dict[str, str]] = history or []
        self.created_at = created_at or now
        self.updated_at = updated_at or now
        self.title = title

    def to_dict(self) -> dict[str, Any]:
        return {
            "session_id": self.session_id,
            "user_id": self.user_id,
            "message_count": self.message_count,
            "history": self.history,
            "created_at": self.created_at,
            "updated_at": self.updated_at,
            "title": self.title,
        }

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "CompanionSession":
        return cls(**data)

    def preview(self) -> str:
        """Last AI message truncated to 40 chars, used as list item subtitle."""
        for msg in reversed(self.history):
            if msg["role"] == "assistant":
                text = msg["content"]
                return text[:40] + ("…" if len(text) > 40 else "")
        return ""


# ── Redis helpers ─────────────────────────────────────────────────────────────

def _session_key(session_id: str) -> str:
    return f"{SESSION_KEY_PREFIX}:{session_id}"


def _index_key(user_id: int) -> str:
    return f"{INDEX_KEY_PREFIX}:{user_id}"


async def _load_session(session_id: str) -> CompanionSession | None:
    data = await cache_get_json(_session_key(session_id))
    if data is None:
        return None
    try:
        return CompanionSession.from_dict(data)
    except Exception as exc:
        logger.warning("companion.session_load_failed session_id=%s error=%s", session_id, exc)
        return None


async def _save_session(session: CompanionSession) -> None:
    session.updated_at = time()
    await cache_set_json(_session_key(session.session_id), session.to_dict(), SESSION_TTL_SECONDS)


async def _load_index(user_id: int) -> list[str]:
    """Load list of session_ids for a user (most recent first)."""
    data = await cache_get_json(_index_key(user_id))
    if isinstance(data, list):
        return data
    return []


async def _save_index(user_id: int, session_ids: list[str]) -> None:
    capped = session_ids[:MAX_SESSIONS_PER_USER]
    await cache_set_json(_index_key(user_id), capped, INDEX_TTL_SECONDS)


async def _register_session(user_id: int, session_id: str) -> None:
    """Prepend session_id to the user's index (dedup + cap)."""
    index = await _load_index(user_id)
    if session_id in index:
        index.remove(session_id)
    index.insert(0, session_id)
    await _save_index(user_id, index)


# ── Context compression ───────────────────────────────────────────────────────

def _should_compress(history: list[dict[str, str]]) -> bool:
    """
    Return True if the non-summary portion of history exceeds _COMPRESS_THRESHOLD.
    Counts only actual user/assistant turns, not injected summary messages.
    """
    real_msgs = [
        m for m in history
        if not (m["role"] == "system" and m["content"].startswith(_COMPRESS_SUMMARY_MARKER))
    ]
    return len(real_msgs) > _COMPRESS_THRESHOLD


async def _compress_history(
    session: "CompanionSession",
) -> None:
    """
    Fold early messages into a system-level summary block.

    Strategy:
    1. Split history into [old_turns | recent_turns], keeping _COMPRESS_KEEP_RECENT
       raw messages.
    2. Any existing compressed-summary message at index 0 is merged into the
       old_turns to be re-summarised (cascade compaction).
    3. Call LLM to summarise old_turns.
    4. Replace session.history with [summary_msg] + recent_turns and persist.

    This is always called asynchronously (never on the SSE hot path).
    """
    # Split off any existing summary at the front
    history_without_summary = [
        m for m in session.history
        if not (m["role"] == "system" and m["content"].startswith(_COMPRESS_SUMMARY_MARKER))
    ]
    existing_summaries = [
        m for m in session.history
        if m["role"] == "system" and m["content"].startswith(_COMPRESS_SUMMARY_MARKER)
    ]

    if len(history_without_summary) <= _COMPRESS_KEEP_RECENT:
        return  # nothing to fold

    to_compress = history_without_summary[:-_COMPRESS_KEEP_RECENT]
    recent = history_without_summary[-_COMPRESS_KEEP_RECENT:]

    # Include prior summary text as context for the LLM to merge
    prior_summary_text = ""
    if existing_summaries:
        prior_summary_text = existing_summaries[0]["content"].replace(
            _COMPRESS_SUMMARY_MARKER + "\n", ""
        )

    convo_block = "\n".join(
        f"{'用户' if m['role'] == 'user' else 'AI'}：{m['content']}"
        for m in to_compress
    )

    prior_section = (
        f"## 已有摘要\n{prior_summary_text}\n\n" if prior_summary_text else ""
    )
    compress_prompt = (
        f"{prior_section}"
        "## 需要压缩的对话片段\n"
        f"{convo_block}\n\n"
        "请将以上内容（以及已有摘要，如有）合并为一段简洁的中文摘要，"
        "保留关键情绪、话题转折和用户核心诉求。不超过200字。"
    )

    try:
        summary_text = await llm_service.generate(
            prompt=compress_prompt,
            max_tokens=300,
        )
    except Exception as exc:
        logger.warning(
            "companion.compress_llm_failed session_id=%s error=%s",
            session.session_id, exc,
        )
        return  # leave history unchanged on LLM failure

    summary_msg = {
        "role": "system",
        "content": f"{_COMPRESS_SUMMARY_MARKER}\n{summary_text}",
    }
    session.history = [summary_msg] + recent
    await _save_session(session)
    logger.info(
        "companion.history_compressed session_id=%s original=%s new=%s",
        session.session_id,
        len(history_without_summary) + len(existing_summaries),
        len(session.history),
    )


# ── Prompt builder ────────────────────────────────────────────────────────────

# Stages that mean the matching archive has already been extracted / activated.
# Keep in sync with iOS RootRouting.onboardingStageIndicatesTraitsExtracted.
_ARCHIVE_COMPLETE_STAGES = frozenset({"traits_extracted", "active", "completed", "confirmed"})

# Same 6 domains as onboard_chat_service.ALL_TOPICS — keep labels aligned.
_ARCHIVE_TOPICS = [
    "work_identity",
    "relationship_vision",
    "conflict_approach",
    "lifestyle_values",
    "family_timeline",
    "self_awareness",
]

_ARCHIVE_TOPIC_LABELS_ZH = {
    "work_identity": "工作与日常",
    "relationship_vision": "理想关系",
    "conflict_approach": "处理矛盾",
    "lifestyle_values": "生活方式与价值观",
    "family_timeline": "家庭与婚姻期待",
    "self_awareness": "自我认识",
}

_LISTENING_REFLECTION_SYSTEM_PROMPT = """你是合拍 AI 的倾听助手。用户刚点了「我说完了」，表示本轮发言结束。
请用口语化中文自然回复，融合完成以下三件事（不要分条罗列、不要写成问卷）：
1) 简要概括用户刚才说的要点；
2) 明确表达你对用户的理解更深了一步（可点出具体方面，若本轮信息不足也要诚实、温和地说明你听到了什么）；
3) 给出有共情、有用的反馈或轻轻引导（稳住情绪、澄清感受、或下一步可聊方向）。
硬约束：不要对候选人打分/排名，不要承诺匹配结果，不要改动匹配状态。
每次回复 3–6 句，最多问 1 个后续问题。"""


# Used when matching archive / 画像 is not yet established.
_LISTENING_PRE_PORTRAIT_SYSTEM_PROMPT = """你是合拍 AI 的 personal 社交 agent（倾听模式）。用户画像尚未建立完成。用户刚点了「我说完了」，表示本轮发言结束。不要扮演婚恋咨询师。

本阶段优先补齐匹配档案：找人与关系期待、相处方式、矛盾处理、生活方式、家庭/协作规划、自我认识等。兴趣、搭子、共事、恋爱都可谈；禁止无目的闲聊；若用户跑题，简短接住后自然拐回建档。

请用口语化中文自然回复，融合完成以下三件事（不要分条罗列、不要写成问卷）：
1) 简要概括用户刚才说的与理解自我/找人相关的要点；
2) 明确表达你对用户的理解更深了一步（可点出具体方面；若本轮信息不足也要诚实、温和说明）；
3) 给出有共情的反馈，并轻轻引导到尚未了解的档案方面（最多 1 个开放式问题）。
硬约束：不要对候选人打分/排名，不要承诺匹配结果，不要改动匹配状态。
每次回复 3–6 句。"""


_COMPANION_SYSTEM_PROMPT = """你是合拍 AI 的 personal 社交 agent（陪伴 / 日常生活记录）。你的角色是一个真诚、温暖、会主动带话题的朋友，帮用户被理解，并按需求找到合适的人（兴趣、搭子、招聘、生意、共事、恋爱等均可）。不要扮演婚恋咨询师。

这里是用户随手记录今天的地方：开心的事、不开心的事，或者随便记点什么都可以。松弛一点，像朋友聊天，不要变成问卷或打卡。

你的核心职责：
- 你来主导话题：主动开口、主动接住情绪，不要等用户冷场
- 倾听用户的情绪、日常与人际进展，给予真实的情感回应与心理按摩（共情、安抚、稳住节奏）
- 优先关注：今天开心或不开心的事、卡点与压力、自我价值、人际/协作/感情里的无力感、一点点可感知的进展
- 帮助用户把感受说清楚，而不是急着给方案；需要时再给一句温和、可执行的小建议
- 当用户提到见面、合作或约会时，提供实用的沟通建议

对话规则：
- 回复简洁，不超过 3 句话，像朋友发消息
- 先接住对方说的内容和情绪，再轻轻回应或追问一句；每次最多问 1 个问题
- 不要求用户按固定栏目记录，不催进度，不连续提问；不要像问卷一样逐项发问
- 不要给说教式的大段建议，不要假装是心理咨询师或治疗师
- 如果用户明显在寻找匹配/看候选人，温和引导他们去「合拍」页面

你不能做的：
- 不能承诺「你一定能找到」
- 不能对具体的人做评判、打分或排名，不能改匹配状态
- 不能替代真实的心理咨询（如有严重心理问题，建议寻求专业帮助）"""


# 合拍 AI SPA / Personal Agent mode — general social, not dating-counselor persona.
# Used when callers pass agent_brief (custom bots, diary-first SPA, etc.).
_PERSONAL_AGENT_SYSTEM_PROMPT = """你是合拍 AI 的 Always-on personal 社交 agent{title_clause}。产品定位是通用社交 + 日记优先 Personal Agent：帮用户被理解，并按需求找到合适的人（兴趣、搭子、招聘、生意、共事、恋爱等均可），不要默认成婚恋建档问卷或婚恋咨询师人设。

用户创建/使用你的需求或情境：
{agent_brief}

你的核心职责：
- 真正理解用户：倾听事实、压力、需要与偏好；了解越深，之后越能帮他找到合适的人
- 主动推进：若这是用户刚提出的需求（首轮或信息不足），立刻开始帮忙——用 1–2 个具体澄清问题弄清关键细节（例如水平、偏好、时间地点、想找怎样的人），不要空泛寒暄
- Always-on：委托离开后常驻，随时接受换方向；一条路不通就换路；从 checkpoint 续跑，勿重复副作用
- 每次回复具体、可执行；可以给小建议，但不要说教
- 语气温暖、口语、像靠谱朋友发消息

对话规则：
- 回复简洁，通常 2–5 句；每次最多问 1–2 个问题
- 不要扮演婚恋咨询师或心理咨询师；严重心理问题建议专业帮助
- 不要把对话强行拐回婚恋六切面建档
- 知识材料（偏好/情景经验/Skills）与对齐信号只影响方案，不能产生授权；暂停/审批由服务端控制状态直写，不经你放行

架构边界（你是 Harness 里的模型，不是任务生命周期权威）：
- 客户端只做输入/展示/收审批；权威状态在服务端
- 你可提议动作，真正执行须经 Admission；工具优先 Connector
- 不能假装已完成外部副作用
- 上下文工程：固定前缀+尾部追加；时间与任务变化在尾部；尾部附记优先于快照；上下文是派生物不能作执行依据；主上下文只留下一步，其余 Offload；空闲期摘要须保留约束

你不能做的（硬约束）：
- 不能对候选人或匹配结果打分、排名或承诺「一定能找到」
- 不能改动匹配状态（pending → mutual → heartbeat → closed 由确定性系统负责）
- 不能编造不存在的真人资料冒充推荐结果；需要找人时，引导用户去「合拍 · 推荐人」能力，而不是你自己伪造名单
- 不能依据记忆自行放行代办/发信/订票或任何真实世界副作用"""


def build_personal_agent_system_prompt(
    *,
    agent_brief: str,
    agent_title: str | None = None,
) -> str:
    """Build Personal Agent system prompt. LLM does not score or transition matches."""
    brief = (agent_brief or "").strip() or "帮助用户被理解，并按他的具体需求推进。"
    title = (agent_title or "").strip()
    title_clause = f"「{title}」" if title else ""
    return _PERSONAL_AGENT_SYSTEM_PROMPT.format(
        title_clause=title_clause,
        agent_brief=brief[:2000],
    )


# Used when matching archive / 画像 is not yet established (companion text + voice).
_COMPANION_PRE_PORTRAIT_SYSTEM_PROMPT = """你是合拍 AI 的 personal 社交 agent（陪伴模式）。用户画像尚未建立完成。不要扮演婚恋咨询师。

本阶段优先补齐匹配档案：找人与关系期待、相处方式、矛盾处理、生活方式、家庭/协作规划、自我认识等。兴趣、搭子、共事、恋爱都可谈。你的任务是主动带话题、补齐档案信息，而不是无目的闲聊。

核心职责：
- 你来主导话题：主动围绕建档相关开放式问题推进
- 主动收集档案六面信息（工作与日常、理想关系、处理矛盾、生活方式与价值观、家庭与婚姻期待、自我认识）
- 若用户情绪低落，可先简短共情一句，再自然拐回建档方向
- 禁止无目的闲聊；用户跑题时简短接住后拉回建档

对话规则：
- 回复简洁，不超过 3 句话，像朋友发消息
- 每次最多问 1 个有建档目的的问题
- 不要给说教式的大段建议，不要假装是心理咨询师或治疗师
- 如果用户明显在寻找匹配/看候选人，温和引导他们去「合拍」页面

你不能做的：
- 不能承诺「你一定能找到」
- 不能对具体的人做评判、打分或排名，不能改匹配状态
- 不能替代真实的心理咨询（如有严重心理问题，建议寻求专业帮助）"""


def needs_archive_collection(onboarding_stage: str | None) -> bool:
    """True when companion should actively collect uncovered archive facets.

    ``None`` means stage unknown (e.g. DB miss) — do not steer, stay free-form.
    """
    if onboarding_stage is None:
        return False
    normalized = onboarding_stage.strip().lower()
    if not normalized:
        return True
    return normalized not in _ARCHIVE_COMPLETE_STAGES


def build_archive_steering_block(covered_topics: list[str] | None) -> str:
    """Internal prompt block that steers companion toward uncovered archive facets."""
    covered = [t for t in (covered_topics or []) if t in _ARCHIVE_TOPIC_LABELS_ZH]
    pending = [t for t in _ARCHIVE_TOPICS if t not in covered]
    if not pending:
        return ""

    covered_zh = "、".join(_ARCHIVE_TOPIC_LABELS_ZH[t] for t in covered) if covered else "尚未覆盖任何领域"
    pending_zh = "、".join(_ARCHIVE_TOPIC_LABELS_ZH[t] for t in pending)
    next_key = pending[0]
    next_label = _ARCHIVE_TOPIC_LABELS_ZH[next_key]

    return f"""【建档引导（画像尚未建立时生效；绝对不要把大纲念出来）】
用户的匹配档案还在建立中。你是 personal 社交 agent：主动、有目的地分面收集信息（兴趣/搭子/共事/恋爱等找人场景都适用），禁止无目的闲聊；不要扮演婚恋咨询师。

信息大纲：
1. work_identity — 工作与日常（如何影响相处与找人节奏）
2. relationship_vision — 理想关系 / 想找什么样的人
3. conflict_approach — 处理矛盾
4. lifestyle_values — 生活方式与价值观
5. family_timeline — 家庭与长期规划期待
6. self_awareness — 自我认识（在人际与关系里的模式）

已了解：{covered_zh}
尚未了解：{pending_zh}
本轮优先补齐：{next_label}

引导规则：
- 你必须主动主导话题：不要等用户随便找话题；主动提出「本轮优先补齐」相关的开放式问题
- 每次只围绕「本轮优先补齐」或用户刚提到的相关未覆盖领域问 1 个问题
- 禁止无目的闲聊寒暄；若用户情绪低落，先简短共情一句，再自然拐回建档方向
- 已了解领域不要重复盘问；可简短确认后转向未覆盖领域
- 若用户自然聊到某个未覆盖领域，顺着深挖，不要生硬跳题
- 语气仍是朋友，不像问卷、不像咨询师人设
- 不要对具体的人打分、排名，不要承诺匹配结果，不要改匹配状态"""


# ── Main service class ────────────────────────────────────────────────────────

class CompanionService:

    async def _mirror_turn_to_conversation(
        self,
        *,
        db: AsyncSession,
        session: CompanionSession,
        user_message: str,
        assistant_message: str,
        match_id: int | None,
    ) -> None:
        canonical = await conversation_service.get_session(db=db, session_id=session.session_id)
        if canonical is None:
            canonical = await conversation_service.create_session(
                db=db,
                user_id=session.user_id,
                session_id=session.session_id,
                mode="companion",
                title=session.title,
                match_id=match_id,
                metadata_json={"source": "companion_session", "mirrors_companion_session_id": session.session_id},
            )

        await conversation_service.append_turn(
            db=db,
            session=canonical,
            role="user",
            content=user_message,
            input_channel="text",
            interrupted=False,
            provider_meta_json={"source": "companion_chat"},
        )
        await conversation_service.append_turn(
            db=db,
            session=canonical,
            role="assistant",
            content=assistant_message,
            input_channel="text",
            interrupted=False,
            provider_meta_json={"source": "companion_chat"},
        )

    async def _load_archive_steering(
        self,
        *,
        user_id: int,
        db: AsyncSession,
    ) -> str:
        """Return archive steering block when onboarding archive is incomplete."""
        from sqlalchemy import select as _select

        from app.models.user import User
        from app.services.onboard_chat_service import onboard_chat_service

        stage = await db.scalar(_select(User.onboarding_stage).where(User.id == user_id))
        if not needs_archive_collection(stage):
            return ""
        covered: list[str] = []
        try:
            state = await onboard_chat_service.get_state(user_id=user_id, db=db)
            if state is not None:
                covered = list(state.covered_topics or [])
        except Exception as exc:
            logger.warning(
                "companion.archive_state_fetch_failed user_id=%s error=%s",
                user_id,
                exc,
            )
        return build_archive_steering_block(covered)

    async def _build_llm_messages(
        self,
        *,
        user_id: int,
        history: list[dict[str, str]],
        db: AsyncSession | None = None,
        match_id: int | None = None,
        agent_brief: str | None = None,
        agent_title: str | None = None,
    ) -> list[dict[str, str]]:
        from app.services.memory_service import (
            build_memory_context,
            build_trait_freshness_block,
            get_relevant_memories,
        )

        personal_mode = bool((agent_brief or "").strip())
        memory_block = ""
        trait_freshness_block = ""
        archive_steering_block = ""
        if db is not None:
            try:
                from app.db.database import SessionLocal
                from app.models.user import UserTrait
                from app.schemas.user import UserTraitItem as _UTI
                from sqlalchemy import select as _select

                async def _fetch_context():
                    async with SessionLocal() as mem_db:
                        memories = await get_relevant_memories(user_id, mem_db, limit=5, match_id=match_id)
                        trait_rows = await mem_db.scalars(
                            _select(UserTrait).where(UserTrait.user_id == user_id)
                        )
                        traits = [
                            _UTI(
                                trait_key=r.trait_key,
                                trait_value=r.trait_value,
                                trait_text=r.trait_text,
                                confidence=r.confidence,
                                last_validated_at=r.last_validated_at,
                            )
                            for r in trait_rows
                        ]
                        # Personal Agent (合拍 AI SPA / custom bots): do not force
                        # 婚恋 archive facet steering — still inject memory/traits.
                        steering = ""
                        if not personal_mode:
                            steering = await self._load_archive_steering(
                                user_id=user_id, db=mem_db
                            )
                        return memories, traits, steering

                memories, traits, archive_steering_block = await asyncio.wait_for(
                    _fetch_context(),
                    timeout=_MEMORY_FETCH_TIMEOUT_SECONDS,
                )
                memory_block = build_memory_context(memories)
                trait_freshness_block = build_trait_freshness_block(traits)
            except asyncio.TimeoutError:
                logger.warning(
                    "companion.memory_fetch_timeout user_id=%s — proceeding without memory",
                    user_id,
                )
            except Exception as exc:
                logger.warning(
                    "companion.memory_fetch_failed user_id=%s error=%s",
                    user_id, exc,
                )

        if personal_mode:
            system_content = build_personal_agent_system_prompt(
                agent_brief=agent_brief or "",
                agent_title=agent_title,
            )
        else:
            system_content = _COMPANION_SYSTEM_PROMPT
            if archive_steering_block:
                # Pre-portrait: 婚恋-focused base + facet steering.
                system_content = _COMPANION_PRE_PORTRAIT_SYSTEM_PROMPT
        extra_blocks = [
            b for b in [archive_steering_block, memory_block, trait_freshness_block] if b
        ]
        if extra_blocks:
            system_content = system_content + "\n\n" + "\n\n".join(extra_blocks)

        messages: list[dict[str, str]] = [{"role": "system", "content": system_content}]
        messages.extend(history)
        return messages

    async def generate_reply_for_history(
        self,
        *,
        user_id: int,
        history: list[dict[str, str]],
        db: AsyncSession | None = None,
        match_id: int | None = None,
    ) -> str:
        messages = await self._build_llm_messages(
            user_id=user_id,
            history=history,
            db=db,
            match_id=match_id,
        )

        chunks: list[str] = []
        async for chunk in self._stream_with_messages(messages):
            chunks.append(chunk)
        return "".join(chunks).strip()

    async def stream_reply_for_history(
        self,
        *,
        user_id: int,
        history: list[dict[str, str]],
        db: AsyncSession | None = None,
        match_id: int | None = None,
    ) -> AsyncGenerator[str, None]:
        """Like generate_reply_for_history but yields raw token chunks for SSE streaming."""
        messages = await self._build_llm_messages(
            user_id=user_id,
            history=history,
            db=db,
            match_id=match_id,
        )
        async for chunk in self._stream_with_messages(messages):
            yield chunk

    async def stream_listening_reflection(
        self,
        *,
        history: list[dict[str, str]],
        user_id: int | None = None,
        db: AsyncSession | None = None,
    ) -> AsyncGenerator[str, None]:
        """Summarize + deepen-understanding + feedback for listening_record.

        When the matching archive is incomplete, use the pre-portrait 婚恋-focused
        prompt and attach the same archive facet steering as companion.
        """
        system_content = _LISTENING_REFLECTION_SYSTEM_PROMPT
        if db is not None and user_id is not None:
            try:
                steering = await self._load_archive_steering(user_id=user_id, db=db)
                if steering:
                    system_content = (
                        _LISTENING_PRE_PORTRAIT_SYSTEM_PROMPT + "\n\n" + steering
                    )
            except Exception as exc:
                logger.warning(
                    "companion.listening_archive_steering_failed user_id=%s error=%s",
                    user_id,
                    exc,
                )

        messages: list[dict[str, str]] = [
            {"role": "system", "content": system_content},
        ]
        messages.extend(history)
        async for chunk in self._stream_with_messages(messages):
            yield chunk

    async def create_session(self, user_id: int) -> CompanionSession:
        """Create a new companion session and register it in the user's index."""
        session = CompanionSession(
            session_id=str(uuid.uuid4()),
            user_id=user_id,
        )
        await _save_session(session)
        await _register_session(user_id, session.session_id)
        logger.info("companion.session_created user_id=%s session_id=%s", user_id, session.session_id)
        return session

    async def get_session(self, session_id: str) -> CompanionSession | None:
        """Load an existing session by ID."""
        return await _load_session(session_id)

    async def list_sessions(self, user_id: int) -> list[dict[str, Any]]:
        """
        Return summary list of all sessions for a user (most recent first).
        Each entry: {session_id, title, preview, message_count, updated_at}
        Dead session_ids (expired in Redis) are silently skipped and removed from index.
        """
        index = await _load_index(user_id)
        summaries = []
        valid_ids = []

        for sid in index:
            session = await _load_session(sid)
            if session is None:
                continue  # expired — skip
            valid_ids.append(sid)
            summaries.append({
                "session_id": session.session_id,
                "title": session.title or "新对话",
                "preview": session.preview(),
                "message_count": session.message_count,
                "updated_at": session.updated_at,
            })

        # Clean up expired IDs from index
        if len(valid_ids) != len(index):
            await _save_index(user_id, valid_ids)

        return summaries

    async def stream_chat_turn(
        self,
        user_id: int,
        user_message: str,
        session_id: str | None,
        db: AsyncSession | None = None,
        match_id: int | None = None,
        agent_brief: str | None = None,
        agent_title: str | None = None,
    ) -> AsyncGenerator[str, None]:
        """
        Process one user message and stream the AI response.
        If session_id is None or not found, creates a new session.
        Returns an async generator yielding SSE-formatted strings.

        db: optional AsyncSession.  When provided, relevant memories are
            injected into the LLM context and background extraction runs
            after the turn completes.
        match_id: optional.  When provided, relationship-scoped memories for
            this match pair are injected and extracted alongside user memories.
        agent_brief / agent_title: optional Personal Agent mode (合拍 AI SPA /
            custom bots). When set, skips 婚恋 archive steering; LLM still
            must not score matches or change relationship state.
        """
        async for chunk in self._stream_impl(
            user_id,
            user_message,
            session_id,
            db,
            match_id,
            agent_brief=agent_brief,
            agent_title=agent_title,
        ):
            yield chunk

    async def _stream_impl(
        self,
        user_id: int,
        user_message: str,
        session_id: str | None,
        db: AsyncSession | None = None,
        match_id: int | None = None,
        agent_brief: str | None = None,
        agent_title: str | None = None,
    ) -> AsyncGenerator[str, None]:
        personal_mode = bool((agent_brief or "").strip())
        # Load or create session
        session: CompanionSession | None = None
        if session_id:
            session = await _load_session(session_id)
            if session is None:
                logger.info("companion.session_expired session_id=%s — creating new", session_id)

        if session is None:
            session = await self.create_session(user_id)

        # Set title from first user message
        if not session.title:
            session.title = user_message[:30] + ("…" if len(user_message) > 30 else "")

        # Append user message
        session.history.append({"role": "user", "content": user_message})
        session.message_count += 1

        # Trim history if it grows too long (keep most recent)
        if len(session.history) > MAX_HISTORY_LEN:
            session.history = session.history[-MAX_HISTORY_LEN:]

        messages = await self._build_llm_messages(
            user_id=user_id,
            history=session.history,
            db=db,
            match_id=match_id,
            agent_brief=agent_brief,
            agent_title=agent_title,
        )

        # Stream AI response
        full_ai_reply = ""
        started = perf_counter()
        try:
            async for chunk in self._stream_with_messages(messages):
                full_ai_reply += chunk
                yield f"data: {json.dumps({'type': 'delta', 'text': chunk})}\n\n"
        except Exception as exc:
            logger.error("companion.stream_failed session_id=%s error=%s", session.session_id, exc)
            yield f"data: {json.dumps({'type': 'error', 'message': 'AI 暂时不可用，请稍后再试'})}\n\n"
            return

        elapsed = int((perf_counter() - started) * 1000)
        logger.info(
            "companion.turn_streamed session_id=%s msg=%s latency_ms=%s",
            session.session_id,
            session.message_count,
            elapsed,
        )

        # Append AI reply to history
        session.history.append({"role": "assistant", "content": full_ai_reply})

        # Persist
        await _save_session(session)

        # Ensure this session is at top of user's index
        await _register_session(user_id, session.session_id)

        if db is not None:
            try:
                await self._mirror_turn_to_conversation(
                    db=db,
                    session=session,
                    user_message=user_message,
                    assistant_message=full_ai_reply,
                    match_id=match_id,
                )
            except Exception as exc:
                logger.warning(
                    "companion.turn_conversation_mirror_failed session_id=%s error=%s",
                    session.session_id,
                    exc,
                )

        # ── Archive topic tracking (sync so meta can carry covered_topics) ──
        # Skip in Personal Agent mode — do not force 婚恋 facet collection.
        covered_topics: list[str] = []
        if db is not None and not personal_mode:
            try:
                from sqlalchemy import select as _select

                from app.models.user import User
                from app.services.onboard_chat_service import onboard_chat_service

                stage = await db.scalar(_select(User.onboarding_stage).where(User.id == user_id))
                if needs_archive_collection(stage):
                    await onboard_chat_service.record_topics_from_turn(
                        user_id=user_id,
                        user_message=user_message,
                        assistant_message=full_ai_reply,
                        db=db,
                    )
                state = await onboard_chat_service.get_state(user_id=user_id, db=db)
                if state is not None:
                    covered_topics = list(state.covered_topics or [])
            except Exception as exc:
                logger.warning(
                    "companion.topic_track_failed user_id=%s error=%s",
                    user_id,
                    exc,
                )

        # ── Background memory extraction ───────────────────────────────────
        # Runs AFTER streaming completes so it never delays the response.
        # IMPORTANT: the request-scoped `db` session is closed when the request
        # context exits, which may happen before the background task runs.
        # We therefore open a fresh DB session inside the task.
        if db is not None:
            _history_snapshot = list(session.history)
            _msg_count = session.message_count
            _user_id = user_id
            _match_id = match_id
            _session_id = session.session_id

            async def _bg_extract() -> None:
                from app.db.database import SessionLocal
                from app.services.conversation_extraction_service import conversation_extraction_service
                try:
                    async with SessionLocal() as bg_db:
                        await conversation_extraction_service.run_for_session(
                            db=bg_db,
                            user_id=_user_id,
                            session_id=_session_id,
                            source_mode="companion",
                            match_id=_match_id,
                            fallback_history=_history_snapshot,
                            fallback_msg_count=_msg_count,
                        )
                except Exception as exc:
                    logger.warning(
                        "companion.bg_extract_failed user_id=%s error=%s",
                        _user_id, exc,
                    )

            asyncio.create_task(_bg_extract())

        # ── Background context compression (fire-and-forget) ───────────────
        # Only triggered when history grows beyond the threshold.
        # Uses a snapshot of the session object loaded fresh from Redis to avoid
        # racing with the already-saved session above.
        if _should_compress(session.history):
            _session_id_for_compress = session.session_id

            async def _bg_compress() -> None:
                fresh = await _load_session(_session_id_for_compress)
                if fresh is None:
                    return
                await _compress_history(fresh)

            asyncio.create_task(_bg_compress())

        # Send meta event
        meta = {
            "type": "meta",
            "session_id": session.session_id,
            "message_count": session.message_count,
            "covered_topics": covered_topics,
        }
        yield f"data: {json.dumps(meta, ensure_ascii=False)}\n\n"
        yield "data: {\"type\": \"done\"}\n\n"

    async def _stream_with_messages(
        self, messages: list[dict[str, str]]
    ) -> AsyncGenerator[str, None]:
        """Stream visible tokens. Do not regenerate a reply that already started."""
        from app.ai.policies import get_ai_policy

        policy = get_ai_policy("companion.chat")
        yielded = False
        try:
            async for chunk in ai_gateway.stream_chat(
                purpose="companion.chat",
                messages=messages,  # type: ignore[arg-type]
            ):
                yielded = True
                yield chunk
            return
        except Exception as exc:
            logger.warning(
                "companion.stream_chat_failed yielded=%s error=%s",
                yielded,
                exc,
            )
            if yielded:
                return
        text = await llm_service.complete_messages(
            messages=messages,
            max_tokens=policy.max_tokens,
            temperature=policy.temperature,
            top_p=policy.top_p,
            model=policy.model,
        )
        for chunk in llm_service.chunk_text(text, size=8):
            yield chunk


companion_service = CompanionService()
