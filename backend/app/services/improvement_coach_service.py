"""
Attraction & Relationship Improvement Coach.

Isolated from companion Redis namespaces. Phases:
  discover → awaiting_confirm → coaching

LLM may draft focus areas and a concrete plan; it must not score/rank matches
or change match state machines.
"""

from __future__ import annotations

import asyncio
import json
import uuid
from collections.abc import AsyncGenerator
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
        "opening_coach_message": {"type": "string"},
    },
    "required": ["growth_plan", "modules", "tasks", "opening_coach_message"],
}


TaskStatus = Literal["pending", "done"]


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
    return {"total": total, "done": done, "pending": max(0, total - done)}

_DISCOVER_SYSTEM = """你是合拍实验室的「吸引力与关系提升」教练小合。

当前阶段：发现用户需要提升的点。
你的目标：结合用户表达与你对用户档案的判断，找出 2–4 个可执行的提升方向（如外表形象、情商沟通、稳定约会节奏、自我边界、虚拟恋爱实战练习等）。

规则：
- 每次只问 1 个问题，先听用户真实困扰
- 不要无目的闲聊；情绪低落时先共情一句再回到提升方向
- 不要对具体候选人打分、排名或承诺匹配结果
- 当你已经足够了解时，用自然语言列出建议提升方向，并明确请用户确认（例如「你确认就按这几项开始吗？」）
- 回复简洁，不超过 4 句"""

_COACH_SYSTEM = """你是合拍实验室的「吸引力与关系提升」教练小合。

当前阶段：用户已确认提升计划，并有可打卡的任务列表。你按计划与任务进展以教练身份陪伴执行。

规则：
- 结合任务完成进度跟进：先肯定已完成项，再推进下一项 pending 任务
- 每次只推进一个小步骤或一次练习；给出可执行安排（今天做什么、怎么练、如何自测）
- 需要时发起简短测验或虚拟恋爱情境演练（你扮演对方，给反馈）
- 不要伪造任务完成状态；用户标记完成才算完成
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


class ImprovementCoachService:
    async def create_session(self, user_id: int) -> ImprovementSession:
        session = ImprovementSession(session_id=str(uuid.uuid4()), user_id=user_id, title="吸引力提升")
        await _save_session(session)
        await _register_session(user_id, session.session_id)
        return session

    async def get_or_create_with_opening(self, user_id: int, session_id: str | None = None) -> ImprovementSession:
        # Explicit session_id: same ownership as confirm (missing/foreign → not found).
        # Omit session_id: create a fresh session with opening for the current user.
        if session_id:
            session = await _load_session(session_id)
            if session is None or session.user_id != user_id:
                raise ValueError("IMPROVEMENT_SESSION_NOT_FOUND")
            return session
        session = await self.create_session(user_id)
        opening = (
            "我们来一起做吸引力和关系提升。你可以先说说：最近最卡住你的是形象表达、"
            "情商沟通、约会节奏，还是别的？"
        )
        session.history = [{"role": "assistant", "content": opening}]
        await _save_session(session)
        return session

    async def get_session(self, session_id: str) -> ImprovementSession | None:
        return await _load_session(session_id)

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
                mark = "✓" if t.get("status") == "done" else "○"
                fb = f"（反馈：{t.get('feedback')}）" if t.get("feedback") else ""
                lines.append(f"{mark} {t.get('title', '')}{fb}")
            extras.append(
                f"【任务进度 {prog['done']}/{prog['total']}】\n" + "\n".join(lines)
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

        yield (
            "data: "
            + json.dumps(
                {
                    "type": "meta",
                    "session_id": session.session_id,
                    "message_count": session.message_count,
                    "phase": session.phase,
                    "proposed_focus": session.proposed_focus,
                    "plan_items": session.plan_items,
                    "modules": session.modules,
                    "tasks": session.tasks,
                    "progress": task_progress(session.tasks),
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
            async for chunk in stream_response:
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

        focus = session.proposed_focus
        if selected_keys:
            keyset = {k.strip() for k in selected_keys if k.strip()}
            filtered = [f for f in focus if f.get("key") in keyset]
            if filtered:
                focus = filtered
        if not focus:
            raise ValueError("NO_FOCUS_TO_CONFIRM")

        # Match chat: profile load failures must not crash confirm (empty context for LLM).
        profile_ctx = await self._profile_context(user_id, db)
        focus_text = "\n".join(f"- {f.get('title')}: {f.get('reason')}" for f in focus)
        prompt = (
            "请根据用户确认的提升方向，生成可执行的吸引力和关系提升计划。"
            "growth_plan 为面向用户的优先级条目（中文短句）。"
            "modules 覆盖：外表形象、情商沟通、日程安排、测验复盘、虚拟恋爱练习（按需取舍）。"
            "tasks 为 3–8 条可打卡练习（title 短句 + 可选 detail），要具体可执行，不要空话。"
            "opening_coach_message 是确认后的第一句教练开场，需点明已安排任务并邀请从第一项开始。\n\n"
            f"确认方向：\n{focus_text}\n\n"
            f"{profile_ctx if profile_ctx else '（暂无档案参考）'}\n"
        )
        try:
            data = await llm_service.structured_output(prompt, _PLAN_SCHEMA, max_tokens=1400)
        except Exception as exc:
            logger.error("improvement.confirm_llm_failed session_id=%s error=%s", session_id, exc)
            raise ValueError("IMPROVEMENT_AI_UNAVAILABLE") from exc
        if not isinstance(data, dict):
            raise ValueError("IMPROVEMENT_AI_UNAVAILABLE")
        growth_plan = [str(x).strip() for x in (data.get("growth_plan") or []) if str(x).strip()]
        modules = data.get("modules") if isinstance(data.get("modules"), list) else []
        raw_tasks = data.get("tasks") if isinstance(data.get("tasks"), list) else []
        opening = str(data.get("opening_coach_message") or "").strip()
        if not growth_plan:
            growth_plan = [f.get("title", "持续练习") for f in focus]

        tasks = self._normalize_tasks(raw_tasks, growth_plan=growth_plan, modules=modules)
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

        session.plan_items = growth_plan
        session.modules = modules
        session.tasks = tasks
        session.phase = "coaching"
        session.history.append({"role": "assistant", "content": opening})
        session.message_count += 1
        await _save_session(session)

        return {
            "session_id": session.session_id,
            "phase": session.phase,
            "plan_items": session.plan_items,
            "modules": session.modules,
            "tasks": session.tasks,
            "progress": task_progress(session.tasks),
            "opening_message": opening,
            "proposed_focus": session.proposed_focus,
        }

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
            if status not in ("pending", "done"):
                raise ValueError("IMPROVEMENT_TASK_STATUS_INVALID")
            target["status"] = status
            target["completed_at"] = time() if status == "done" else None
        if feedback is not None:
            target["feedback"] = feedback.strip()[:500]

        await _save_session(session)
        return {
            "session_id": session.session_id,
            "phase": session.phase,
            "tasks": session.tasks,
            "progress": task_progress(session.tasks),
            "task": target,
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
