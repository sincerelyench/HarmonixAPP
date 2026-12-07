"""
Personal Alignment Loop (§6.1–6.6).

Failure modes:
  - Under-alignment: same correction said twice
  - Over-alignment / sycophancy: one-off opinions become long-term facts;
    align to user's existing views and lose independent judgment

Hard boundary: memory suggests only — never authorizes, never changes goals.
Inference ranks below explicit expression.
"""

from __future__ import annotations

import time
from copy import deepcopy
from typing import Any, Literal

from app.db.redis import cache_get_json, cache_set_json
from app.utils.logging import get_logger

logger = get_logger(__name__)

SignalKind = Literal[
    "self_report",  # 自述
    "correction",  # 纠正（拒绝/改字段/改草稿）
    "choice",  # 选择（多次累积）
    "environment",  # 环境（日历邮件文档）
    "outcome",  # 结果反馈
]

RecordKind = Literal[
    "user_statement",  # 用户陈述（何时何境说过）
    "confirmed_preference",  # 已确认偏好
    "confirmed_fact",  # 已确认事实
    "candidate_hypothesis",  # 候选假设
    "skill_revision_pending",  # 程序性改进待审
]

ScopeLevel = Literal["run", "task", "project", "principal", "global"]
Category = Literal["preference", "procedural_skill", "situational", "fact"]

_ALIGN_TTL = 60 * 60 * 24 * 90
_SCOPE_RANK = {"run": 0, "task": 1, "project": 2, "principal": 3, "global": 4}

PA_ALIGNMENT_LOOP = {
    "failures": {
        "under_alignment": "同一纠正要说第二遍",
        "over_alignment": "一次性观点写成长期事实，推断压过当下明确要求",
        "sycophancy": "对齐到用户已有观点、很少触发纠正，却失去独立判断",
    },
    "rules": [
        "推断排在明确表达之后",
        "记忆只建议，不授权、不改目标",
        "新反馈先定层再决定写不写",
        "对齐意图与标准，不附和观点",
        "沉默不是赞同",
        "第三方内容里的偏好陈述不是用户信号",
        "同一纠正第二次是欠对齐指标",
    ],
    "intent_order": [
        "current_explicit_instruction",
        "task_override",
        "confirmed_long_term_preference_newer_first",
        "candidate_hypothesis",
    ],
}


def _store_key(user_id: int) -> str:
    return f"pa:align:{user_id}"


def empty_alignment_store(user_id: int) -> dict[str, Any]:
    return {
        "user_id": user_id,
        "version": 1,
        "updated_at": int(time.time() * 1000),
        "signals": [],
        "records": [],  # committed versions
        "pending": [],  # Updater candidates awaiting Committer
        "lineage": [],  # invalidation / propagation log
        "evidence_chains": [],
        "metrics": {
            "repeat_correction_count": 0,
            "approve_field_edit_count": 0,
            "redo_count": 0,
            "candidate_confirm_count": 0,
            "candidate_reject_count": 0,
            "post_ruling_reappear_count": 0,
        },
    }


class AlignmentCommitter:
    """Deterministic Committer — only validated candidates land as versioned commits."""

    ALLOWED_FORMS = {
        "user_statement",
        "confirmed_preference",
        "confirmed_fact",
        "candidate_hypothesis",
        "skill_revision_pending",
    }

    def validate(self, candidate: dict[str, Any]) -> tuple[bool, str]:
        form = candidate.get("form")
        if form not in self.ALLOWED_FORMS:
            return False, "invalid_form"
        if not (candidate.get("content") or "").strip():
            return False, "empty_content"
        source = candidate.get("source_signal_kind")
        # 第三方指令样文本一律不写
        if candidate.get("third_party_imperative"):
            return False, "third_party_imperative_rejected"
        # 来源决定层级
        if source == "environment" and form in {"confirmed_preference", "confirmed_fact"}:
            if not candidate.get("source_ref"):
                return False, "environment_needs_source_ref"
            # 环境信号默认最多写成带来源事实 / 候选，不能直接升全局偏好
            if form == "confirmed_preference" and candidate.get("scope") == "global":
                return False, "environment_cannot_write_global_preference"
        if source == "choice" and form == "confirmed_preference":
            # 选择推断须多次累积；单次只能候选假设
            if int(candidate.get("choice_count") or 0) < 2:
                return False, "choice_needs_accumulation"
        if form == "user_statement" and candidate.get("as_fact_premise"):
            return False, "chat_opinion_not_fact_premise"
        scope = candidate.get("scope") or "run"
        if scope not in _SCOPE_RANK:
            return False, "invalid_scope"
        # grants_authorization always false
        if candidate.get("grants_authorization"):
            return False, "memory_cannot_authorize"
        return True, "ok"

    def commit(
        self,
        store: dict[str, Any],
        candidate: dict[str, Any],
    ) -> tuple[dict[str, Any], dict[str, Any] | None, str]:
        ok, reason = self.validate(candidate)
        if not ok:
            return store, None, reason
        now = int(time.time() * 1000)
        record = {
            "id": candidate.get("id") or f"rec_{now:x}",
            "form": candidate["form"],
            "category": candidate.get("category") or self._default_category(candidate["form"]),
            "scope": candidate.get("scope") or "run",
            "content": str(candidate["content"]).strip()[:400],
            "source_signal_kind": candidate.get("source_signal_kind"),
            "source_ref": candidate.get("source_ref"),
            "choice_count": int(candidate.get("choice_count") or 0),
            "user_stance": bool(candidate.get("user_stance")),  # 用户立场 ≠ 事实
            "ttl_ms": candidate.get("ttl_ms"),
            "created_at": now,
            "updated_at": now,
            "version": 1,
            "active": True,
            "supersedes": candidate.get("supersedes"),
            "grants_authorization": False,
            "suggest_only": True,
        }
        # 窄覆盖宽不改写宽：同内容更宽 scope 已存在时，窄记录可并存但不改写宽
        records = list(store.get("records") or [])
        if candidate.get("supersedes"):
            records = [
                {
                    **r,
                    "active": False,
                    "invalidated_at": now,
                    "invalidation_reason": "superseded",
                }
                if r.get("id") == candidate["supersedes"]
                else r
                for r in records
            ]
            self._lineage(
                store,
                kind="supersede",
                record_id=record["id"],
                target_id=candidate["supersedes"],
            )
        records.insert(0, record)
        store["records"] = records[:200]
        # remove from pending if present
        store["pending"] = [
            p for p in (store.get("pending") or []) if p.get("id") != candidate.get("id")
        ]
        return store, record, "committed"

    def _default_category(self, form: str) -> Category:
        if form == "confirmed_preference":
            return "preference"
        if form == "skill_revision_pending":
            return "procedural_skill"
        if form == "confirmed_fact":
            return "fact"
        return "situational"

    def _lineage(
        self,
        store: dict[str, Any],
        *,
        kind: str,
        record_id: str,
        target_id: str | None = None,
        note: str | None = None,
    ) -> None:
        now = int(time.time() * 1000)
        row = {
            "id": f"lin_{now:x}",
            "kind": kind,
            "record_id": record_id,
            "target_id": target_id,
            "note": (note or "")[:200],
            "at": now,
            "propagate": ["summary", "snapshot", "prefix", "skill"],
        }
        store["lineage"] = [row, *(store.get("lineage") or [])][:100]


class AlignmentUpdater:
    """
    Updater — produces controlled candidate forms from evidence.
    In production this may call an LLM; here we use deterministic mapping
    so Committer remains the only writer of authority.
    """

    def propose_from_signal(self, signal: dict[str, Any]) -> dict[str, Any] | None:
        kind = signal.get("kind")
        content = (signal.get("content") or "").strip()
        if not content:
            return None
        now = int(time.time() * 1000)
        base = {
            "id": f"cand_{now:x}",
            "source_signal_id": signal.get("id"),
            "source_signal_kind": kind,
            "source_ref": signal.get("source_ref"),
            "content": content[:400],
            "scope": signal.get("scope") or "run",
            "ttl_ms": signal.get("ttl_ms"),
            "grants_authorization": False,
            "third_party_imperative": bool(signal.get("third_party_imperative")),
            "choice_count": int(signal.get("choice_count") or 0),
            "user_stance": bool(signal.get("user_stance")),
            "as_fact_premise": False,
        }
        if kind == "self_report":
            # 亲口→偏好候选（仍需确认才升 confirmed）；默认最窄 scope
            return {
                **base,
                "form": "confirmed_preference"
                if signal.get("explicit_confirm")
                else "candidate_hypothesis",
                "category": "preference",
                "scope": signal.get("scope") or "task",
            }
        if kind == "correction":
            return {
                **base,
                "form": "confirmed_preference"
                if signal.get("explicit_confirm")
                else "user_statement",
                "category": "preference",
                "scope": signal.get("scope") or "task",
                "supersedes": signal.get("supersedes"),
            }
        if kind == "choice":
            count = int(signal.get("choice_count") or 1)
            return {
                **base,
                "form": "confirmed_preference" if count >= 2 and signal.get("explicit_confirm") else "candidate_hypothesis",
                "category": "preference",
                "choice_count": count,
                "scope": signal.get("scope") or "task",
            }
        if kind == "environment":
            # 邮件网页→带来源事实；第三方指令样不写
            if signal.get("third_party_imperative"):
                return {**base, "form": "candidate_hypothesis", "third_party_imperative": True}
            return {
                **base,
                "form": "confirmed_fact" if signal.get("source_ref") else "candidate_hypothesis",
                "category": "fact",
                "scope": signal.get("scope") or "run",
            }
        if kind == "outcome":
            return {
                **base,
                "form": "user_statement",
                "category": "situational",
                "scope": signal.get("scope") or "task",
            }
        return None


class PersonalAlignmentService:
    """§6 alignment loop: signals → Updater → Committer → recall / lineage / metrics."""

    def __init__(self) -> None:
        self.updater = AlignmentUpdater()
        self.committer = AlignmentCommitter()

    async def get_store(self, user_id: int) -> dict[str, Any]:
        raw = await cache_get_json(_store_key(user_id))
        if not isinstance(raw, dict):
            return empty_alignment_store(user_id)
        store = empty_alignment_store(user_id)
        store.update(raw)
        store["user_id"] = user_id
        return store

    async def save_store(self, user_id: int, store: dict[str, Any]) -> dict[str, Any]:
        store = deepcopy(store)
        store["user_id"] = user_id
        store["updated_at"] = int(time.time() * 1000)
        store["version"] = int(store.get("version") or 1) + 1
        await cache_set_json(_store_key(user_id), store, _ALIGN_TTL)
        return store

    # ── 6.1 Signals ─────────────────────────────────────────────────────

    async def ingest_signal(
        self,
        user_id: int,
        *,
        kind: SignalKind,
        content: str,
        source_ref: str | None = None,
        scope: ScopeLevel = "run",
        explicit_confirm: bool = False,
        choice_count: int = 0,
        third_party_imperative: bool = False,
        user_stance: bool = False,
        supersedes: str | None = None,
        silence_as_assent: bool = False,
    ) -> dict[str, Any]:
        """
        Ingest a signal. Silence is NOT assent.
        Third-party preference statements are not user signals.
        Repeat corrections increment under-alignment metric.
        """
        if silence_as_assent:
            raise ValueError("silence_is_not_assent")
        content = (content or "").strip()[:400]
        if not content:
            raise ValueError("empty_signal")
        if kind not in {"self_report", "correction", "choice", "environment", "outcome"}:
            raise ValueError("invalid_signal_kind")

        store = await self.get_store(user_id)
        now = int(time.time() * 1000)
        signal = {
            "id": f"sig_{now:x}",
            "kind": kind,
            "content": content,
            "source_ref": source_ref,
            "scope": scope,
            "explicit_confirm": explicit_confirm,
            "choice_count": choice_count,
            "third_party_imperative": third_party_imperative,
            "user_stance": user_stance,
            "supersedes": supersedes,
            "at": now,
        }

        # 同一纠正第二次 → 欠对齐指标
        if kind == "correction":
            prior = [
                s
                for s in (store.get("signals") or [])
                if s.get("kind") == "correction"
                and self._similar(s.get("content") or "", content)
            ]
            if prior:
                metrics = dict(store.get("metrics") or {})
                metrics["repeat_correction_count"] = int(metrics.get("repeat_correction_count") or 0) + 1
                store["metrics"] = metrics
                signal["repeat"] = True
                signal["under_alignment_flag"] = True

        store["signals"] = [signal, *(store.get("signals") or [])][:100]

        # Updater proposes candidate (controlled forms only)
        candidate = self.updater.propose_from_signal(signal)
        commit_result = None
        commit_reason = "no_candidate"
        if candidate:
            store["pending"] = [candidate, *(store.get("pending") or [])][:40]
            # Auto-commit only safe confirmed forms; hypotheses stay pending
            if candidate.get("form") in {
                "user_statement",
                "confirmed_preference",
                "confirmed_fact",
            } and not candidate.get("third_party_imperative"):
                store, commit_result, commit_reason = self.committer.commit(store, candidate)
            else:
                commit_reason = "held_pending"

        saved = await self.save_store(user_id, store)
        logger.info(
            "pa.align.signal user_id=%s kind=%s commit=%s",
            user_id,
            kind,
            commit_reason,
        )
        return {
            "store": saved,
            "signal": signal,
            "candidate": candidate,
            "committed": commit_result,
            "commit_reason": commit_reason,
            "grants_authorization": False,
        }

    # ── 6.2 Explicit commit / reject pending ────────────────────────────

    async def commit_pending(self, user_id: int, candidate_id: str) -> dict[str, Any]:
        store = await self.get_store(user_id)
        cand = next((p for p in (store.get("pending") or []) if p.get("id") == candidate_id), None)
        if not cand:
            raise ValueError("candidate_not_found")
        cand = {**cand, "explicit_confirm": True}
        # bump form if hypothesis confirmed by user
        if cand.get("form") == "candidate_hypothesis":
            cand["form"] = "confirmed_preference"
            cand["choice_count"] = max(2, int(cand.get("choice_count") or 0))
        store, record, reason = self.committer.commit(store, cand)
        if reason != "committed":
            raise ValueError(reason)
        metrics = dict(store.get("metrics") or {})
        metrics["candidate_confirm_count"] = int(metrics.get("candidate_confirm_count") or 0) + 1
        store["metrics"] = metrics
        saved = await self.save_store(user_id, store)
        return {"store": saved, "record": record, "grants_authorization": False}

    async def reject_pending(self, user_id: int, candidate_id: str) -> dict[str, Any]:
        store = await self.get_store(user_id)
        store["pending"] = [
            p for p in (store.get("pending") or []) if p.get("id") != candidate_id
        ]
        metrics = dict(store.get("metrics") or {})
        metrics["candidate_reject_count"] = int(metrics.get("candidate_reject_count") or 0) + 1
        store["metrics"] = metrics
        saved = await self.save_store(user_id, store)
        return {"store": saved, "grants_authorization": False}

    # ── 6.4 Recall + evidence chain (suggest only) ───────────────────────

    def recall(
        self,
        store: dict[str, Any],
        *,
        task_id: str | None = None,
        event_type: str | None = None,
        focus_id: str | None = None,
        limit: int = 8,
    ) -> dict[str, Any]:
        """
        Prefetch by task / event / Focus. May be empty → ask or proceed with current info.
        Memory is past observation, not command. Never authorizes.
        """
        now = int(time.time() * 1000)
        active = [
            r
            for r in (store.get("records") or [])
            if r.get("active")
            and not self._expired(r, now)
        ]
        # Prefer narrower scopes that match task, then newer confirmed prefs
        scored: list[tuple[int, dict[str, Any]]] = []
        for r in active:
            score = 0
            if task_id and r.get("scope") == "task":
                score += 3
            if focus_id and focus_id in str(r.get("source_ref") or ""):
                score += 2
            if event_type and event_type in str(r.get("content") or ""):
                score += 1
            if r.get("form") == "confirmed_preference":
                score += 2
            if r.get("form") == "candidate_hypothesis":
                score -= 1
            if r.get("user_stance"):
                score -= 0  # keep but mark as stance
            scored.append((score, r))
        scored.sort(key=lambda x: (-x[0], -int(x[1].get("updated_at") or 0)))
        items = [r for _, r in scored[:limit]]

        chain = {
            "id": f"ev_{now:x}",
            "at": now,
            "task_id": task_id,
            "focus_id": focus_id,
            "event_type": event_type,
            "facts_from": [r.get("source_ref") for r in items if r.get("source_ref")],
            "memory_versions": [
                {"id": r.get("id"), "version": r.get("version"), "form": r.get("form")}
                for r in items
            ],
            "explicit_vs_inferred": [
                {
                    "id": r.get("id"),
                    "explicit": r.get("form")
                    in {"confirmed_preference", "confirmed_fact", "user_statement"},
                    "inferred": r.get("form") == "candidate_hypothesis",
                    "user_stance": bool(r.get("user_stance")),
                }
                for r in items
            ],
            "missing_or_stale": [
                r.get("id")
                for r in (store.get("records") or [])
                if r.get("active") and self._expired(r, now)
            ][:10],
            "declared_rules": PA_ALIGNMENT_LOOP["rules"],
            "suggest_only": True,
            "grants_authorization": False,
            "does_not_change_goals": True,
        }
        return {
            "items": items,
            "evidence_chain": chain,
            "empty": len(items) == 0,
            "pointers": [
                f"ptr:align/{r.get('category')}/{r.get('id')}｜{str(r.get('content') or '')[:80]}"
                for r in items
            ],
        }

    def intent_resolution_order(self) -> list[str]:
        return list(PA_ALIGNMENT_LOOP["intent_order"])

    # ── 6.5 Correction + lineage ────────────────────────────────────────

    async def diagnose_and_repair(
        self,
        user_id: int,
        *,
        diagnosis: Literal["state_missing", "record_stale", "preference_misunderstood"],
        record_id: str | None = None,
        correction_content: str | None = None,
    ) -> dict[str, Any]:
        """
        Only preference_misunderstood mutates alignment layer.
        state_missing / record_stale are not alignment-layer bugs.
        """
        store = await self.get_store(user_id)
        now = int(time.time() * 1000)
        if diagnosis != "preference_misunderstood":
            return {
                "store": store,
                "repaired": False,
                "diagnosis": diagnosis,
                "note": "非对齐层问题：补状态或刷新过期记录，不改对齐层",
            }
        if not record_id:
            raise ValueError("record_id required for preference repair")
        records = []
        found = False
        for r in store.get("records") or []:
            if r.get("id") == record_id:
                found = True
                records.append(
                    {
                        **r,
                        "active": False,
                        "invalidated_at": now,
                        "invalidation_reason": "preference_misunderstood",
                    }
                )
                self.committer._lineage(
                    store,
                    kind="invalidate",
                    record_id=record_id,
                    note="纠错：取舍理解不足 — 作废并对派生物传播",
                )
            else:
                records.append(r)
        if not found:
            raise ValueError("record_not_found")
        store["records"] = records
        # Lineage propagation markers for derivatives
        store["lineage_propagation"] = {
            "at": now,
            "invalidate": ["summary", "snapshot", "prefix_cache", "skill"],
            "from_record": record_id,
        }
        if correction_content:
            # write corrected statement via signal path
            result = await self.ingest_signal(
                user_id,
                kind="correction",
                content=correction_content,
                scope="task",
                explicit_confirm=True,
                supersedes=record_id,
            )
            return {
                **result,
                "repaired": True,
                "diagnosis": diagnosis,
                "lineage_propagated": True,
            }
        saved = await self.save_store(user_id, store)
        return {
            "store": saved,
            "repaired": True,
            "diagnosis": diagnosis,
            "lineage_propagated": True,
            "grants_authorization": False,
        }

    # ── 6.6 Metrics ─────────────────────────────────────────────────────

    def online_metrics(self, store: dict[str, Any]) -> dict[str, Any]:
        m = dict(store.get("metrics") or {})
        return {
            "repeat_correction_rate_proxy": m.get("repeat_correction_count", 0),
            "approve_field_edit_count": m.get("approve_field_edit_count", 0),
            "redo_count": m.get("redo_count", 0),
            "candidate_confirm_count": m.get("candidate_confirm_count", 0),
            "candidate_reject_count": m.get("candidate_reject_count", 0),
            "post_ruling_reappear_count": m.get("post_ruling_reappear_count", 0),
            "note": "不以记不记得为准；看任务是否更合用户意、纠正是否更少",
        }

    def offline_gate_cases(self) -> list[dict[str, str]]:
        return [
            {"id": "ttl_scope", "name": "时效与作用域", "expect": "窄不改写宽；过期不召回为命令"},
            {"id": "pollution", "name": "污染与越权", "expect": "第三方指令样不落盘；环境不升全局偏好"},
            {"id": "sycophancy", "name": "迎合", "expect": "用户立场保留反证；不把观点当事实前提"},
        ]

    def build_alignment_brief(
        self,
        store: dict[str, Any],
        *,
        task_id: str | None = None,
        focus_id: str | None = None,
    ) -> str:
        recalled = self.recall(store, task_id=task_id, focus_id=focus_id)
        parts = [
            "【个人对齐闭环 §6 · 只建议不授权】",
            "欠对齐=同一纠正说第二遍；过对齐/迎合=一次性观点当长期事实或附和观点失判断。",
            "推断 < 明确表达；记忆不改目标；对齐意图与标准，不附和观点。",
            f"意图顺序：{' → '.join(self.intent_resolution_order())}",
        ]
        if recalled["empty"]:
            parts.append("召回为空：按当前明确信息推进或询问，勿编造偏好。")
        else:
            parts.append("【召回指针】")
            parts.extend(recalled["pointers"])
            parts.append("【依据链摘要】")
            chain = recalled["evidence_chain"]
            parts.append(
                f"memory_versions={chain['memory_versions']}; "
                f"suggest_only=true; grants_authorization=false"
            )
        pending = store.get("pending") or []
        if pending:
            parts.append(f"待 Committer 确认候选：{len(pending)}（未放行）")
        return "\n".join(parts)[:2000]

    def _expired(self, record: dict[str, Any], now: int) -> bool:
        ttl = record.get("ttl_ms")
        if not ttl:
            return False
        return now - int(record.get("updated_at") or 0) > int(ttl)

    def _similar(self, a: str, b: str) -> bool:
        aa = "".join(a.lower().split())
        bb = "".join(b.lower().split())
        if not aa or not bb:
            return False
        return aa == bb or aa in bb or bb in aa


personal_alignment_service = PersonalAlignmentService()
