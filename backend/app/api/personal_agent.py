"""
Personal Agent API — server-authoritative control & lifecycle.

Architectural hard boundary:
  Client → input / display / approvals only
  Server → authoritative state + Router + Harness + Admission

Pause/approve write control state directly (no model).
Admission re-reads control state on every check.
"""

from __future__ import annotations

from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app.api.deps import get_current_user
from app.services.personal_agent_alignment import (
    PA_ALIGNMENT_LOOP,
    personal_alignment_service,
)
from app.services.personal_agent_always_on import (
    PA_ALWAYS_ON_SUMMARY,
    PA_DURABLE_BOUNDARIES,
    PA_MODEL_TIED_RULES_EXAMPLE,
    always_on_ledger,
)
from app.services.personal_agent_bot_status import personal_agent_bot_status
from app.services.personal_agent_context import PA_CONTEXT_ENGINEERING
from app.services.personal_agent_runtime import (
    PA_ARCHITECTURE_BOUNDARY,
    PA_HARD_CONSTRAINTS,
    PA_MEMORY_BOUNDARY,
    personal_agent_runtime,
)
from app.utils.logging import get_logger

router = APIRouter(prefix="/personal-agent", tags=["personal-agent"])
logger = get_logger(__name__)


class ControlBody(BaseModel):
    command: Literal["pause", "resume", "approve_action", "stop_action", "stop_all"]
    action_id: str | None = None
    note: str | None = Field(default=None, max_length=240)


class ProactivityBody(BaseModel):
    level: Literal["off", "remind", "suggest", "act"]
    act_gate_enabled: bool | None = None


class FocusBody(BaseModel):
    title: str = Field(default="", max_length=80)
    detail: str | None = Field(default=None, max_length=400)
    focus_id: str | None = None
    revision: str | None = Field(default=None, max_length=200)
    status: Literal["active", "paused", "done"] | None = None


class KnowledgeBody(BaseModel):
    kind: Literal["preference", "situational", "skill"]
    content: str = Field(min_length=1, max_length=400)
    knowledge_id: str | None = None
    confirmed: bool = True


class EventBody(BaseModel):
    event_id: str = Field(min_length=1, max_length=80)
    source: str = Field(min_length=1, max_length=40)
    kind: str = Field(min_length=1, max_length=40)
    payload: dict[str, Any] | None = None
    focus_id: str | None = None
    checkpoint: str | None = Field(default=None, max_length=400)


class ProposeActionBody(BaseModel):
    intent: str = Field(min_length=1, max_length=240)
    idempotency_key: str = Field(min_length=1, max_length=80)
    focus_id: str | None = None
    connector: str = Field(default="companion", max_length=40)


class ToolResultBody(BaseModel):
    action_id: str
    result_note: str = Field(min_length=1, max_length=400)
    evidence: dict[str, Any] | None = None
    success: bool = True


class OffloadBody(BaseModel):
    kind: Literal["artifact", "process", "knowledge"]
    ref: str = Field(min_length=1, max_length=200)
    one_liner: str = Field(min_length=1, max_length=120)


class AssembleBody(BaseModel):
    new_input: str | None = Field(default=None, max_length=2000)
    now_iso: str | None = Field(default=None, max_length=40)
    event_memory: list[str] | None = None


class AlignSignalBody(BaseModel):
    kind: Literal["self_report", "correction", "choice", "environment", "outcome"]
    content: str = Field(min_length=1, max_length=400)
    source_ref: str | None = Field(default=None, max_length=200)
    scope: Literal["run", "task", "project", "principal", "global"] = "run"
    explicit_confirm: bool = False
    choice_count: int = 0
    third_party_imperative: bool = False
    user_stance: bool = False
    supersedes: str | None = None


class AlignRepairBody(BaseModel):
    diagnosis: Literal["state_missing", "record_stale", "preference_misunderstood"]
    record_id: str | None = None
    correction_content: str | None = Field(default=None, max_length=400)


class AlignRecallBody(BaseModel):
    task_id: str | None = None
    event_type: str | None = None
    focus_id: str | None = None
    limit: int = Field(default=8, ge=1, le=20)


@router.get("/meta")
async def personal_agent_meta() -> dict[str, Any]:
    """Public product/architecture boundaries (no auth)."""
    return {
        "hard_constraints": PA_HARD_CONSTRAINTS,
        "memory_boundary": PA_MEMORY_BOUNDARY,
        "architecture_boundary": PA_ARCHITECTURE_BOUNDARY,
        "context_engineering": PA_CONTEXT_ENGINEERING,
        "alignment_loop": PA_ALIGNMENT_LOOP,
        "always_on": PA_ALWAYS_ON_SUMMARY,
        "durable_boundaries": PA_DURABLE_BOUNDARIES,
        "model_tied_rules_example": PA_MODEL_TIED_RULES_EXAMPLE,
        "client_role": "input_display_approvals_only",
        "server_roles": ["authoritative_state", "router", "harness", "admission"],
        "tool_policy": "prefer_connector_then_tool_computer",
        "control_policy": "pause_and_approve_write_control_state_bypass_model",
        "context_policy": "prefix_caching_offloading_fewer_later_summaries",
        "alignment_policy": "updater_committer_suggest_only_no_authorize",
        "always_on_policy": "duty_task_run_action_attempt_wait_fencing",
    }


@router.get("/state")
async def get_state(
    current_user_id: Annotated[int, Depends(get_current_user)],
) -> dict[str, Any]:
    state = await personal_agent_runtime.get_state(current_user_id)
    align_store = await personal_alignment_service.get_store(current_user_id)
    align_brief = personal_alignment_service.build_alignment_brief(align_store)
    parts = personal_agent_runtime.build_harness_parts(
        state, alignment_brief=align_brief
    )
    return {
        "state": state,
        "alignment": align_store,
        "harness_context": parts["full"],
        "harness_prefix": parts["prefix"],
        "harness_tail": parts["tail"],
        "prefix_fingerprint": parts["prefix_fingerprint"],
        "derivative_only": True,
        "not_execution_authority": True,
        "architecture_boundary": PA_ARCHITECTURE_BOUNDARY,
        "memory_boundary": PA_MEMORY_BOUNDARY,
        "context_engineering": PA_CONTEXT_ENGINEERING,
        "alignment_loop": PA_ALIGNMENT_LOOP,
    }


@router.post("/control")
async def post_control(
    body: ControlBody,
    current_user_id: Annotated[int, Depends(get_current_user)],
) -> dict[str, Any]:
    """Direct control-state write — never routed through the model."""
    try:
        state = await personal_agent_runtime.apply_control(
            current_user_id,
            command=body.command,
            action_id=body.action_id,
            note=body.note,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail={"code": "PA_CONTROL_INVALID", "message": str(exc)},
        ) from exc
    return {"state": state, "via_model": False}


@router.post("/proactivity")
async def post_proactivity(
    body: ProactivityBody,
    current_user_id: Annotated[int, Depends(get_current_user)],
) -> dict[str, Any]:
    state = await personal_agent_runtime.set_proactivity(
        current_user_id,
        body.level,
        act_gate_enabled=body.act_gate_enabled,
    )
    return {"state": state, "via_model": False}


@router.post("/focus")
async def post_focus(
    body: FocusBody,
    current_user_id: Annotated[int, Depends(get_current_user)],
) -> dict[str, Any]:
    try:
        state = await personal_agent_runtime.upsert_focus(
            current_user_id,
            title=body.title,
            detail=body.detail,
            focus_id=body.focus_id,
            revision=body.revision,
            status=body.status,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail={"code": "PA_FOCUS_INVALID", "message": str(exc)},
        ) from exc
    return {"state": state}


@router.post("/knowledge")
async def post_knowledge(
    body: KnowledgeBody,
    current_user_id: Annotated[int, Depends(get_current_user)],
) -> dict[str, Any]:
    try:
        state = await personal_agent_runtime.upsert_knowledge(
            current_user_id,
            kind=body.kind,
            content=body.content,
            knowledge_id=body.knowledge_id,
            confirmed=body.confirmed,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail={"code": "PA_KNOWLEDGE_INVALID", "message": str(exc)},
        ) from exc
    return {"state": state, "grants_authorization": False}


@router.delete("/knowledge/{knowledge_id}")
async def delete_knowledge(
    knowledge_id: str,
    current_user_id: Annotated[int, Depends(get_current_user)],
) -> dict[str, Any]:
    state = await personal_agent_runtime.remove_knowledge(current_user_id, knowledge_id)
    return {"state": state}


@router.post("/events")
async def post_event(
    body: EventBody,
    current_user_id: Annotated[int, Depends(get_current_user)],
) -> dict[str, Any]:
    """Router entry: validate / dedupe / order."""
    try:
        result = await personal_agent_runtime.route_event(
            current_user_id,
            event_id=body.event_id,
            source=body.source,
            kind=body.kind,
            payload=body.payload,
            focus_id=body.focus_id,
            checkpoint=body.checkpoint,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail={"code": "PA_EVENT_INVALID", "message": str(exc)},
        ) from exc
    return result


@router.post("/actions/propose")
async def propose_action(
    body: ProposeActionBody,
    current_user_id: Annotated[int, Depends(get_current_user)],
) -> dict[str, Any]:
    """Harness proposes action into authoritative state (status=proposed)."""
    try:
        state = await personal_agent_runtime.propose_action_from_harness(
            current_user_id,
            intent=body.intent,
            idempotency_key=body.idempotency_key,
            focus_id=body.focus_id,
            connector=body.connector,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail={"code": "PA_ACTION_INVALID", "message": str(exc)},
        ) from exc
    return {"state": state}


@router.post("/actions/{action_id}/admit")
async def admit_action(
    action_id: str,
    current_user_id: Annotated[int, Depends(get_current_user)],
) -> dict[str, Any]:
    """Admission: always re-read control state."""
    return await personal_agent_runtime.admit_action(current_user_id, action_id)


@router.post("/actions/{action_id}/result")
async def action_result(
    action_id: str,
    body: ToolResultBody,
    current_user_id: Annotated[int, Depends(get_current_user)],
) -> dict[str, Any]:
    """Authoritative result first; evidence verifies external effect."""
    if body.action_id != action_id:
        raise HTTPException(
            status_code=400,
            detail={"code": "PA_ACTION_MISMATCH", "message": "action_id mismatch"},
        )
    state = await personal_agent_runtime.record_tool_result(
        current_user_id,
        action_id=action_id,
        result_note=body.result_note,
        evidence=body.evidence,
        success=body.success,
    )
    return {"state": state}


@router.post("/context/assemble")
async def assemble_context(
    body: AssembleBody,
    current_user_id: Annotated[int, Depends(get_current_user)],
) -> dict[str, Any]:
    """Harness assemble: fixed prefix + append-only tail (Prefix Caching)."""
    state = await personal_agent_runtime.get_state(current_user_id)
    parts = personal_agent_runtime.build_harness_parts(
        state,
        now_iso=body.now_iso,
        new_input=body.new_input,
        event_memory=body.event_memory,
    )
    return parts


@router.post("/context/offload")
async def post_offload(
    body: OffloadBody,
    current_user_id: Annotated[int, Depends(get_current_user)],
) -> dict[str, Any]:
    """Offloading: register external pointer; main context keeps one-liner only."""
    try:
        state = await personal_agent_runtime.register_offload(
            current_user_id,
            kind=body.kind,
            ref=body.ref,
            one_liner=body.one_liner,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail={"code": "PA_OFFLOAD_INVALID", "message": str(exc)},
        ) from exc
    return {"state": state}


@router.post("/context/idle-compress")
async def idle_compress(
    current_user_id: Annotated[int, Depends(get_current_user)],
) -> dict[str, Any]:
    """Fewer, Later Summaries — compress in idle; preserve constraints."""
    state = await personal_agent_runtime.idle_compress(current_user_id)
    return {
        "state": state,
        "preserved_constraints": True,
        "context_engineering": PA_CONTEXT_ENGINEERING,
    }


# ── Alignment loop §6 ───────────────────────────────────────────────────


@router.get("/alignment")
async def get_alignment(
    current_user_id: Annotated[int, Depends(get_current_user)],
) -> dict[str, Any]:
    store = await personal_alignment_service.get_store(current_user_id)
    return {
        "store": store,
        "brief": personal_alignment_service.build_alignment_brief(store),
        "metrics": personal_alignment_service.online_metrics(store),
        "offline_gates": personal_alignment_service.offline_gate_cases(),
        "loop": PA_ALIGNMENT_LOOP,
        "grants_authorization": False,
    }


@router.post("/alignment/signals")
async def post_alignment_signal(
    body: AlignSignalBody,
    current_user_id: Annotated[int, Depends(get_current_user)],
) -> dict[str, Any]:
    """§6.1–6.2: ingest signal → Updater candidate → Committer may land version."""
    try:
        result = await personal_alignment_service.ingest_signal(
            current_user_id,
            kind=body.kind,
            content=body.content,
            source_ref=body.source_ref,
            scope=body.scope,
            explicit_confirm=body.explicit_confirm,
            choice_count=body.choice_count,
            third_party_imperative=body.third_party_imperative,
            user_stance=body.user_stance,
            supersedes=body.supersedes,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail={"code": "PA_ALIGN_SIGNAL_INVALID", "message": str(exc)},
        ) from exc
    return result


@router.post("/alignment/pending/{candidate_id}/commit")
async def commit_alignment_candidate(
    candidate_id: str,
    current_user_id: Annotated[int, Depends(get_current_user)],
) -> dict[str, Any]:
    try:
        return await personal_alignment_service.commit_pending(
            current_user_id, candidate_id
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail={"code": "PA_ALIGN_COMMIT_INVALID", "message": str(exc)},
        ) from exc


@router.post("/alignment/pending/{candidate_id}/reject")
async def reject_alignment_candidate(
    candidate_id: str,
    current_user_id: Annotated[int, Depends(get_current_user)],
) -> dict[str, Any]:
    return await personal_alignment_service.reject_pending(current_user_id, candidate_id)


@router.post("/alignment/recall")
async def recall_alignment(
    body: AlignRecallBody,
    current_user_id: Annotated[int, Depends(get_current_user)],
) -> dict[str, Any]:
    """§6.4: task-scoped recall + evidence chain; suggest only."""
    store = await personal_alignment_service.get_store(current_user_id)
    return personal_alignment_service.recall(
        store,
        task_id=body.task_id,
        event_type=body.event_type,
        focus_id=body.focus_id,
        limit=body.limit,
    )


@router.post("/alignment/repair")
async def repair_alignment(
    body: AlignRepairBody,
    current_user_id: Annotated[int, Depends(get_current_user)],
) -> dict[str, Any]:
    """§6.5: diagnose then repair; lineage invalidates derivatives."""
    try:
        return await personal_alignment_service.diagnose_and_repair(
            current_user_id,
            diagnosis=body.diagnosis,
            record_id=body.record_id,
            correction_content=body.correction_content,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail={"code": "PA_ALIGN_REPAIR_INVALID", "message": str(exc)},
        ) from exc


# ── Always-on ledger ────────────────────────────────────────────────────


class DutyBody(BaseModel):
    title: str = Field(default="", max_length=80)
    duty_id: str | None = None
    status: Literal["active", "paused", "done"] = "active"


class TaskBody(BaseModel):
    duty_id: str
    title: str = Field(min_length=1, max_length=80)


class InboxBody(BaseModel):
    event_id: str = Field(min_length=1, max_length=80)
    kind: str = Field(min_length=1, max_length=40)
    payload: dict[str, Any] | None = None


class ApprovalBody(BaseModel):
    action_id: str
    action_fingerprint: str = Field(min_length=1, max_length=80)
    note: str | None = Field(default=None, max_length=200)


class ToolCheckBody(BaseModel):
    action_id: str
    action_fingerprint: str = Field(min_length=1, max_length=80)


class SteeringBody(BaseModel):
    text: str = Field(min_length=1, max_length=400)
    target_task_id: str | None = None


class AttemptBody(BaseModel):
    action_id: str
    status: Literal["started", "succeeded", "failed", "unknown"]
    evidence: dict[str, Any] | None = None
    note: str | None = Field(default=None, max_length=240)


@router.get("/always-on")
async def get_always_on(
    current_user_id: Annotated[int, Depends(get_current_user)],
) -> dict[str, Any]:
    led = await always_on_ledger.get(current_user_id)
    return {
        "ledger": led,
        "brief": always_on_ledger.build_always_on_brief(led),
        "summary": PA_ALWAYS_ON_SUMMARY,
        "durable_boundaries": PA_DURABLE_BOUNDARIES,
    }


@router.post("/always-on/writer")
async def acquire_writer(
    current_user_id: Annotated[int, Depends(get_current_user)],
) -> dict[str, Any]:
    led = await always_on_ledger.acquire_writer(current_user_id)
    return {
        "ledger": led,
        "fencing_token": led.get("fencing_token"),
        "writer_id": led.get("writer_id"),
    }


@router.post("/always-on/duties")
async def post_duty(
    body: DutyBody,
    current_user_id: Annotated[int, Depends(get_current_user)],
) -> dict[str, Any]:
    try:
        led = await always_on_ledger.upsert_duty(
            current_user_id,
            title=body.title,
            duty_id=body.duty_id,
            status=body.status,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail={"code": "PA_DUTY_INVALID", "message": str(exc)},
        ) from exc
    return {"ledger": led}


@router.post("/always-on/tasks")
async def post_task(
    body: TaskBody,
    current_user_id: Annotated[int, Depends(get_current_user)],
) -> dict[str, Any]:
    led = await always_on_ledger.create_task(
        current_user_id, duty_id=body.duty_id, title=body.title
    )
    return {"ledger": led}


@router.post("/always-on/inbox")
async def post_inbox(
    body: InboxBody,
    current_user_id: Annotated[int, Depends(get_current_user)],
) -> dict[str, Any]:
    """Receive = persist; dedupe by event_id."""
    return await always_on_ledger.enqueue_inbox(
        current_user_id,
        event_id=body.event_id,
        kind=body.kind,
        payload=body.payload,
    )


@router.get("/always-on/inbox/scan")
async def scan_inbox(
    current_user_id: Annotated[int, Depends(get_current_user)],
) -> dict[str, Any]:
    return await always_on_ledger.scan_inbox(current_user_id)


@router.post("/always-on/approvals")
async def post_approval(
    body: ApprovalBody,
    current_user_id: Annotated[int, Depends(get_current_user)],
) -> dict[str, Any]:
    """Bind approval to immutable action fingerprint — tool entry enforces."""
    led = await always_on_ledger.bind_approval(
        current_user_id,
        action_id=body.action_id,
        action_fingerprint=body.action_fingerprint,
        note=body.note,
    )
    return {"ledger": led}


@router.post("/always-on/tool-check")
async def tool_check(
    body: ToolCheckBody,
    current_user_id: Annotated[int, Depends(get_current_user)],
) -> dict[str, Any]:
    led = await always_on_ledger.get(current_user_id)
    return always_on_ledger.tool_entry_check(
        led,
        action_id=body.action_id,
        action_fingerprint=body.action_fingerprint,
    )


@router.post("/always-on/steering")
async def post_steering(
    body: SteeringBody,
    current_user_id: Annotated[int, Depends(get_current_user)],
) -> dict[str, Any]:
    led = await always_on_ledger.queue_steering(
        current_user_id, text=body.text, target_task_id=body.target_task_id
    )
    return {"ledger": led, "effective_at": "next_commit_point"}


@router.post("/always-on/steering/commit")
async def commit_steering(
    current_user_id: Annotated[int, Depends(get_current_user)],
) -> dict[str, Any]:
    led = await always_on_ledger.commit_steering(current_user_id)
    return {"ledger": led}


@router.post("/always-on/attempts")
async def post_attempt(
    body: AttemptBody,
    current_user_id: Annotated[int, Depends(get_current_user)],
) -> dict[str, Any]:
    led = await always_on_ledger.record_attempt(
        current_user_id,
        action_id=body.action_id,
        status=body.status,
        evidence=body.evidence,
        note=body.note,
    )
    return {"ledger": led, "unknown_not_equal_not_happened": body.status == "unknown"}


# ── Bot-list attention dots (red unread / yellow seen-unreplied) ─────────


class BotProactiveBody(BaseModel):
    bot_id: str = Field(min_length=1, max_length=64)
    preview: str | None = Field(default=None, max_length=200)
    event_kind: str = Field(default="proactive", max_length=40)
    event_id: str | None = Field(default=None, max_length=80)
    force: bool = False


class BotStatusActionBody(BaseModel):
    bot_id: str = Field(min_length=1, max_length=64)
    dismiss: bool = False


class BotStatusEnsureDemoBody(BaseModel):
    preview: str | None = Field(default=None, max_length=200)


@router.get("/bot-status")
async def get_bot_status(
    current_user_id: Annotated[int, Depends(get_current_user)],
) -> dict[str, Any]:
    """List per-bot attention dots. Does not change match status."""
    return await personal_agent_bot_status.list_status(current_user_id)


@router.post("/bot-status/proactive")
async def post_bot_proactive(
    body: BotProactiveBody,
    current_user_id: Annotated[int, Depends(get_current_user)],
) -> dict[str, Any]:
    """Push a proactive / system message onto a bot row (sets red)."""
    try:
        return await personal_agent_bot_status.push_proactive(
            current_user_id,
            bot_id=body.bot_id,
            preview=body.preview,
            event_kind=body.event_kind,
            event_id=body.event_id,
            force=body.force,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail={"code": "PA_BOT_STATUS_INVALID", "message": str(exc)},
        ) from exc


@router.post("/bot-status/seen")
async def post_bot_seen(
    body: BotStatusActionBody,
    current_user_id: Annotated[int, Depends(get_current_user)],
) -> dict[str, Any]:
    """Mark bot opened/read: red → yellow when feedback still pending."""
    try:
        return await personal_agent_bot_status.mark_seen(
            current_user_id, bot_id=body.bot_id
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail={"code": "PA_BOT_STATUS_INVALID", "message": str(exc)},
        ) from exc


@router.post("/bot-status/replied")
async def post_bot_replied(
    body: BotStatusActionBody,
    current_user_id: Annotated[int, Depends(get_current_user)],
) -> dict[str, Any]:
    """User reply or dismiss pending feedback → clear yellow."""
    try:
        return await personal_agent_bot_status.mark_replied(
            current_user_id, bot_id=body.bot_id, dismiss=body.dismiss
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail={"code": "PA_BOT_STATUS_INVALID", "message": str(exc)},
        ) from exc


@router.post("/bot-status/ensure-demo")
async def post_bot_ensure_demo(
    body: BotStatusEnsureDemoBody,
    current_user_id: Annotated[int, Depends(get_current_user)],
) -> dict[str, Any]:
    """Demo interest ping into 合拍 bot (match/recommend). No status transition."""
    return await personal_agent_bot_status.ensure_demo_match_interest(
        current_user_id, preview=body.preview
    )
