"""
Personal Agent server runtime — architectural hard boundaries.

Client: input / display / collect approvals only — NOT task lifecycle authority.
Server: authoritative state + Router + Harness + Admission.

- Router: validate source, dedupe, order processing
- Harness: prepare context, call model; proposed actions go to Admission
- Admission: every check reads current control state; pause/approve write
  control state directly (never via the model)
- Tools: prefer Connector APIs; tool computer only when needed
- Results: write authoritative state first; verify with external evidence

Knowledge materials (preferences / situational / Skills) influence plans only —
never create authorization. Memory ≠ authorization.
"""

from __future__ import annotations

import time
from copy import deepcopy
from typing import Any, Literal

from app.db.redis import cache_get_json, cache_set_json
from app.utils.logging import get_logger

logger = get_logger(__name__)

ProactivityLevel = Literal["off", "remind", "suggest", "act"]
FocusStatus = Literal["active", "paused", "done"]
ActionStatus = Literal["proposed", "authorized", "running", "done", "stopped", "failed"]
KnowledgeKind = Literal["preference", "situational", "skill"]
ControlCommand = Literal["pause", "resume", "approve_action", "stop_action", "stop_all"]

_STATE_TTL = 60 * 60 * 24 * 30  # 30 days
_EVENT_DEDUP_TTL = 60 * 60 * 24 * 7

PA_HARD_CONSTRAINTS = [
    "委托离开后常驻，随时接受 Steering",
    "执行由事件推进，故障不丢、不重",
    "模型决策 → 真实世界可控行动",
    "主动介入建立在读懂局面上，有明确放行与叫停",
    "对人的理解越积越准、不越积越偏",
]

PA_MEMORY_BOUNDARY = (
    "知识材料（偏好、情景经验、Skills）来自用户长期表达与确认，"
    "记录怎样办才合这个人的意；只能影响方案，不能产生授权。"
)

PA_ARCHITECTURE_BOUNDARY = (
    "客户端仅输入/展示/收审批，不承载任务生命周期；"
    "服务端权威状态 + Router（校验/去重/次序）+ Harness（上下文/模型）+ "
    "Admission（动作准入）；工具优先 Connector，必要时工具电脑；"
    "结果先入权威状态再外部证据核验；暂停与审批直写控制状态、不经模型；"
    "Admission 每次读控制状态。"
)

# Imported lazily in methods to avoid circular imports with personal_agent_context.


def _state_key(user_id: int) -> str:
    return f"pa:state:{user_id}"


def _event_key(user_id: int, event_id: str) -> str:
    return f"pa:event:{user_id}:{event_id}"


def empty_state(user_id: int) -> dict[str, Any]:
    now = int(time.time() * 1000)
    return {
        "user_id": user_id,
        "version": 1,
        "updated_at": now,
        "control": {
            "stopped": False,
            "proactivity": "suggest",
            "act_gate_enabled": True,
            "paused_at": None,
            "resume_at": None,
        },
        "focus_goals": [],
        "knowledge": [],
        "alignment": [],
        "actions": [],
        "event_log": [],  # recent processed event ids (bounded)
        "tool_results": [],  # authoritative tool outcomes awaiting / with evidence
        "context_snapshot": None,  # refreshed only on idle compression
        "offloads": [],  # artifact/process/knowledge pointers
    }


class PersonalAgentRuntime:
    """Server-authoritative Personal Agent state machine."""

    # ── authoritative state ─────────────────────────────────────────────

    async def get_state(self, user_id: int) -> dict[str, Any]:
        raw = await cache_get_json(_state_key(user_id))
        if not isinstance(raw, dict):
            return empty_state(user_id)
        state = empty_state(user_id)
        state.update(raw)
        state["user_id"] = user_id
        state.setdefault("control", empty_state(user_id)["control"])
        state.setdefault("focus_goals", [])
        state.setdefault("knowledge", [])
        state.setdefault("alignment", [])
        state.setdefault("actions", [])
        state.setdefault("event_log", [])
        state.setdefault("tool_results", [])
        state.setdefault("context_snapshot", None)
        state.setdefault("offloads", [])
        return state

    async def save_state(self, user_id: int, state: dict[str, Any]) -> dict[str, Any]:
        state = deepcopy(state)
        state["user_id"] = user_id
        state["updated_at"] = int(time.time() * 1000)
        state["version"] = int(state.get("version") or 1) + 1
        await cache_set_json(_state_key(user_id), state, _STATE_TTL)
        return state

    # ── control plane: direct write, NEVER via model ────────────────────

    async def apply_control(
        self,
        user_id: int,
        *,
        command: ControlCommand,
        action_id: str | None = None,
        note: str | None = None,
    ) -> dict[str, Any]:
        """Pause / approve / stop write control state directly — bypass Harness/model."""
        state = await self.get_state(user_id)
        now = int(time.time() * 1000)
        control = dict(state.get("control") or {})

        if command == "pause" or command == "stop_all":
            control["stopped"] = True
            control["proactivity"] = "off"
            control["paused_at"] = now
            state["actions"] = [
                {
                    **a,
                    "status": "stopped",
                    "stopped_at": now,
                    "updated_at": now,
                }
                if a.get("status") in {"proposed", "authorized", "running"}
                else a
                for a in state.get("actions") or []
            ]
            self._append_alignment(
                state,
                kind="stop",
                summary=(note or "用户叫停/暂停主动介入；直写控制状态，不经模型")[:240],
            )
        elif command == "resume":
            control["stopped"] = False
            if control.get("proactivity") == "off":
                control["proactivity"] = "suggest"
            control["resume_at"] = now
            self._append_alignment(
                state,
                kind="approve",
                summary=(note or "用户恢复主动；直写控制状态")[:240],
            )
        elif command == "approve_action":
            if not action_id:
                raise ValueError("approve_action requires action_id")
            found = False
            actions = []
            for a in state.get("actions") or []:
                if a.get("id") == action_id and a.get("status") == "proposed":
                    actions.append(
                        {
                            **a,
                            "status": "authorized",
                            "authorized_at": now,
                            "updated_at": now,
                        }
                    )
                    found = True
                else:
                    actions.append(a)
            if not found:
                raise ValueError("action not found or not proposed")
            state["actions"] = actions
            self._append_alignment(
                state,
                kind="approve",
                summary=(note or f"放行行动 {action_id}；直写控制状态，不经模型")[:240],
            )
        elif command == "stop_action":
            if not action_id:
                raise ValueError("stop_action requires action_id")
            state["actions"] = [
                {
                    **a,
                    "status": "stopped",
                    "stopped_at": now,
                    "updated_at": now,
                }
                if a.get("id") == action_id and a.get("status") not in {"done", "stopped"}
                else a
                for a in state.get("actions") or []
            ]
            self._append_alignment(
                state,
                kind="stop",
                summary=(note or f"叫停行动 {action_id}；直写控制状态")[:240],
            )
        else:
            raise ValueError(f"unknown control command: {command}")

        state["control"] = control
        saved = await self.save_state(user_id, state)
        logger.info(
            "pa.control user_id=%s command=%s action_id=%s",
            user_id,
            command,
            action_id,
        )
        return saved

    async def set_proactivity(
        self,
        user_id: int,
        level: ProactivityLevel,
        *,
        act_gate_enabled: bool | None = None,
    ) -> dict[str, Any]:
        state = await self.get_state(user_id)
        control = dict(state.get("control") or {})
        control["proactivity"] = level
        if level != "off":
            control["stopped"] = False
        if act_gate_enabled is not None:
            control["act_gate_enabled"] = bool(act_gate_enabled)
        state["control"] = control
        return await self.save_state(user_id, state)

    # ── Focus / Steering (resident after user leaves) ───────────────────

    async def upsert_focus(
        self,
        user_id: int,
        *,
        title: str,
        detail: str | None = None,
        focus_id: str | None = None,
        revision: str | None = None,
        status: FocusStatus | None = None,
    ) -> dict[str, Any]:
        title = (title or "").strip()[:80]
        if not title and not focus_id:
            raise ValueError("title required")
        state = await self.get_state(user_id)
        now = int(time.time() * 1000)
        goals = list(state.get("focus_goals") or [])

        if focus_id:
            updated = False
            new_goals = []
            for g in goals:
                if g.get("id") == focus_id:
                    new_goals.append(
                        {
                            **g,
                            "title": title or g.get("title"),
                            "detail": (detail or g.get("detail") or "")[:400] or None,
                            "revision": (revision or g.get("revision") or "")[:200] or None,
                            "status": status or "active",
                            "updated_at": now,
                        }
                    )
                    updated = True
                else:
                    new_goals.append(g)
            if not updated:
                raise ValueError("focus not found")
            goals = new_goals
            if revision:
                self._append_alignment(
                    state,
                    kind="steer",
                    summary=f"Steering Focus「{title or focus_id}」：{revision}"[:240],
                )
        else:
            goals = [
                {
                    "id": f"focus_{now:x}",
                    "title": title,
                    "detail": (detail or "")[:400] or None,
                    "revision": (revision or "")[:200] or None,
                    "status": status or "active",
                    "created_at": now,
                    "updated_at": now,
                    "checkpoint": None,
                    "last_event_id": None,
                },
                *goals,
            ][:20]

        state["focus_goals"] = goals
        return await self.save_state(user_id, state)

    # ── knowledge materials (plan influence only) ───────────────────────

    async def upsert_knowledge(
        self,
        user_id: int,
        *,
        kind: KnowledgeKind,
        content: str,
        knowledge_id: str | None = None,
        confirmed: bool = True,
    ) -> dict[str, Any]:
        content = (content or "").strip()[:400]
        if not content:
            raise ValueError("content required")
        if kind not in {"preference", "situational", "skill"}:
            raise ValueError("invalid knowledge kind")
        state = await self.get_state(user_id)
        now = int(time.time() * 1000)
        rows = list(state.get("knowledge") or [])
        if knowledge_id:
            rows = [
                {
                    **k,
                    "kind": kind,
                    "content": content,
                    "confirmed": confirmed,
                    "updated_at": now,
                    "grants_authorization": False,
                }
                if k.get("id") == knowledge_id
                else k
                for k in rows
            ]
        else:
            rows = [
                {
                    "id": f"know_{now:x}",
                    "kind": kind,
                    "content": content,
                    "confirmed": confirmed,
                    "created_at": now,
                    "updated_at": now,
                    "grants_authorization": False,
                },
                *rows,
            ][:60]
        state["knowledge"] = rows
        return await self.save_state(user_id, state)

    async def remove_knowledge(self, user_id: int, knowledge_id: str) -> dict[str, Any]:
        state = await self.get_state(user_id)
        state["knowledge"] = [
            k for k in (state.get("knowledge") or []) if k.get("id") != knowledge_id
        ]
        return await self.save_state(user_id, state)

    # ── Router: validate / dedupe / order ───────────────────────────────

    async def route_event(
        self,
        user_id: int,
        *,
        event_id: str,
        source: str,
        kind: str,
        payload: dict[str, Any] | None = None,
        focus_id: str | None = None,
        checkpoint: str | None = None,
    ) -> dict[str, Any]:
        """
        Router: validate source, dedupe by event_id, append ordered processing.
        Faults must not lose or duplicate side effects.
        """
        event_id = (event_id or "").strip()[:80]
        source = (source or "").strip()[:40]
        kind = (kind or "").strip()[:40]
        if not event_id or not source or not kind:
            raise ValueError("event_id, source, kind required")

        # Dedupe
        seen = await cache_get_json(_event_key(user_id, event_id))
        if seen:
            state = await self.get_state(user_id)
            return {"deduped": True, "state": state}

        state = await self.get_state(user_id)
        now = int(time.time() * 1000)
        payload = payload or {}

        if focus_id and checkpoint:
            goals = []
            for g in state.get("focus_goals") or []:
                if g.get("id") == focus_id:
                    if g.get("last_event_id") == event_id:
                        goals.append(g)
                    else:
                        goals.append(
                            {
                                **g,
                                "checkpoint": str(checkpoint)[:400],
                                "last_event_id": event_id,
                                "updated_at": now,
                            }
                        )
                else:
                    goals.append(g)
            state["focus_goals"] = goals

        log = list(state.get("event_log") or [])
        log.insert(
            0,
            {
                "event_id": event_id,
                "source": source,
                "kind": kind,
                "at": now,
                "focus_id": focus_id,
            },
        )
        state["event_log"] = log[:50]

        await cache_set_json(
            _event_key(user_id, event_id),
            {"at": now, "source": source, "kind": kind},
            _EVENT_DEDUP_TTL,
        )
        saved = await self.save_state(user_id, state)
        logger.info(
            "pa.router user_id=%s event_id=%s source=%s kind=%s",
            user_id,
            event_id,
            source,
            kind,
        )
        return {"deduped": False, "state": saved}

    # ── Harness: context for model (no control writes) ──────────────────

    def build_harness_context(
        self,
        state: dict[str, Any],
        *,
        now_iso: str | None = None,
        new_input: str | None = None,
        event_memory: list[str] | None = None,
        alignment_brief: str | None = None,
    ) -> str:
        """
        Assemble model context via Prefix Caching + Offloading rules.
        Context is a derivative — never execution authority.
        """
        parts = self.build_harness_parts(
            state,
            now_iso=now_iso,
            new_input=new_input,
            event_memory=event_memory,
            alignment_brief=alignment_brief,
        )
        full = parts.get("full", "")
        return str(full)[:12000]

    def build_harness_parts(
        self,
        state: dict[str, Any],
        *,
        now_iso: str | None = None,
        new_input: str | None = None,
        event_memory: list[str] | None = None,
        alignment_brief: str | None = None,
        user_id: int | None = None,
    ) -> dict[str, Any]:
        from app.services.personal_agent_context import assemble_model_context

        brief = alignment_brief
        if brief is None and user_id is not None:
            # Best-effort: caller may also pass prebuilt brief from alignment service.
            brief = None
        return assemble_model_context(
            state,
            now_iso=now_iso,
            new_input=new_input,
            event_memory=event_memory,
            offloads=list(state.get("offloads") or []),
            alignment_brief=brief,
        )

    async def register_offload(
        self,
        user_id: int,
        *,
        kind: str,
        ref: str,
        one_liner: str,
    ) -> dict[str, Any]:
        """Offloading: keep pointer only in main context."""
        from app.services.personal_agent_context import offload_pointer

        if kind not in {"artifact", "process", "knowledge"}:
            raise ValueError("kind must be artifact|process|knowledge")
        state = await self.get_state(user_id)
        ptr = offload_pointer(kind=kind, ref=ref, one_liner=one_liner)
        offloads = [ptr, *(state.get("offloads") or [])][:40]
        state["offloads"] = offloads
        return await self.save_state(user_id, state)

    async def idle_compress(self, user_id: int) -> dict[str, Any]:
        """
        Fewer, Later Summaries — run in idle after a turn.
        Refreshes context_snapshot (prefix material) while preserving constraints.
        """
        from app.services.personal_agent_context import idle_compress_snapshot

        state = await self.get_state(user_id)
        snapshot = idle_compress_snapshot(state)
        state["context_snapshot"] = {
            **snapshot,
            "compressed_at": int(time.time() * 1000),
        }
        saved = await self.save_state(user_id, state)
        logger.info("pa.idle_compress user_id=%s focus_n=%s", user_id, len(snapshot.get("focus_ids") or []))
        return saved

    async def propose_action_from_harness(
        self,
        user_id: int,
        *,
        intent: str,
        idempotency_key: str,
        focus_id: str | None = None,
        connector: str = "companion",
    ) -> dict[str, Any]:
        """
        Harness proposes an action into authoritative state as `proposed`.
        Execution requires Admission + (if gated) explicit authorize control write.
        """
        intent = (intent or "").strip()[:240]
        key = (idempotency_key or "").strip()[:80]
        if not intent or not key:
            raise ValueError("intent and idempotency_key required")

        state = await self.get_state(user_id)
        for a in state.get("actions") or []:
            if a.get("idempotency_key") == key:
                return state  # 不重

        now = int(time.time() * 1000)
        action = {
            "id": f"act_{now:x}",
            "intent": intent,
            "focus_id": focus_id,
            "status": "proposed",
            "connector": connector,
            "idempotency_key": key,
            "created_at": now,
            "updated_at": now,
            "authorized_at": None,
            "stopped_at": None,
            "result_note": None,
            "evidence": None,
        }
        state["actions"] = [action, *(state.get("actions") or [])][:40]
        return await self.save_state(user_id, state)

    # ── Admission: always re-read control state ─────────────────────────

    async def admit_action(self, user_id: int, action_id: str) -> dict[str, Any]:
        """
        Admission reads current control state every time.
        Whether user control takes effect does NOT depend on the model seeing a message.
        """
        state = await self.get_state(user_id)  # fresh read
        control = state.get("control") or {}
        action = next((a for a in (state.get("actions") or []) if a.get("id") == action_id), None)
        if not action:
            return {
                "admitted": False,
                "reason": "action_not_found",
                "control": control,
            }
        if control.get("stopped") or control.get("proactivity") == "off":
            return {
                "admitted": False,
                "reason": "control_stopped",
                "control": control,
                "action": action,
            }
        if action.get("status") == "stopped":
            return {
                "admitted": False,
                "reason": "action_stopped",
                "control": control,
                "action": action,
            }
        if action.get("status") == "proposed":
            if control.get("act_gate_enabled", True):
                return {
                    "admitted": False,
                    "reason": "awaiting_explicit_authorize",
                    "control": control,
                    "action": action,
                }
            # Soft path only when act_gate disabled — still prefer remind/suggest depth.
            if control.get("proactivity") != "act":
                return {
                    "admitted": False,
                    "reason": "proactivity_below_act",
                    "control": control,
                    "action": action,
                }
        if action.get("status") not in {"authorized", "running"} and not (
            action.get("status") == "proposed" and not control.get("act_gate_enabled", True)
        ):
            if action.get("status") != "authorized":
                return {
                    "admitted": False,
                    "reason": f"status_{action.get('status')}",
                    "control": control,
                    "action": action,
                }

        # Prefer Connector; tool computer only when connector unavailable.
        tool_env = "connector" if action.get("connector") else "tool_computer"
        return {
            "admitted": True,
            "reason": "ok",
            "control": control,
            "action": action,
            "tool_env": tool_env,
        }

    async def record_tool_result(
        self,
        user_id: int,
        *,
        action_id: str,
        result_note: str,
        evidence: dict[str, Any] | None = None,
        success: bool = True,
    ) -> dict[str, Any]:
        """
        Write result into authoritative state first; external evidence verifies effect.
        """
        state = await self.get_state(user_id)
        now = int(time.time() * 1000)
        note = (result_note or "").strip()[:400]
        actions = []
        for a in state.get("actions") or []:
            if a.get("id") == action_id:
                actions.append(
                    {
                        **a,
                        "status": "done" if success else "failed",
                        "result_note": note,
                        "evidence": evidence,
                        "updated_at": now,
                    }
                )
            else:
                actions.append(a)
        state["actions"] = actions
        results = list(state.get("tool_results") or [])
        results.insert(
            0,
            {
                "action_id": action_id,
                "at": now,
                "success": success,
                "result_note": note,
                "evidence": evidence,
                "verified": bool(evidence),
            },
        )
        state["tool_results"] = results[:40]
        return await self.save_state(user_id, state)

    def _append_alignment(self, state: dict[str, Any], *, kind: str, summary: str) -> None:
        row = {
            "id": f"align_{int(time.time() * 1000):x}",
            "kind": kind,
            "summary": summary[:240],
            "created_at": int(time.time() * 1000),
            "grants_authorization": False,
        }
        state["alignment"] = [row, *(state.get("alignment") or [])][:40]


personal_agent_runtime = PersonalAgentRuntime()
