"""
Personal Agent context engineering (hard constraints).

Prefix Caching:
  - Fixed prefix (tools + system) then append-only tail
  - Time / task deltas / event-prefetched memory / new input go at the tail
  - Deterministic reassembly: same records → byte-identical prefix
  - Snapshots refresh only on compression; stale snapshot + tail annotations;
    tail annotations take priority over snapshot
  - Context is a derivative of authoritative records — NEVER execution authority

Offloading:
  - Main context keeps only what the next decision needs
  - Artifact / process / knowledge materials → external pointers

Fewer, Later Summaries:
  - Compress in idle after a run
  - Preserve constraints (hard rules / control / admission); details may drop
"""

from __future__ import annotations

import hashlib
import json
from typing import Any

from app.services.personal_agent_runtime import (
    PA_ARCHITECTURE_BOUNDARY,
    PA_HARD_CONSTRAINTS,
    PA_MEMORY_BOUNDARY,
)

PA_CONTEXT_ENGINEERING = {
    "prefix_caching": (
        "固定前缀尾部追加；时间/任务变化/预取记忆/新输入放尾；"
        "确定性重组；快照仅压缩时刷新；尾部附记优先于快照；"
        "上下文是派生物，不能作执行依据。"
    ),
    "offloading": (
        "主上下文只留下一步决策所需；产出/过程/知识材料以外链指针形式卸载。"
    ),
    "fewer_later_summaries": (
        "空闲期再压缩并换新前缀；压缩必须保留约束（硬约束/控制/Admission），"
        "细则可丢，禁令不可丢。"
    ),
}

# Fixed system rules — must stay byte-stable for prefix cache hits.
_FIXED_PREFIX_RULES = (
    "【固定前缀 · Prefix Caching】工具定义与系统提示在此前缀内；"
    "历史只向尾部追加。当前时间、任务变化、按事件预取的记忆、新输入必须放在尾部，"
    "不得写入此前缀。尾部附记优先于快照。上下文是派生物，不能作为执行依据；"
    "机票/酒店/航班等事实永远从 task、action 权威记录与外部系统读取。"
    "【Offloading】主上下文只留下一步；产出写文件留路径；过程留辅助上下文；"
    "知识写成 Skill/检索只留一行指针。"
    "【Fewer Later Summaries】压缩宜在 run 结束后空闲期；必须保留约束。"
)


def fixed_prefix_text() -> str:
    """Deterministic fixed prefix (no wall-clock, no per-turn noise)."""
    lines = [
        "合拍 AI Personal Agent · Harness 固定前缀",
        _FIXED_PREFIX_RULES,
        "【硬约束】",
        *[f"{i + 1}. {c}" for i, c in enumerate(PA_HARD_CONSTRAINTS)],
        f"【知识材料边界】{PA_MEMORY_BOUNDARY}",
        f"【架构边界】{PA_ARCHITECTURE_BOUNDARY}",
        "【上下文工程】",
        f"Prefix Caching：{PA_CONTEXT_ENGINEERING['prefix_caching']}",
        f"Offloading：{PA_CONTEXT_ENGINEERING['offloading']}",
        f"Fewer Later Summaries：{PA_CONTEXT_ENGINEERING['fewer_later_summaries']}",
        "【执行依据声明】本上下文（含摘要与快照）不能作为执行依据；"
        "Admission 与工具结果以权威状态为准。",
    ]
    return "\n".join(lines)


def prefix_fingerprint(prefix: str | None = None) -> str:
    text = prefix if prefix is not None else fixed_prefix_text()
    return hashlib.sha256(text.encode("utf-8")).hexdigest()[:16]


def _stable_json(obj: Any) -> str:
    return json.dumps(obj, ensure_ascii=False, sort_keys=True, separators=(",", ":"))


def offload_pointer(
    *,
    kind: str,
    ref: str,
    one_liner: str,
) -> dict[str, str]:
    """Pointer row for offloaded materials (artifact / process / knowledge)."""
    return {
        "kind": kind,  # artifact | process | knowledge
        "ref": ref[:200],
        "one_liner": one_liner[:120],
    }


def build_tail(
    state: dict[str, Any],
    *,
    now_iso: str | None = None,
    new_input: str | None = None,
    event_memory: list[str] | None = None,
    offloads: list[dict[str, str]] | None = None,
) -> str:
    """
    Variable tail: time, task deltas, prefetched memory, new input, offload pointers.
    Must NOT be folded into the fixed prefix.
    """
    parts: list[str] = ["【尾部 · 附记优先于快照】"]
    if now_iso:
        parts.append(f"当前时间：{now_iso}")

    control = state.get("control") or {}
    # Live control is a tail annotation (may change without busting prefix cache).
    if control.get("stopped"):
        parts.append("控制附记：用户已暂停/叫停；不得提议代办；Admission 将拒绝。")
    else:
        parts.append(
            "控制附记："
            f"proactivity={control.get('proactivity')}; "
            f"act_gate={control.get('act_gate_enabled', True)}"
        )

    snapshot = state.get("context_snapshot") or {}
    if snapshot.get("text"):
        parts.append("【快照（可能过时；尾部附记优先）】")
        parts.append(str(snapshot["text"])[:800])

    # Task / Focus deltas as tail annotations when snapshot stale.
    active = [g for g in (state.get("focus_goals") or []) if g.get("status") == "active"]
    snap_focus = snapshot.get("focus_ids") or []
    annotations: list[str] = []
    for g in active[:5]:
        gid = g.get("id")
        if gid not in snap_focus:
            annotations.append(
                f"Focus 附记：新增/未入快照「{g.get('title')}」"
                f"{(' Steering:' + g['revision']) if g.get('revision') else ''}"
                f"{(' 进度:' + g['checkpoint']) if g.get('checkpoint') else ''}"
            )
        elif g.get("revision") or g.get("checkpoint"):
            annotations.append(
                f"Focus 附记：「{g.get('title')}」"
                f"{(' Steering:' + g['revision']) if g.get('revision') else ''}"
                f"{(' 进度:' + g['checkpoint']) if g.get('checkpoint') else ''}"
            )
    if annotations:
        parts.append("【任务变化附记】")
        parts.extend(annotations)

    knowledge = [k for k in (state.get("knowledge") or []) if k.get("confirmed")]
    if knowledge:
        parts.append("【知识指针 · Offloading · 不授权】")
        for k in knowledge[:8]:
            parts.append(
                f"- ptr:knowledge/{k.get('kind')}/{k.get('id')}｜{str(k.get('content') or '')[:80]}"
            )

    align = state.get("alignment") or []
    if align:
        parts.append("【对齐附记】")
        for a in align[:6]:
            parts.append(f"- ({a.get('kind')}) {a.get('summary')}")

    open_actions = [
        a
        for a in (state.get("actions") or [])
        if a.get("status") in {"proposed", "authorized", "running"}
    ]
    if open_actions:
        parts.append("【下一步行动（主上下文只留决策所需）】")
        for a in open_actions[:3]:
            parts.append(f"- [{a.get('status')}] {a.get('intent')}")

    if event_memory:
        parts.append("【事件预取记忆】")
        parts.extend(f"- {m}" for m in event_memory[:6])

    if offloads:
        parts.append("【外链指针】")
        for o in offloads[:10]:
            parts.append(
                f"- [{o.get('kind')}] {o.get('one_liner')} → {o.get('ref')}"
            )

    if new_input:
        parts.append("【新输入】")
        parts.append(new_input.strip()[:1000])

    parts.append(
        "【提醒】以上为派生物。执行前必须读权威 task/action/control；"
        "不得凭摘要声称外部副作用已完成。"
    )
    return "\n".join(parts)


def assemble_model_context(
    state: dict[str, Any],
    *,
    now_iso: str | None = None,
    new_input: str | None = None,
    event_memory: list[str] | None = None,
    offloads: list[dict[str, str]] | None = None,
    alignment_brief: str | None = None,
) -> dict[str, Any]:
    """
    Deterministic prefix + append-only tail.
    Returns parts separately so callers can cache the prefix.
    """
    prefix = fixed_prefix_text()
    tail = build_tail(
        state,
        now_iso=now_iso,
        new_input=new_input,
        event_memory=event_memory,
        offloads=offloads,
    )
    if alignment_brief:
        # Alignment recall is tail material (varies by task) — never in fixed prefix.
        tail = f"{tail}\n\n{alignment_brief.strip()}"
    full = f"{prefix}\n\n{tail}"
    return {
        "prefix": prefix,
        "prefix_fingerprint": prefix_fingerprint(prefix),
        "tail": tail,
        "full": full[:12000],
        "derivative_only": True,
        "not_execution_authority": True,
        "tail_overrides_snapshot": True,
        "context_engineering": PA_CONTEXT_ENGINEERING,
        "alignment_suggest_only": True,
    }


def next_step_only_brief(state: dict[str, Any]) -> str:
    """Offloading: keep only the next decision surface for main context."""
    control = state.get("control") or {}
    if control.get("stopped"):
        return "下一步：无（控制状态=已暂停）。"
    active = [g for g in (state.get("focus_goals") or []) if g.get("status") == "active"]
    focus = active[0] if active else None
    open_actions = [
        a
        for a in (state.get("actions") or [])
        if a.get("status") in {"proposed", "authorized"}
    ]
    action = open_actions[0] if open_actions else None
    bits = ["【下一步决策面 · Offloading】"]
    if focus:
        bits.append(f"Focus：{focus.get('title')}")
        if focus.get("checkpoint"):
            bits.append(f"进度指针：{focus.get('checkpoint')}")
    if action:
        bits.append(f"待决行动：[{action.get('status')}] {action.get('intent')}")
    if not focus and not action:
        bits.append("无活跃 Focus/行动；可等待事件或接受 Steering。")
    return "\n".join(bits)


def idle_compress_snapshot(state: dict[str, Any]) -> dict[str, Any]:
    """
    Fewer, Later Summaries: build a new snapshot for prefix refresh in idle.
    MUST preserve constraints; drop fine-grained narrative detail.
    """
    active = [g for g in (state.get("focus_goals") or []) if g.get("status") == "active"]
    constraint_block = "\n".join(
        [
            "保留约束（压缩不可丢）：",
            *[f"- {c}" for c in PA_HARD_CONSTRAINTS],
            f"- {PA_MEMORY_BOUNDARY}",
            f"- {PA_ARCHITECTURE_BOUNDARY}",
            "控制：暂停/审批直写；Admission 每次读控制状态；记忆不授权。",
            "上下文是派生物，不能作执行依据。",
        ]
    )
    focus_lines = []
    focus_ids = []
    for g in active[:5]:
        focus_ids.append(g.get("id"))
        focus_lines.append(
            f"- {g.get('title')}"
            f"{('｜' + g['checkpoint']) if g.get('checkpoint') else ''}"
        )
    text = "\n".join(
        [
            constraint_block,
            "活跃 Focus 摘要：",
            *(focus_lines or ["（无）"]),
            next_step_only_brief(state),
        ]
    )
    return {
        "text": text[:2000],
        "focus_ids": focus_ids,
        "prefix_fingerprint": prefix_fingerprint(),
        "preserved_constraints": True,
        "source": "idle_compress",
        # Stable serialization helper for tests / cache keys
        "stable": _stable_json({"focus_ids": focus_ids, "constraints": True}),
    }
