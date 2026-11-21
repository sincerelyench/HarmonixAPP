"""
Attraction & Relationship Improvement Coach.

Isolated from companion Redis namespaces. Phases:
  discover → awaiting_confirm (plan preview) → coaching

Initial goals/tasks lineage (deterministic preferred):
  self_profile weaknesses + ideal_partner_profile attraction traits
  → proposed_focus / tasks; LLM may refine copy only.

Before confirm, draft stores plan_items + rationale + how_to_execute + expected_outcomes
for UI plan intro (why / how / benefits). Clients show this as 计划导读 before tasks.
LLM may draft focus areas and a concrete plan; it must not score/rank matches
or change match state machines.
"""

from __future__ import annotations

import json
import uuid
from collections.abc import AsyncGenerator
from datetime import datetime, timedelta, timezone
from time import perf_counter, time
from typing import Any, Literal

from sqlalchemy.ext.asyncio import AsyncSession

from app.db.redis import cache_get_json, cache_set_json
from app.services.conversation_service import conversation_service
from app.services.llm_service import llm_service
from app.services.relationship_profile_service import relationship_profile_service
from app.utils.logging import get_logger

logger = get_logger(__name__)

SESSION_TTL_SECONDS = 86_400 * 30
INDEX_TTL_SECONDS = 86_400 * 90
SESSION_KEY_PREFIX = "improvement_session"
INDEX_KEY_PREFIX = "improvement_index"
MAX_HISTORY_LEN = 200
TODAY_TASK_MAX = 2
_CN_TZ = timezone(timedelta(hours=8))

CoachPhase = Literal["discover", "awaiting_confirm", "coaching"]

_FOCUS_SCHEMA = {
    "type": "object",
    "properties": {
        "ready": {"type": "boolean"},
        "focus_areas": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "key": {"type": "string"},
                    "title": {"type": "string"},
                    "reason": {"type": "string"},
                },
                "required": ["key", "title", "reason"],
            },
        },
    },
    "required": ["ready", "focus_areas"],
}

_PLAN_SCHEMA = {
    "type": "object",
    "properties": {
        "growth_plan": {
            "type": "array",
            "items": {"type": "string"},
            "minItems": 3,
            "maxItems": 8,
        },
        "modules": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "key": {"type": "string"},
                    "title": {"type": "string"},
                    "steps": {"type": "array", "items": {"type": "string"}},
                    "practice": {"type": "string"},
                },
                "required": ["key", "title", "steps"],
            },
        },
        "tasks": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "title": {"type": "string"},
                    "detail": {"type": "string"},
                },
                "required": ["title"],
            },
            "minItems": 3,
            "maxItems": 8,
        },
        "rationale": {"type": "string"},
        "how_to_execute": {"type": "string"},
        "expected_outcomes": {
            "type": "array",
            "items": {"type": "string"},
            "minItems": 2,
            "maxItems": 5,
        },
        "opening_coach_message": {"type": "string"},
    },
    "required": [
        "growth_plan",
        "modules",
        "tasks",
        "rationale",
        "how_to_execute",
        "expected_outcomes",
        "opening_coach_message",
    ],
}


TaskStatus = Literal["pending", "partial", "blocked", "done"]
VALID_TASK_STATUSES = frozenset({"pending", "partial", "blocked", "done"})

# Heuristic markers for self-profile weakness / growth signals (deterministic).
_WEAKNESS_HINTS = (
    "弱",
    "不足",
    "困扰",
    "焦虑",
    "敏感",
    "缺点",
    "需要",
    "提升",
    "不敢",
    "害怕",
    "拖延",
    "内向",
    "冲突",
    "表达",
    "边界",
    "情绪",
    "沟通",
    "回避",
    "急躁",
    "依赖",
    "自卑",
    "短板",
    "卡点",
    "议题",
)


def _empty_task(title: str, detail: str = "") -> dict[str, Any]:
    return {
        "id": str(uuid.uuid4()),
        "title": title.strip()[:120],
        "detail": (detail or "").strip()[:400],
        "status": "pending",
        "feedback": "",
        "completed_at": None,
    }


def task_progress(tasks: list[dict[str, Any]]) -> dict[str, int]:
    total = len(tasks)
    done = sum(1 for t in tasks if t.get("status") == "done")
    partial = sum(1 for t in tasks if t.get("status") == "partial")
    blocked = sum(1 for t in tasks if t.get("status") == "blocked")
    pending = max(0, total - done - partial - blocked)
    return {
        "total": total,
        "done": done,
        "pending": pending,
        "partial": partial,
        "blocked": blocked,
    }


def today_key(now: float | None = None) -> str:
    """Calendar day in Asia/Shanghai for daily-brief idempotency."""
    ts = time() if now is None else now
    return datetime.fromtimestamp(ts, tz=_CN_TZ).strftime("%Y-%m-%d")


def coaching_day_index(coaching_started_at: float | None, now: float | None = None) -> int:
    """1-based day since plan confirmed (Asia/Shanghai calendar days)."""
    if not coaching_started_at:
        return 1
    ts = time() if now is None else now
    start_day = datetime.fromtimestamp(coaching_started_at, tz=_CN_TZ).date()
    today = datetime.fromtimestamp(ts, tz=_CN_TZ).date()
    return max(1, (today - start_day).days + 1)


def select_today_tasks(
    tasks: list[dict[str, Any]],
    *,
    max_count: int = TODAY_TASK_MAX,
    day_index: int = 1,
) -> list[dict[str, Any]]:
    """Deterministic today's tasks from stored progress — LLM must not choose.

    Prefer unfinished in plan order: pending → partial → blocked. Soft-rotate
    by day_index so later days surface remaining items without inventing new work.
    """
    if max_count <= 0 or not tasks:
        return []
    buckets: dict[str, list[dict[str, Any]]] = {
        "pending": [],
        "partial": [],
        "blocked": [],
    }
    for task in tasks:
        status = str(task.get("status") or "pending")
        if status == "done":
            continue
        if status not in buckets:
            status = "pending"
        buckets[status].append(task)
    actionable = buckets["pending"] + buckets["partial"] + buckets["blocked"]
    if not actionable:
        return []
    start = (max(1, day_index) - 1) % len(actionable)
    rotated = actionable[start:] + actionable[:start]
    return rotated[:max_count]


def build_daily_brief_message(
    *,
    day_index: int,
    today_tasks: list[dict[str, Any]],
    progress: dict[str, int],
) -> str:
    """Chinese proactive coach brief grounded in selected today's tasks."""
    done = int(progress.get("done") or 0)
    total = int(progress.get("total") or 0)
    if not today_tasks:
        if total > 0 and done >= total:
            return (
                f"今天是提升计划第 {day_index} 天。目前练习任务都已完成，太棒了！"
                "你可以反馈最近的感受，或让我帮你安排下一轮练习。"
            )
        return (
            f"今天是提升计划第 {day_index} 天。暂时没有待办任务，"
            "有进展随时跟我说，也可以回顾已完成项。"
        )
    lines = [
        f"今天是提升计划第 {day_index} 天（进度 {done}/{total}）。根据你的进展，今日任务：",
    ]
    for i, task in enumerate(today_tasks, 1):
        title = str(task.get("title") or "").strip() or "练习"
        detail = str(task.get("detail") or "").strip()
        status = str(task.get("status") or "pending")
        status_hint = {
            "partial": "（上次部分完成，继续推进）",
            "blocked": "（上次卡住了，今天一起拆解）",
        }.get(status, "")
        if detail:
            lines.append(f"{i}. {title}{status_hint} — {detail}")
        else:
            lines.append(f"{i}. {title}{status_hint}")
    lines.append(
        "完成后请反馈进展：已完成 / 部分完成 / 卡住了，也可以写几句笔记。"
    )
    return "\n".join(lines)


def resolve_today_tasks(session: "ImprovementSession") -> list[dict[str, Any]]:
    if session.phase != "coaching" or not session.tasks:
        return []
    day_index = coaching_day_index(session.coaching_started_at)
    if session.today_task_ids:
        by_id = {str(t.get("id")): t for t in session.tasks}
        found = [by_id[tid] for tid in session.today_task_ids if tid in by_id]
        # Drop completed from today's list while keeping selection stable for unfinished.
        unfinished = [t for t in found if str(t.get("status") or "pending") != "done"]
        if unfinished:
            return unfinished
    return select_today_tasks(session.tasks, max_count=TODAY_TASK_MAX, day_index=day_index)


def _looks_like_weakness(text: str) -> bool:
    t = text.strip()
    if not t:
        return False
    return any(h in t for h in _WEAKNESS_HINTS)


def derive_seed_focus_from_archive(
    self_profile: list[str] | None,
    ideal_partner_profile: list[str] | None,
    relationship_priorities: list[str] | None = None,
) -> list[dict[str, str]]:
    """Deterministic initial focus from archive pillars (not LLM ranking).

    Lineage contract:
    - weaknesses / growth signals in 自我画像
    - traits needed to attract 理想对象画像
    Priorities may annotate reason text only; they do not score matches.
    """
    self_bits = [str(x).strip() for x in (self_profile or []) if str(x).strip()]
    ideal_bits = [str(x).strip() for x in (ideal_partner_profile or []) if str(x).strip()]
    priorities = [str(x).strip() for x in (relationship_priorities or []) if str(x).strip()]
    priority_note = f"；对齐优先级：{'、'.join(priorities[:3])}" if priorities else ""

    focus: list[dict[str, str]] = []
    seen_titles: set[str] = set()

    weaknesses = [b for b in self_bits if _looks_like_weakness(b)]
    if not weaknesses and self_bits:
        # Fall back to later self-profile lines (often growth / issue phrasing).
        weaknesses = self_bits[-min(3, len(self_bits)) :]

    for bit in weaknesses[:3]:
        title = f"提升：{bit[:28]}"
        if title in seen_titles:
            continue
        seen_titles.add(title)
        focus.append(
            {
                "key": f"self_{len(focus) + 1}",
                "title": title,
                "reason": f"来自自我画像短板/成长点：{bit}{priority_note}",
            }
        )

    for bit in ideal_bits[:3]:
        title = f"靠近理想对象：{bit[:24]}"
        if title in seen_titles:
            continue
        seen_titles.add(title)
        focus.append(
            {
                "key": f"ideal_{len(focus) + 1}",
                "title": title,
                "reason": f"吸引理想对象所需特质：{bit}{priority_note}",
            }
        )

    return focus[:4]


def derive_seed_tasks_from_archive(
    self_profile: list[str] | None,
    ideal_partner_profile: list[str] | None,
) -> list[dict[str, Any]]:
    """Deterministic checklist seeds from self weaknesses + ideal attraction traits."""
    focus = derive_seed_focus_from_archive(self_profile, ideal_partner_profile)
    tasks: list[dict[str, Any]] = []
    for item in focus:
        reason = str(item.get("reason") or "").strip()
        title = str(item.get("title") or "").strip()
        if not title:
            continue
        detail = (
            f"针对「{reason}」做一次 15 分钟可复盘练习，并记下感受。"
            if reason
            else "按档案短板与理想对象吸引力目标做一次可复盘练习。"
        )
        tasks.append(_empty_task(title, detail))
    return tasks[:6]


_DISCOVER_SYSTEM = """你是合拍实验室的「吸引力与关系提升」教练小合。

当前阶段：发现用户需要提升的点。
初始提升方向必须优先来自档案三支柱的数据血缘：
1) 自我画像中的短板/弱点/成长点
2) 为吸引「理想对象画像」所需补齐的特质
婚恋优先级仅作排序参考，不要凭空另起一套与档案无关的模板目标。

你的目标：结合用户表达与档案种子方向，找出 2–4 个可执行的提升方向（如外表形象、情商沟通、稳定约会节奏、自我边界、虚拟恋爱实战练习等）。

规则：
- 每次只问 1 个问题，先听用户真实困扰
- 不要无目的闲聊；情绪低落时先共情一句再回到提升方向
- 不要对具体候选人打分、排名或承诺匹配结果
- 当你已经足够了解时，用自然语言列出建议提升方向，并说明系统会先展示计划预览（内容/选择理由/预期效果），再请用户点确认
- 回复简洁，不超过 4 句"""

_COACH_SYSTEM = """你是合拍实验室的「吸引力与关系提升」教练小合。

当前阶段：用户已确认提升计划，并有可打卡的任务列表。你按计划与任务进展以教练身份陪伴执行。

规则：
- 开场或每日跟进时，主动点明「今日任务」（系统已按进度选出，不要另编一套无关任务）
- 结合任务完成进度跟进：先肯定已完成项，再推进今日 pending / partial / blocked 任务
- 鼓励用户反馈进展：已完成、部分完成、卡住了，并可写笔记；不要伪造任务完成状态
- 每次只推进一个小步骤或一次练习；给出可执行安排（今天做什么、怎么练、如何自测）
- 需要时发起简短测验或虚拟恋爱情境演练（你扮演对方，给反馈）
- 不要说教大段；不要打匹配分；不要替代专业心理咨询
- 回复简洁，像教练发消息"""


class ImprovementSession:
    __slots__ = (
        "session_id",
        "user_id",
        "message_count",
        "history",
        "created_at",
        "updated_at",
        "title",
        "phase",
        "proposed_focus",
        "plan_items",
        "modules",
        "tasks",
        "rationale",
        "how_to_execute",
        "expected_outcomes",
        "draft_opening",
        "coaching_started_at",
        "last_daily_brief_date",
        "today_task_ids",
        "stated_need",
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
        phase: str = "discover",
        proposed_focus: list[dict[str, str]] | None = None,
        plan_items: list[str] | None = None,
        modules: list[dict[str, Any]] | None = None,
        tasks: list[dict[str, Any]] | None = None,
        rationale: str = "",
        how_to_execute: str = "",
        expected_outcomes: list[str] | None = None,
        draft_opening: str = "",
        coaching_started_at: float | None = None,
        last_daily_brief_date: str | None = None,
        today_task_ids: list[str] | None = None,
        stated_need: str = "",
    ) -> None:
        now = time()
        self.session_id = session_id
        self.user_id = user_id
        self.message_count = message_count
        self.history = history or []
        self.created_at = created_at or now
        self.updated_at = updated_at or now
        self.title = title
        self.phase = phase if phase in ("discover", "awaiting_confirm", "coaching") else "discover"
        self.proposed_focus = proposed_focus or []
        self.plan_items = plan_items or []
        self.modules = modules or []
        self.tasks = tasks or []
        self.rationale = rationale or ""
        self.how_to_execute = how_to_execute or ""
        self.expected_outcomes = list(expected_outcomes or [])
        self.draft_opening = draft_opening or ""
        self.coaching_started_at = coaching_started_at
        self.last_daily_brief_date = last_daily_brief_date
        self.today_task_ids = list(today_task_ids or [])
        self.stated_need = (stated_need or "").strip()[:200]

    def to_dict(self) -> dict[str, Any]:
        return {
            "session_id": self.session_id,
            "user_id": self.user_id,
            "message_count": self.message_count,
            "history": self.history,
            "created_at": self.created_at,
            "updated_at": self.updated_at,
            "title": self.title,
            "phase": self.phase,
            "proposed_focus": self.proposed_focus,
            "plan_items": self.plan_items,
            "modules": self.modules,
            "tasks": self.tasks,
            "rationale": self.rationale,
            "how_to_execute": self.how_to_execute,
            "expected_outcomes": self.expected_outcomes,
            "draft_opening": self.draft_opening,
            "coaching_started_at": self.coaching_started_at,
            "last_daily_brief_date": self.last_daily_brief_date,
            "today_task_ids": self.today_task_ids,
            "stated_need": self.stated_need,
        }

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "ImprovementSession":
        return cls(**{k: data[k] for k in cls.__slots__ if k in data})


def _session_key(session_id: str) -> str:
    return f"{SESSION_KEY_PREFIX}:{session_id}"


def _index_key(user_id: int) -> str:
    return f"{INDEX_KEY_PREFIX}:{user_id}"


async def _load_session(session_id: str) -> ImprovementSession | None:
    data = await cache_get_json(_session_key(session_id))
    if data is None:
        return None
    try:
        return ImprovementSession.from_dict(data)
    except Exception as exc:
        logger.warning("improvement.session_load_failed session_id=%s error=%s", session_id, exc)
        return None


async def _save_session(session: ImprovementSession) -> None:
    session.updated_at = time()
    await cache_set_json(_session_key(session.session_id), session.to_dict(), SESSION_TTL_SECONDS)


async def _register_session(user_id: int, session_id: str) -> None:
    index = await cache_get_json(_index_key(user_id)) or []
    if not isinstance(index, list):
        index = []
    index = [sid for sid in index if sid != session_id]
    index.insert(0, session_id)
    await cache_set_json(_index_key(user_id), index[:50], INDEX_TTL_SECONDS)


async def _latest_session_id(user_id: int) -> str | None:
    index = await cache_get_json(_index_key(user_id)) or []
    if not isinstance(index, list) or not index:
        return None
    sid = index[0]
    return str(sid) if sid else None


def opening_message_from_history(history: list[dict[str, str]] | None) -> str | None:
    """First assistant turn only — never treat a user message as the opening."""
    if not history:
        return None
    for msg in history:
        if msg.get("role") != "assistant":
            continue
        content = str(msg.get("content") or "").strip()
        if content:
            return content
    return None


def latest_daily_brief_from_history(history: list[dict[str, str]] | None) -> str | None:
    """Most recent assistant message that looks like a daily brief."""
    if not history:
        return None
    for msg in reversed(history):
        if msg.get("role") != "assistant":
            continue
        content = str(msg.get("content") or "").strip()
        if "今日任务" in content or "提升计划第" in content:
            return content
    return None


class ImprovementCoachService:
    async def create_session(self, user_id: int) -> ImprovementSession:
        session = ImprovementSession(session_id=str(uuid.uuid4()), user_id=user_id, title="吸引力提升")
        await _save_session(session)
        await _register_session(user_id, session.session_id)
        return session

    def _refresh_today_task_ids(self, session: ImprovementSession) -> list[dict[str, Any]]:
        day_index = coaching_day_index(session.coaching_started_at)
        today_tasks = select_today_tasks(
            session.tasks,
            max_count=TODAY_TASK_MAX,
            day_index=day_index,
        )
        session.today_task_ids = [str(t.get("id")) for t in today_tasks if t.get("id")]
        return today_tasks

    async def _maybe_inject_daily_brief(self, session: ImprovementSession) -> str | None:
        """Proactively append today's tasks brief once per calendar day in coaching."""
        if session.phase != "coaching" or not session.tasks:
            session.today_task_ids = []
            return None

        day_index = coaching_day_index(session.coaching_started_at)
        today = today_key()
        if session.last_daily_brief_date == today:
            today_tasks = resolve_today_tasks(session)
            brief = build_daily_brief_message(
                day_index=day_index,
                today_tasks=today_tasks,
                progress=task_progress(session.tasks),
            )
            return latest_daily_brief_from_history(session.history) or brief

        today_tasks = self._refresh_today_task_ids(session)
        brief = build_daily_brief_message(
            day_index=day_index,
            today_tasks=today_tasks,
            progress=task_progress(session.tasks),
        )
        session.history.append({"role": "assistant", "content": brief})
        session.message_count += 1
        session.last_daily_brief_date = today
        if len(session.history) > MAX_HISTORY_LEN:
            session.history = session.history[-MAX_HISTORY_LEN:]
        await _save_session(session)
        return brief

    def session_view(self, session: ImprovementSession) -> dict[str, Any]:
        """API-facing session snapshot including today's tasks."""
        today_tasks = resolve_today_tasks(session)
        day_index = (
            coaching_day_index(session.coaching_started_at)
            if session.phase == "coaching"
            else 0
        )
        daily_brief = None
        if session.phase == "coaching" and session.tasks:
            daily_brief = latest_daily_brief_from_history(session.history)
            if not daily_brief:
                daily_brief = build_daily_brief_message(
                    day_index=max(1, day_index),
                    today_tasks=today_tasks,
                    progress=task_progress(session.tasks),
                )
        return {
            "session_id": session.session_id,
            "phase": session.phase,
            "message_count": session.message_count,
            "proposed_focus": session.proposed_focus,
            "plan_items": session.plan_items,
            "modules": session.modules,
            "tasks": session.tasks or [],
            "rationale": session.rationale or "",
            "how_to_execute": (session.how_to_execute or "").strip()
            or (
                self._fallback_how_to_execute(
                    session.proposed_focus or [],
                    task_count=len(session.tasks or []),
                )
                if (session.rationale or session.expected_outcomes or session.plan_items)
                else ""
            ),
            "expected_outcomes": list(session.expected_outcomes or []),
            "progress": task_progress(session.tasks or []),
            "history": session.history,
            "opening_message": opening_message_from_history(session.history),
            "today_tasks": today_tasks,
            "day_index": day_index,
            "daily_brief": daily_brief,
        }

    async def get_or_create_with_opening(
        self,
        user_id: int,
        session_id: str | None = None,
        db: AsyncSession | None = None,
    ) -> ImprovementSession:
        # Explicit session_id: same ownership as confirm (missing/foreign → not found).
        if session_id:
            session = await _load_session(session_id)
            if session is None or session.user_id != user_id:
                raise ValueError("IMPROVEMENT_SESSION_NOT_FOUND")
            await self._maybe_inject_daily_brief(session)
            if db is not None:
                session = await self._maybe_autodraft(session, user_id=user_id, db=db)
            return session

        # Omit session_id: resume latest indexed session so progress persists across opens.
        latest_id = await _latest_session_id(user_id)
        if latest_id:
            existing = await _load_session(latest_id)
            if existing is not None and existing.user_id == user_id:
                await self._maybe_inject_daily_brief(existing)
                if db is not None:
                    existing = await self._maybe_autodraft(existing, user_id=user_id, db=db)
                return existing

        session = await self.create_session(user_id)
        seed_focus: list[dict[str, str]] = []
        if db is not None:
            seed_focus = await self._seed_focus_from_db(user_id, db)
        if seed_focus:
            session.proposed_focus = seed_focus
            session.phase = "awaiting_confirm"
            titles = "、".join(f.get("title", "") for f in seed_focus[:3] if f.get("title"))
            opening = (
                "根据你档案里的自我画像短板，以及吸引理想对象所需的特质，"
                f"我先拟了这些提升方向：{titles}。"
                "请先看下方计划导读（为何选这份计划、怎么执行、完成后有什么好处），确认后再开始今日任务。"
            )
        else:
            opening = (
                "我们来一起做吸引力和关系提升。初始目标会优先参考你档案里的自我短板"
                "与理想对象画像。你可以先说说：最近最卡住你的是形象表达、"
                "情商沟通、约会节奏，还是别的？"
            )
        session.history = [{"role": "assistant", "content": opening}]
        await _save_session(session)
        if db is not None:
            session = await self._maybe_autodraft(session, user_id=user_id, db=db)
        return session

    def _has_plan_preview(self, session: ImprovementSession) -> bool:
        return bool(session.plan_items) and bool(session.tasks) and bool(
            (session.rationale or "").strip()
            or (session.how_to_execute or "").strip()
            or session.expected_outcomes
        )

    async def _maybe_autodraft(
        self,
        session: ImprovementSession,
        *,
        user_id: int,
        db: AsyncSession,
    ) -> ImprovementSession:
        """When awaiting confirm without a preview, draft once (resume-safe)."""
        if session.phase == "coaching" or self._has_plan_preview(session):
            return session
        if not session.proposed_focus and session.phase != "awaiting_confirm":
            return session
        if not session.proposed_focus:
            return session
        try:
            await self.draft_plan(
                user_id=user_id,
                session_id=session.session_id,
                selected_keys=None,
                db=db,
                force=False,
            )
        except ValueError:
            return session
        refreshed = await _load_session(session.session_id)
        return refreshed if refreshed is not None else session

    async def get_session(self, session_id: str) -> ImprovementSession | None:
        return await _load_session(session_id)

    async def _load_archive_lists(
        self, user_id: int, db: AsyncSession
    ) -> tuple[list[str], list[str], list[str]]:
        try:
            profile = await relationship_profile_service.get_profile(db=db, user_id=user_id)
        except Exception:
            return [], [], []
        if profile is None:
            return [], [], []
        return (
            list(profile.self_profile or []),
            list(profile.ideal_partner_profile or []),
            list(profile.relationship_priorities or []),
        )

    async def _seed_focus_from_db(
        self, user_id: int, db: AsyncSession
    ) -> list[dict[str, str]]:
        self_bits, ideal_bits, priorities = await self._load_archive_lists(user_id, db)
        return derive_seed_focus_from_archive(self_bits, ideal_bits, priorities)

    async def _profile_context(self, user_id: int, db: AsyncSession) -> str:
        try:
            profile = await relationship_profile_service.get_profile(db=db, user_id=user_id)
        except Exception:
            return ""
        if profile is None:
            return ""
        bits: list[str] = []
        if profile.self_profile:
            bits.append("自我画像：" + "、".join(profile.self_profile[:8]))
        if profile.ideal_partner_profile:
            bits.append("理想对象：" + "、".join(profile.ideal_partner_profile[:6]))
        if profile.relationship_priorities:
            bits.append("关系优先级：" + "、".join(profile.relationship_priorities[:6]))
        if profile.growth_plan:
            bits.append("已有提升项：" + "；".join(profile.growth_plan[:5]))
        seed = derive_seed_focus_from_archive(
            list(profile.self_profile or []),
            list(profile.ideal_partner_profile or []),
            list(profile.relationship_priorities or []),
        )
        if seed:
            bits.append(
                "【档案派生初始提升方向（确定性，供确认/细化）】\n"
                + "\n".join(
                    f"- {f.get('title', '')}：{f.get('reason', '')}" for f in seed
                )
            )
        return "\n".join(bits)

    async def _build_messages(
        self,
        *,
        session: ImprovementSession,
        user_id: int,
        db: AsyncSession | None,
    ) -> list[dict[str, str]]:
        base = _COACH_SYSTEM if session.phase == "coaching" else _DISCOVER_SYSTEM
        extras: list[str] = []
        if session.stated_need:
            extras.append(
                "【这次要围绕的原话】\n"
                + session.stated_need
                + "\n按这句提供练习、解释或相近帮助，不要换成无关的固定文案。"
                + "不要对候选人打分或改匹配状态。"
            )
        if db is not None:
            ctx = await self._profile_context(user_id, db)
            if ctx:
                extras.append("【用户档案参考】\n" + ctx)
        if session.phase == "coaching" and session.plan_items:
            extras.append("【已确认提升计划】\n" + "\n".join(f"- {x}" for x in session.plan_items))
        if session.phase == "coaching" and session.modules:
            mod_lines = []
            for m in session.modules:
                title = m.get("title") or m.get("key") or "模块"
                steps = m.get("steps") or []
                mod_lines.append(f"{title}：" + " → ".join(steps[:4]))
            extras.append("【训练模块】\n" + "\n".join(mod_lines))
        if session.phase == "coaching" and session.tasks:
            prog = task_progress(session.tasks)
            lines = []
            for t in session.tasks:
                status = str(t.get("status") or "pending")
                mark = {"done": "✓", "partial": "◐", "blocked": "△"}.get(status, "○")
                fb = f"（反馈：{t.get('feedback')}）" if t.get("feedback") else ""
                lines.append(f"{mark} [{status}] {t.get('title', '')}{fb}")
            extras.append(
                f"【任务进度 {prog['done']}/{prog['total']}】\n" + "\n".join(lines)
            )
            today = resolve_today_tasks(session)
            if today:
                extras.append(
                    "【今日任务（系统按进度选出，请主动跟进）】\n"
                    + "\n".join(f"- {t.get('title', '')}" for t in today)
                )
        if session.proposed_focus and session.phase != "coaching":
            extras.append(
                "【候选提升方向（待用户确认）】\n"
                + "\n".join(
                    f"- {f.get('title', '')}：{f.get('reason', '')}" for f in session.proposed_focus
                )
            )
        system = base if not extras else base + "\n\n" + "\n\n".join(extras)
        return [{"role": "system", "content": system}, *session.history]

    async def _maybe_extract_focus(self, session: ImprovementSession) -> None:
        if session.phase == "coaching":
            return
        if session.message_count < 2:
            return
        transcript = "\n".join(
            f"{m['role']}: {m['content']}" for m in session.history[-12:] if m.get("content")
        )
        prompt = (
            "根据下列教练对话，判断是否已足够提出 2–4 个提升方向供用户确认。"
            "ready=true 仅当信息足够；focus_areas.key 用英文短词"
            "（appearance/eq/dating_rhythm/boundaries/virtual_dating/self_care 等）。\n\n"
            f"{transcript}"
        )
        try:
            data = await llm_service.structured_output(prompt, _FOCUS_SCHEMA, max_tokens=600)
        except Exception as exc:
            logger.warning("improvement.focus_extract_failed session_id=%s error=%s", session.session_id, exc)
            return
        if not isinstance(data, dict):
            return
        areas = data.get("focus_areas") or []
        if not isinstance(areas, list) or not areas:
            return
        cleaned: list[dict[str, str]] = []
        for item in areas[:4]:
            if not isinstance(item, dict):
                continue
            title = str(item.get("title") or "").strip()
            reason = str(item.get("reason") or "").strip()
            key = str(item.get("key") or "growth").strip() or "growth"
            if title:
                cleaned.append({"key": key, "title": title, "reason": reason})
        if not cleaned:
            return
        session.proposed_focus = cleaned
        if data.get("ready") is True or session.message_count >= 4:
            session.phase = "awaiting_confirm"

    async def resolve_session_for_user(
        self,
        *,
        user_id: int,
        session_id: str | None,
    ) -> ImprovementSession:
        """Load session for chat, or create one. Reject cross-user session_id."""
        session = await _load_session(session_id) if session_id else None
        if session is not None and session.user_id != user_id:
            raise ValueError("IMPROVEMENT_SESSION_NOT_FOUND")
        if session is None:
            return await self.create_session(user_id)
        return session

    async def stream_chat_turn(
        self,
        *,
        user_id: int,
        user_message: str,
        session_id: str | None,
        db: AsyncSession | None = None,
    ) -> AsyncGenerator[str, None]:
        session = await self.resolve_session_for_user(user_id=user_id, session_id=session_id)

        if not session.title or session.title == "吸引力提升":
            session.title = user_message[:30] + ("…" if len(user_message) > 30 else "")

        session.history.append({"role": "user", "content": user_message})
        session.message_count += 1
        if len(session.history) > MAX_HISTORY_LEN:
            session.history = session.history[-MAX_HISTORY_LEN:]

        messages = await self._build_messages(session=session, user_id=user_id, db=db)
        full_ai = ""
        started = perf_counter()
        try:
            async for chunk in self._stream_with_messages(messages):
                full_ai += chunk
                yield f"data: {json.dumps({'type': 'delta', 'text': chunk}, ensure_ascii=False)}\n\n"
        except Exception as exc:
            logger.error("improvement.stream_failed session_id=%s error=%s", session.session_id, exc)
            yield f"data: {json.dumps({'type': 'error', 'message': 'AI 暂时不可用，请稍后再试'}, ensure_ascii=False)}\n\n"
            return

        logger.info(
            "improvement.turn_streamed session_id=%s latency_ms=%s phase=%s",
            session.session_id,
            int((perf_counter() - started) * 1000),
            session.phase,
        )
        session.history.append({"role": "assistant", "content": full_ai})
        await self._maybe_extract_focus(session)
        await _save_session(session)
        await _register_session(user_id, session.session_id)

        if db is not None:
            try:
                await self._mirror_turn(db=db, session=session, user_message=user_message, assistant_message=full_ai)
            except Exception as exc:
                logger.warning("improvement.mirror_failed session_id=%s error=%s", session.session_id, exc)

        view = self.session_view(session)
        yield (
            "data: "
            + json.dumps(
                {
                    "type": "meta",
                    "session_id": view["session_id"],
                    "message_count": view["message_count"],
                    "phase": view["phase"],
                    "proposed_focus": view["proposed_focus"],
                    "plan_items": view["plan_items"],
                    "modules": view["modules"],
                    "tasks": view["tasks"],
                    "rationale": view["rationale"],
                    "how_to_execute": view["how_to_execute"],
                    "expected_outcomes": view["expected_outcomes"],
                    "progress": view["progress"],
                    "today_tasks": view["today_tasks"],
                    "day_index": view["day_index"],
                    "daily_brief": view["daily_brief"],
                },
                ensure_ascii=False,
            )
            + "\n\n"
        )
        yield f"data: {json.dumps({'type': 'done'})}\n\n"

    async def _stream_with_messages(self, messages: list[dict[str, str]]) -> AsyncGenerator[str, None]:
        try:
            stream_response = await llm_service._client.chat.completions.create(
                model=llm_service._require_model(),
                messages=messages,  # type: ignore[arg-type]
                max_tokens=500,
                temperature=0.75,
                top_p=0.9,
                stream=True,
            )
            async for chunk in stream_response:  # type: ignore[union-attr]
                delta = chunk.choices[0].delta if chunk.choices else None
                if delta and delta.content:
                    yield delta.content
        except Exception as exc:
            logger.warning("improvement.stream_chat_failed error=%s — falling back", exc)
            system_content = next((m["content"] for m in messages if m["role"] == "system"), "")
            history_str = "\n".join(
                f"{'教练' if m['role'] == 'assistant' else '用户'}：{m['content']}"
                for m in messages
                if m["role"] != "system"
            )
            text = await llm_service.generate(
                prompt=f"{system_content}\n\n对话历史：\n{history_str}\n\n教练：",
                max_tokens=500,
            )
            for piece in llm_service._chunk_text(text, size=8):
                yield piece

    async def _mirror_turn(
        self,
        *,
        db: AsyncSession,
        session: ImprovementSession,
        user_message: str,
        assistant_message: str,
    ) -> None:
        canonical = await conversation_service.get_session(db=db, session_id=session.session_id)
        if canonical is None:
            canonical = await conversation_service.create_session(
                db=db,
                user_id=session.user_id,
                session_id=session.session_id,
                mode="improvement",
                title=session.title or "吸引力提升",
                match_id=None,
                metadata_json={"source": "improvement_coach", "phase": session.phase},
            )
        await conversation_service.append_turn(
            db=db,
            session=canonical,
            role="user",
            content=user_message,
            input_channel="text",
            interrupted=False,
            provider_meta_json={"source": "improvement_chat"},
        )
        await conversation_service.append_turn(
            db=db,
            session=canonical,
            role="assistant",
            content=assistant_message,
            input_channel="text",
            interrupted=False,
            provider_meta_json={"source": "improvement_chat"},
        )

    def _enter_coaching_with_tasks(
        self,
        session: ImprovementSession,
        *,
        growth_plan: list[str],
        modules: list[Any],
        tasks: list[dict[str, Any]],
        opening: str,
        rationale: str = "",
        how_to_execute: str = "",
        expected_outcomes: list[str] | None = None,
    ) -> dict[str, Any]:
        """Persist confirmed plan, seed today's tasks, and proactive coach brief."""
        session.plan_items = growth_plan
        session.modules = modules
        session.tasks = tasks
        if rationale:
            session.rationale = rationale
        if how_to_execute:
            session.how_to_execute = how_to_execute
        if expected_outcomes is not None:
            session.expected_outcomes = expected_outcomes
        session.phase = "coaching"
        if not session.coaching_started_at:
            session.coaching_started_at = time()
        today_tasks = self._refresh_today_task_ids(session)
        brief = build_daily_brief_message(
            day_index=coaching_day_index(session.coaching_started_at),
            today_tasks=today_tasks,
            progress=task_progress(session.tasks),
        )
        merged = opening.strip()
        if "今日任务" not in merged:
            merged = (merged + "\n\n" + brief).strip() if merged else brief
        session.last_daily_brief_date = today_key()
        session.history.append({"role": "assistant", "content": merged})
        session.message_count += 1
        view = self.session_view(session)
        view["opening_message"] = merged
        view["proposed_focus"] = session.proposed_focus
        return view

    @staticmethod
    def _fallback_rationale(focus: list[dict[str, str]]) -> str:
        reasons = [str(f.get("reason") or "").strip() for f in focus if str(f.get("reason") or "").strip()]
        if reasons:
            joined = "；".join(reasons[:3])
            return (
                "这份计划优先对齐你的档案短板与理想对象吸引力目标："
                f"{joined}。我们用可打卡练习把方向落成行动。"
            )
        return (
            "这份计划根据你当前确认的提升方向整理，"
            "优先补齐自我画像短板，并靠近吸引理想对象所需的特质。"
        )

    @staticmethod
    def _fallback_how_to_execute(
        focus: list[dict[str, str]],
        *,
        task_count: int = 0,
    ) -> str:
        titles = [str(f.get("title") or "").strip() for f in focus if str(f.get("title") or "").strip()]
        focus_line = "、".join(titles[:3]) if titles else "你确认的提升方向"
        n = task_count if task_count > 0 else 3
        return (
            f"围绕「{focus_line}」按任务清单推进（约 {n} 项练习）：\n"
            "1. 每天打开提升计划，查看系统按进度选出的「今日任务」；\n"
            "2. 按任务说明完成练习，卡住时可在对话里问教练；\n"
            "3. 完成后点「已完成 / 部分完成 / 卡住了」，可写一句进展笔记；\n"
            "4. 第二天继续未完成项，直到计划任务打卡完成。"
        )

    @staticmethod
    def _fallback_expected_outcomes(focus: list[dict[str, str]]) -> list[str]:
        outcomes: list[str] = []
        for item in focus[:3]:
            title = str(item.get("title") or "").strip()
            if title:
                outcomes.append(f"在「{title}」上更有把握、可复盘")
        if len(outcomes) < 2:
            outcomes.extend(
                [
                    "表达与边界更清晰，沟通卡住时能更快调整",
                    "约会/关系节奏更稳定，靠近理想对象特质更有方法",
                ]
            )
        return outcomes[:5]

    def _apply_focus_filter(
        self,
        session: ImprovementSession,
        selected_keys: list[str] | None,
        *,
        self_bits: list[str],
        ideal_bits: list[str],
        priorities: list[str],
    ) -> list[dict[str, str]]:
        focus = session.proposed_focus
        if selected_keys:
            keyset = {k.strip() for k in selected_keys if k.strip()}
            filtered = [f for f in focus if f.get("key") in keyset]
            if filtered:
                focus = filtered
        if not focus:
            focus = derive_seed_focus_from_archive(self_bits, ideal_bits, priorities)
            if focus:
                session.proposed_focus = focus
        return focus

    @staticmethod
    def _with_stated_need(
        focus: list[dict[str, str]], stated: str
    ) -> list[dict[str, str]]:
        text = (stated or "").strip()
        if not text:
            return focus
        item = {
            "key": "stated_need",
            "title": text[:28],
            "reason": f"用户原话：{text}",
        }
        rest = [row for row in focus if row.get("key") != "stated_need"]
        return [item, *rest]

    async def _compose_plan_draft(
        self,
        *,
        session: ImprovementSession,
        focus: list[dict[str, str]],
        self_bits: list[str],
        ideal_bits: list[str],
        db: AsyncSession,
    ) -> dict[str, Any]:
        """LLM or deterministic plan payload for preview (does not enter coaching)."""
        profile_ctx = await self._profile_context(session.user_id, db)
        focus_text = "\n".join(f"- {f.get('title')}: {f.get('reason')}" for f in focus)
        archive_tasks = derive_seed_tasks_from_archive(self_bits, ideal_bits)
        stated = (session.stated_need or "").strip()
        stated_block = (
            f"用户这次带来的原话：{stated}\n"
            "计划必须围绕这句原话提供练习、解释或相近帮助，不要换成与原话无关的固定清单。"
            "档案短板只作背景。\n\n"
            if stated
            else ""
        )
        prompt = (
            "请根据用户确认前的提升方向，生成可执行的吸引力和关系提升计划预览。"
            "若有「用户这次带来的原话」，以那句为准，按用户需求给练习或相近帮助，不要写死一套文案。"
            "没有原话时，任务与目标延续档案血缘：自我画像短板 + 吸引理想对象所需特质；"
            "不要换成无关的通用模板清单。"
            "growth_plan 为面向用户的优先级条目（中文短句）。"
            "modules 覆盖：外表形象、情商沟通、日程安排、测验复盘、虚拟恋爱练习（按需取舍）。"
            "tasks 为 3–8 条可打卡练习（title 短句 + 可选 detail），要具体可执行，不要空话。"
            "rationale 用 2–4 句中文说明为何选这份计划（紧扣档案短板/理想对象/用户确认方向）。"
            "how_to_execute 用 3–6 句/分步中文说明怎么执行（每日看今日任务、按说明练习、反馈进展、第二天继续；可点名方向，勿编造假进度）。"
            "expected_outcomes 列出 2–5 条达成计划后的预期改变（可感知、可复盘，勿承诺匹配结果）。"
            "opening_coach_message 是用户确认后的第一句教练开场草稿，需点明已安排任务并邀请从第一项开始。"
            "不要对合拍候选人打分或承诺匹配结果。\n\n"
            f"{stated_block}"
            f"确认方向：\n{focus_text}\n\n"
            f"{profile_ctx if profile_ctx else '（暂无档案参考）'}\n"
        )
        try:
            data = await llm_service.structured_output(prompt, _PLAN_SCHEMA, max_tokens=1600)
        except Exception as exc:
            logger.error(
                "improvement.draft_llm_failed session_id=%s error=%s",
                session.session_id,
                exc,
            )
            if stated:
                quote = stated[:24]
                tasks_fallback = [
                    _empty_task(
                        f"写下「{quote}」具体发生的一次",
                        "按这句原话记录经过，不换成别的题目。",
                    ),
                    _empty_task(
                        f"为「{quote}」定一个 10 分钟练习",
                        "也可以换成相近的帮助，例如复盘或演练。",
                    ),
                    _empty_task(
                        f"复盘「{quote}」",
                        "写下哪里顺、哪里卡住、下次改哪一句。",
                    ),
                ]
            elif not archive_tasks:
                raise ValueError("IMPROVEMENT_AI_UNAVAILABLE") from exc
            else:
                tasks_fallback = archive_tasks
            growth_plan = [str(f.get("title") or "持续练习") for f in focus]
            return {
                "growth_plan": growth_plan,
                "modules": [],
                "tasks": tasks_fallback,
                "rationale": self._fallback_rationale(focus),
                "how_to_execute": self._fallback_how_to_execute(
                    focus, task_count=len(tasks_fallback)
                ),
                "expected_outcomes": self._fallback_expected_outcomes(focus),
                "opening": (
                    f"好，我们按「{stated[:40]}」来安排 {len(tasks_fallback)} 项练习。"
                    "你也可以直接说想先练哪一种。"
                    if stated
                    else (
                        f"好，计划已确认。我按你的自我短板与理想对象画像安排了 "
                        f"{len(tasks_fallback)} 项练习任务。先从第一项开始打卡吧。"
                    )
                ),
            }

        if not isinstance(data, dict):
            raise ValueError("IMPROVEMENT_AI_UNAVAILABLE")

        growth_plan = [str(x).strip() for x in (data.get("growth_plan") or []) if str(x).strip()]
        modules_raw = data.get("modules")
        tasks_raw = data.get("tasks")
        modules = modules_raw if isinstance(modules_raw, list) else []
        raw_tasks = tasks_raw if isinstance(tasks_raw, list) else []
        opening = str(data.get("opening_coach_message") or "").strip()
        rationale = str(data.get("rationale") or "").strip()
        how_to_execute = str(data.get("how_to_execute") or "").strip()
        outcomes_raw = data.get("expected_outcomes")
        raw_outcomes = outcomes_raw if isinstance(outcomes_raw, list) else []
        expected_outcomes = [str(x).strip() for x in raw_outcomes if str(x).strip()][:5]

        if not growth_plan:
            growth_plan = [f.get("title", "持续练习") for f in focus]
        tasks = self._normalize_tasks(raw_tasks, growth_plan=growth_plan, modules=modules)
        if len(tasks) < 3 and archive_tasks:
            tasks = archive_tasks
        if not rationale:
            rationale = self._fallback_rationale(focus)
        if not how_to_execute:
            how_to_execute = self._fallback_how_to_execute(focus, task_count=len(tasks))
        if len(expected_outcomes) < 2:
            expected_outcomes = self._fallback_expected_outcomes(focus)
        if not opening:
            opening = (
                f"好，计划已确认，我为你安排了 {len(tasks)} 项练习任务。"
                "先从第一项开始打卡——你今天能拿出 15 分钟吗？"
            )
        return {
            "growth_plan": growth_plan,
            "modules": modules,
            "tasks": tasks,
            "rationale": rationale,
            "how_to_execute": how_to_execute,
            "expected_outcomes": expected_outcomes,
            "opening": opening,
        }

    def _store_plan_preview(
        self,
        session: ImprovementSession,
        payload: dict[str, Any],
    ) -> None:
        session.plan_items = list(payload["growth_plan"])
        session.modules = list(payload.get("modules") or [])
        session.tasks = list(payload["tasks"])
        session.rationale = str(payload.get("rationale") or "")
        session.how_to_execute = str(payload.get("how_to_execute") or "")
        session.expected_outcomes = list(payload.get("expected_outcomes") or [])
        session.draft_opening = str(payload.get("opening") or "")
        if session.phase != "coaching":
            session.phase = "awaiting_confirm"
        # Preview must not start coaching clocks / today selection.
        session.coaching_started_at = None
        session.last_daily_brief_date = None
        session.today_task_ids = []

    async def draft_plan(
        self,
        *,
        user_id: int,
        session_id: str,
        selected_keys: list[str] | None,
        db: AsyncSession,
        force: bool = False,
        user_focus: str | None = None,
    ) -> dict[str, Any]:
        """Generate plan preview (why/how/benefits + steps) without entering coaching."""
        session = await _load_session(session_id)
        if session is None or session.user_id != user_id:
            raise ValueError("IMPROVEMENT_SESSION_NOT_FOUND")
        if session.phase == "coaching":
            raise ValueError("IMPROVEMENT_ALREADY_CONFIRMED")

        stated = (user_focus or "").strip()[:200]
        if stated and stated != session.stated_need:
            session.stated_need = stated
            force = True

        if self._has_plan_preview(session) and not force:
            return self.session_view(session)

        self_bits, ideal_bits, priorities = await self._load_archive_lists(user_id, db)
        focus = self._apply_focus_filter(
            session,
            selected_keys,
            self_bits=self_bits,
            ideal_bits=ideal_bits,
            priorities=priorities,
        )
        if not focus and not session.stated_need:
            raise ValueError("NO_FOCUS_TO_CONFIRM")
        focus = self._with_stated_need(focus, session.stated_need)

        payload = await self._compose_plan_draft(
            session=session,
            focus=focus,
            self_bits=self_bits,
            ideal_bits=ideal_bits,
            db=db,
        )
        self._store_plan_preview(session, payload)
        await _save_session(session)
        return self.session_view(session)

    async def confirm_plan(
        self,
        *,
        user_id: int,
        session_id: str,
        selected_keys: list[str] | None,
        db: AsyncSession,
    ) -> dict[str, Any]:
        session = await _load_session(session_id)
        if session is None or session.user_id != user_id:
            raise ValueError("IMPROVEMENT_SESSION_NOT_FOUND")
        if session.phase == "coaching" and session.tasks:
            # Idempotent: already confirmed — return current coaching view.
            await self._maybe_inject_daily_brief(session)
            return self.session_view(session)

        self_bits, ideal_bits, priorities = await self._load_archive_lists(user_id, db)
        focus = self._apply_focus_filter(
            session,
            selected_keys,
            self_bits=self_bits,
            ideal_bits=ideal_bits,
            priorities=priorities,
        )
        if not focus and not session.stated_need:
            raise ValueError("NO_FOCUS_TO_CONFIRM")
        focus = self._with_stated_need(focus, session.stated_need)

        # Prefer existing preview; only regenerate when missing.
        if not self._has_plan_preview(session):
            payload = await self._compose_plan_draft(
                session=session,
                focus=focus,
                self_bits=self_bits,
                ideal_bits=ideal_bits,
                db=db,
            )
            self._store_plan_preview(session, payload)

        growth_plan = list(session.plan_items)
        modules = list(session.modules or [])
        tasks = list(session.tasks or [])
        rationale = session.rationale or self._fallback_rationale(focus)
        how_to_execute = session.how_to_execute or self._fallback_how_to_execute(
            focus, task_count=len(tasks)
        )
        expected_outcomes = list(session.expected_outcomes or self._fallback_expected_outcomes(focus))
        opening = (session.draft_opening or "").strip()
        if not opening:
            opening = (
                f"好，计划已确认，我为你安排了 {len(tasks)} 项练习任务。"
                "先从第一项开始打卡——你今天能拿出 15 分钟吗？"
            )

        await relationship_profile_service.patch_profile(
            db=db,
            user_id=user_id,
            payload={"growth_plan": growth_plan},
        )

        result = self._enter_coaching_with_tasks(
            session,
            growth_plan=growth_plan,
            modules=modules,
            tasks=tasks,
            opening=opening,
            rationale=rationale,
            how_to_execute=how_to_execute,
            expected_outcomes=expected_outcomes,
        )
        await _save_session(session)
        return result

    @staticmethod
    def _normalize_tasks(
        raw_tasks: list[Any],
        *,
        growth_plan: list[str],
        modules: list[Any],
    ) -> list[dict[str, Any]]:
        cleaned: list[dict[str, Any]] = []
        for item in raw_tasks:
            if not isinstance(item, dict):
                continue
            title = str(item.get("title") or "").strip()
            if not title:
                continue
            detail = str(item.get("detail") or "").strip()
            cleaned.append(_empty_task(title, detail))
            if len(cleaned) >= 8:
                break
        if cleaned:
            return cleaned
        # Deterministic fallback from plan content — never invent fake done progress.
        for step in growth_plan[:6]:
            cleaned.append(_empty_task(step, "按计划完成并回来打卡"))
        if not cleaned:
            for mod in modules:
                if not isinstance(mod, dict):
                    continue
                for step in (mod.get("steps") or [])[:2]:
                    title = str(step).strip()
                    if title:
                        cleaned.append(_empty_task(title))
                if len(cleaned) >= 4:
                    break
        if not cleaned:
            cleaned = [
                _empty_task("今天做一次 15 分钟形象或表达练习"),
                _empty_task("写一段你想改进的沟通场景并复盘"),
                _empty_task("安排一次轻量社交/约会节奏练习"),
            ]
        return cleaned[:8]

    async def update_task(
        self,
        *,
        user_id: int,
        session_id: str,
        task_id: str,
        status: TaskStatus | None = None,
        feedback: str | None = None,
    ) -> dict[str, Any]:
        """Deterministic task status update — LLM must not set completion."""
        session = await _load_session(session_id)
        if session is None or session.user_id != user_id:
            raise ValueError("IMPROVEMENT_SESSION_NOT_FOUND")
        if session.phase != "coaching":
            raise ValueError("IMPROVEMENT_NOT_IN_COACHING")

        target = None
        for task in session.tasks:
            if str(task.get("id")) == task_id:
                target = task
                break
        if target is None:
            raise ValueError("IMPROVEMENT_TASK_NOT_FOUND")

        if status is not None:
            if status not in VALID_TASK_STATUSES:
                raise ValueError("IMPROVEMENT_TASK_STATUS_INVALID")
            target["status"] = status
            target["completed_at"] = time() if status == "done" else None
        if feedback is not None:
            target["feedback"] = feedback.strip()[:500]

        # Keep today's selection aligned with progress after feedback.
        self._refresh_today_task_ids(session)
        await _save_session(session)
        view = self.session_view(session)
        return {
            "session_id": view["session_id"],
            "phase": view["phase"],
            "tasks": view["tasks"],
            "progress": view["progress"],
            "task": target,
            "today_tasks": view["today_tasks"],
            "day_index": view["day_index"],
            "daily_brief": view["daily_brief"],
        }

    def build_voice_system_role(
        self,
        *,
        phase: str,
        plan_items: list[str] | None = None,
        tasks: list[dict[str, Any]] | None = None,
    ) -> str:
        if phase == "coaching":
            block = _COACH_SYSTEM
            if plan_items:
                block += "\n\n【已确认提升计划】\n" + "\n".join(f"- {x}" for x in plan_items)
            if tasks:
                prog = task_progress(tasks)
                lines = [
                    f"{'✓' if t.get('status') == 'done' else '○'} {t.get('title', '')}"
                    for t in tasks
                ]
                block += f"\n\n【任务进度 {prog['done']}/{prog['total']}】\n" + "\n".join(lines)
            return block
        return _DISCOVER_SYSTEM


improvement_coach_service = ImprovementCoachService()
