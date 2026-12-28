"""
Always-on engineering summary (definition §Always-on).

Agent lives in authoritative records; workers/tool computers start/stop on demand.
Layers: duty / task / run + action / attempt / wait.

Execution boundary:
  - inbox/outbox + fencing token + scanner → effectively exactly-once
  - receive = persist; single writer on this side
  - external effects only verifiable, never inferred; unknown ≠ not happened
  - time-crossing returns valid only in the issuing version

Authorization:
  - proactivity ceiling from understanding
  - when user away: approval records bound to immutable actions, enforced at tool entry
  - Steering effective at deterministic commit points
  - external content & memory inform only — never authorize

Personal alignment: corrections primary; diagnose then repair; intent not sycophancy.

Harness ↔ Model co-design: durable boundaries done right once;
model-tied rules easy to add/remove from eval evidence.
"""

from __future__ import annotations

import time
import uuid
from copy import deepcopy
from typing import Any, Literal

from app.db.redis import cache_get_json, cache_set_json
from app.utils.logging import get_logger

logger = get_logger(__name__)

_TTL = 60 * 60 * 24 * 60

DutyStatus = Literal["active", "paused", "done"]
TaskStatus = Literal["active", "waiting", "done", "failed"]
RunStatus = Literal["running", "idle", "stopped"]
AttemptStatus = Literal["started", "succeeded", "failed", "unknown"]

PA_ALWAYS_ON_SUMMARY = {
    "persistent_form": (
        "Agent 存在于一组权威记录里；Worker 与工具电脑按需启停。"
        "职责/task/run 三层 + action、attempt、wait，使委托可随时中断、随时接上。"
    ),
    "execution_boundary": (
        "内部靠 inbox/outbox、fencing token、扫描器做到效果上恰好一次；"
        "接收即持久与单写者守住这一侧。外部效果只能核对、无法推理；未知≠未发生。"
        "跨越时间返回的东西，只在签发它的那一版里有效。"
    ),
    "authorization_control": (
        "主动上限由理解决定。用户不在场时，放行依据是绑定在不可变动作上的批准记录，"
        "由工具入口强制执行。Steering 在确定提交时点生效；"
        "外部内容与记忆只提供信息，不产生授权。"
    ),
    "personal_alignment": (
        "越用越懂靠以纠正为主要信号、先归因再修复的闭环；"
        "避免越用越偏靠推断让位于明确表达、记忆不授权、对齐意图不附和观点，"
        "以及可审计依据链。"
    ),
    "harness_model_codesign": (
        "不随模型变化的边界一开始做对；随模型变化的规则要容易删改——"
        "Harness 与 Model Co-design：规则随评估证据增删。"
    ),
}

# Durable vs model-tied rules (co-design)
PA_DURABLE_BOUNDARIES = [
    "memory_never_authorizes",
    "client_not_lifecycle_authority",
    "admission_rereads_control",
    "pause_approve_bypass_model",
    "external_effects_verify_not_infer",
    "unknown_not_equal_not_happened",
    "context_is_derivative",
]

PA_MODEL_TIED_RULES_EXAMPLE = [
    "auto_admit_remind_depth",
    "suggest_card_verbosity",
    "idle_compress_aggressiveness",
]


def _key(user_id: int) -> str:
    return f"pa:always_on:{user_id}"


def empty_ledger(user_id: int) -> dict[str, Any]:
    return {
        "user_id": user_id,
        "version": 1,
        "updated_at": int(time.time() * 1000),
        "fencing_token": 1,
        "writer_id": None,
        "duties": [],
        "tasks": [],
        "runs": [],
        "actions": [],
        "attempts": [],
        "waits": [],
        "inbox": [],
        "outbox": [],
        "approvals": [],  # bound to immutable action ids
        "steering_queue": [],  # effective at next commit point
    }


class AlwaysOnLedger:
    """Authoritative Always-on records: duty/task/run + action/attempt/wait."""

    async def get(self, user_id: int) -> dict[str, Any]:
        raw = await cache_get_json(_key(user_id))
        if not isinstance(raw, dict):
            return empty_ledger(user_id)
        led = empty_ledger(user_id)
        led.update(raw)
        led["user_id"] = user_id
        return led

    async def save(self, user_id: int, led: dict[str, Any]) -> dict[str, Any]:
        led = deepcopy(led)
        led["user_id"] = user_id
        led["updated_at"] = int(time.time() * 1000)
        led["version"] = int(led.get("version") or 1) + 1
        await cache_set_json(_key(user_id), led, _TTL)
        return led

    async def acquire_writer(self, user_id: int, writer_id: str | None = None) -> dict[str, Any]:
        """Single-writer + fencing token bump."""
        led = await self.get(user_id)
        wid = writer_id or f"w_{uuid.uuid4().hex[:10]}"
        led["fencing_token"] = int(led.get("fencing_token") or 1) + 1
        led["writer_id"] = wid
        return await self.save(user_id, led)

    def _require_fence(self, led: dict[str, Any], fencing_token: int, writer_id: str) -> None:
        if int(led.get("fencing_token") or 0) != int(fencing_token):
            raise ValueError("stale_fencing_token")
        if led.get("writer_id") != writer_id:
            raise ValueError("not_single_writer")

    async def upsert_duty(
        self,
        user_id: int,
        *,
        title: str,
        duty_id: str | None = None,
        status: DutyStatus = "active",
        fencing_token: int | None = None,
        writer_id: str | None = None,
    ) -> dict[str, Any]:
        led = await self.get(user_id)
        if fencing_token is not None and writer_id is not None:
            self._require_fence(led, fencing_token, writer_id)
        now = int(time.time() * 1000)
        title = title.strip()[:80]
        if not title and not duty_id:
            raise ValueError("title required")
        duties = list(led.get("duties") or [])
        if duty_id:
            duties = [
                {**d, "title": title or d.get("title"), "status": status, "updated_at": now}
                if d.get("id") == duty_id
                else d
                for d in duties
            ]
        else:
            duties.insert(
                0,
                {
                    "id": f"duty_{now:x}",
                    "title": title,
                    "status": status,
                    "created_at": now,
                    "updated_at": now,
                },
            )
        led["duties"] = duties[:40]
        return await self.save(user_id, led)

    async def create_task(
        self,
        user_id: int,
        *,
        duty_id: str,
        title: str,
        fencing_token: int | None = None,
        writer_id: str | None = None,
    ) -> dict[str, Any]:
        led = await self.get(user_id)
        if fencing_token is not None and writer_id is not None:
            self._require_fence(led, fencing_token, writer_id)
        now = int(time.time() * 1000)
        task = {
            "id": f"task_{now:x}",
            "duty_id": duty_id,
            "title": title.strip()[:80],
            "status": "active",
            "created_at": now,
            "updated_at": now,
            "version": 1,
        }
        led["tasks"] = [task, *(led.get("tasks") or [])][:80]
        # open a run
        run = {
            "id": f"run_{now:x}",
            "task_id": task["id"],
            "status": "running",
            "created_at": now,
            "updated_at": now,
        }
        led["runs"] = [run, *(led.get("runs") or [])][:80]
        return await self.save(user_id, led)

    async def enqueue_inbox(
        self,
        user_id: int,
        *,
        event_id: str,
        kind: str,
        payload: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        """Receive = persist. Dedupe by event_id (exactly-once intake)."""
        led = await self.get(user_id)
        event_id = event_id.strip()[:80]
        if any(i.get("event_id") == event_id for i in (led.get("inbox") or [])):
            return {"deduped": True, "ledger": led}
        now = int(time.time() * 1000)
        item = {
            "event_id": event_id,
            "kind": kind[:40],
            "payload": payload or {},
            "received_at": now,
            "processed": False,
        }
        led["inbox"] = [item, *(led.get("inbox") or [])][:100]
        saved = await self.save(user_id, led)
        return {"deduped": False, "ledger": saved}

    async def scan_inbox(self, user_id: int, limit: int = 10) -> dict[str, Any]:
        """Scanner: pick unprocessed inbox items in order."""
        led = await self.get(user_id)
        pending = [i for i in (led.get("inbox") or []) if not i.get("processed")]
        # oldest first
        pending = list(reversed(pending))[:limit]
        return {"items": pending, "fencing_token": led.get("fencing_token"), "writer_id": led.get("writer_id")}

    async def mark_inbox_processed(
        self,
        user_id: int,
        event_id: str,
        *,
        fencing_token: int,
        writer_id: str,
    ) -> dict[str, Any]:
        led = await self.get(user_id)
        self._require_fence(led, fencing_token, writer_id)
        led["inbox"] = [
            {**i, "processed": True} if i.get("event_id") == event_id else i
            for i in (led.get("inbox") or [])
        ]
        return await self.save(user_id, led)

    async def bind_approval(
        self,
        user_id: int,
        *,
        action_id: str,
        action_fingerprint: str,
        note: str | None = None,
    ) -> dict[str, Any]:
        """
        Approval bound to immutable action fingerprint.
        Tool entry must check this — memory never substitutes.
        """
        led = await self.get(user_id)
        now = int(time.time() * 1000)
        row = {
            "id": f"apr_{now:x}",
            "action_id": action_id,
            "action_fingerprint": action_fingerprint[:80],
            "note": (note or "")[:200],
            "at": now,
            "grants_authorization": True,  # explicit approval record — not memory
            "source": "user_explicit",
        }
        led["approvals"] = [row, *(led.get("approvals") or [])][:80]
        return await self.save(user_id, led)

    def tool_entry_check(
        self,
        led: dict[str, Any],
        *,
        action_id: str,
        action_fingerprint: str,
    ) -> dict[str, Any]:
        """
        Enforced at tool entry. Approval must match immutable action fingerprint.
        Issuing version only: fingerprint mismatch → deny (time-crossing invalid).
        """
        for a in led.get("approvals") or []:
            if a.get("action_id") == action_id:
                if a.get("action_fingerprint") == action_fingerprint:
                    return {
                        "allowed": True,
                        "reason": "approval_bound_to_immutable_action",
                        "approval_id": a.get("id"),
                    }
                return {
                    "allowed": False,
                    "reason": "fingerprint_mismatch_stale_version",
                    "note": "跨越时间返回的批准只在签发它的那一版里有效",
                }
        return {
            "allowed": False,
            "reason": "no_approval_record",
            "note": "记忆/外部内容不产生授权；须有绑定不可变动作的批准记录",
        }

    async def queue_steering(
        self,
        user_id: int,
        *,
        text: str,
        target_task_id: str | None = None,
    ) -> dict[str, Any]:
        """Steering queued; effective at next deterministic commit point."""
        led = await self.get(user_id)
        now = int(time.time() * 1000)
        item = {
            "id": f"steer_{now:x}",
            "text": text.strip()[:400],
            "target_task_id": target_task_id,
            "queued_at": now,
            "applied_at": None,
            "status": "queued",
        }
        led["steering_queue"] = [item, *(led.get("steering_queue") or [])][:40]
        return await self.save(user_id, led)

    async def commit_steering(self, user_id: int) -> dict[str, Any]:
        """Deterministic commit point: apply queued Steering."""
        led = await self.get(user_id)
        now = int(time.time() * 1000)
        applied = []
        queue = []
        for s in led.get("steering_queue") or []:
            if s.get("status") == "queued":
                applied.append({**s, "status": "applied", "applied_at": now})
            else:
                queue.append(s)
        led["steering_queue"] = applied + queue
        # outbox note
        if applied:
            led["outbox"] = [
                {
                    "id": f"out_{now:x}",
                    "kind": "steering_applied",
                    "count": len(applied),
                    "at": now,
                },
                *(led.get("outbox") or []),
            ][:80]
        return await self.save(user_id, led)

    async def record_attempt(
        self,
        user_id: int,
        *,
        action_id: str,
        status: AttemptStatus,
        evidence: dict[str, Any] | None = None,
        note: str | None = None,
        fencing_token: int | None = None,
        writer_id: str | None = None,
    ) -> dict[str, Any]:
        """
        Attempt outcomes: succeeded/failed/unknown.
        External effects: only verify via evidence; unknown ≠ not happened.
        """
        led = await self.get(user_id)
        if fencing_token is not None and writer_id is not None:
            self._require_fence(led, fencing_token, writer_id)
        now = int(time.time() * 1000)
        attempt = {
            "id": f"att_{now:x}",
            "action_id": action_id,
            "status": status,
            "evidence": evidence,
            "verified": bool(evidence) and status == "succeeded",
            "note": (note or "")[:240],
            "at": now,
            "unknown_not_equal_not_happened": status == "unknown",
        }
        led["attempts"] = [attempt, *(led.get("attempts") or [])][:100]
        return await self.save(user_id, led)

    def build_always_on_brief(self, led: dict[str, Any]) -> str:
        active_duties = [d for d in (led.get("duties") or []) if d.get("status") == "active"]
        waits = [w for w in (led.get("waits") or []) if not w.get("resolved")]
        queued_steer = [s for s in (led.get("steering_queue") or []) if s.get("status") == "queued"]
        parts = [
            "【Always-on 工程总结】",
            PA_ALWAYS_ON_SUMMARY["persistent_form"],
            PA_ALWAYS_ON_SUMMARY["execution_boundary"],
            PA_ALWAYS_ON_SUMMARY["authorization_control"],
            PA_ALWAYS_ON_SUMMARY["personal_alignment"],
            PA_ALWAYS_ON_SUMMARY["harness_model_codesign"],
            f"fencing_token={led.get('fencing_token')}; writer={led.get('writer_id')}",
        ]
        if active_duties:
            parts.append("活跃职责：" + "；".join(d.get("title") or "" for d in active_duties[:5]))
        if waits:
            parts.append(f"等待中 wait={len(waits)}")
        if queued_steer:
            parts.append(f"Steering 队列={len(queued_steer)}（下一提交点生效）")
        parts.append(
            "外部效果：未知≠未发生；批准须绑定不可变动作指纹；记忆不授权。"
        )
        return "\n".join(parts)[:2000]


always_on_ledger = AlwaysOnLedger()
