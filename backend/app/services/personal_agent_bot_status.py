"""
Bot-list attention dots for spa / ha2 Grok-style home.

Product:
  - red: proactive / system-pushed message the user has NOT seen
  - yellow: seen but NOT replied / feedback still pending
  - one dot per bot; red > yellow

Durable state lives in Redis (Always-on style). LLM does not score or
transition matches; interest pings are informational only.
"""

from __future__ import annotations

import time
from copy import deepcopy
from typing import Any, Literal

from app.db.redis import cache_get_json, cache_set_json
from app.utils.logging import get_logger

logger = get_logger(__name__)

_TTL = 60 * 60 * 24 * 90  # 90 days

BotDot = Literal["red", "yellow"]
# Canonical surface ids used by clients (spa recommend ↔ ha2 match).
SPA_MATCH_BOT = "recommend"
HA2_MATCH_BOT = "match"
DEMO_INTEREST_EVENT = "demo_match_interest_ping"


def _key(user_id: int) -> str:
    return f"pa:bot_status:{user_id}"


def empty_store(user_id: int) -> dict[str, Any]:
    return {
        "user_id": user_id,
        "version": 1,
        "updated_at": int(time.time() * 1000),
        "bots": {},
    }


def empty_bot_row(bot_id: str) -> dict[str, Any]:
    return {
        "bot_id": bot_id,
        "last_proactive_at": None,
        "last_seen_at": None,
        "last_replied_at": None,
        "preview": None,
        "event_kind": None,
        "event_id": None,
    }


def compute_dot(row: dict[str, Any]) -> BotDot | None:
    """Derive list-row attention from durable timestamps."""
    proactive = int(row.get("last_proactive_at") or 0)
    if proactive <= 0:
        return None
    seen = int(row.get("last_seen_at") or 0)
    replied = int(row.get("last_replied_at") or 0)
    if seen < proactive:
        return "red"
    if replied < proactive:
        return "yellow"
    return None


def alias_bot_ids(bot_id: str) -> list[str]:
    """Keep spa recommend and ha2 match in sync for shared backend state."""
    bid = (bot_id or "").strip()
    if bid in {SPA_MATCH_BOT, HA2_MATCH_BOT}:
        return [SPA_MATCH_BOT, HA2_MATCH_BOT]
    return [bid] if bid else []


class PersonalAgentBotStatus:
    """Per-user durable bot attention ledger."""

    async def get_store(self, user_id: int) -> dict[str, Any]:
        raw = await cache_get_json(_key(user_id))
        store = empty_store(user_id)
        if isinstance(raw, dict):
            store.update(raw)
        store["user_id"] = user_id
        bots = store.get("bots")
        if not isinstance(bots, dict):
            store["bots"] = {}
        return store

    async def save_store(self, user_id: int, store: dict[str, Any]) -> dict[str, Any]:
        store = deepcopy(store)
        store["user_id"] = user_id
        store["updated_at"] = int(time.time() * 1000)
        store["version"] = int(store.get("version") or 1) + 1
        await cache_set_json(_key(user_id), store, _TTL)
        return store

    def _ensure_row(self, store: dict[str, Any], bot_id: str) -> dict[str, Any]:
        bots: dict[str, Any] = store.setdefault("bots", {})
        row = bots.get(bot_id)
        if not isinstance(row, dict):
            row = empty_bot_row(bot_id)
            bots[bot_id] = row
        else:
            row.setdefault("bot_id", bot_id)
            row.setdefault("last_proactive_at", None)
            row.setdefault("last_seen_at", None)
            row.setdefault("last_replied_at", None)
            row.setdefault("preview", None)
            row.setdefault("event_kind", None)
            row.setdefault("event_id", None)
        return row

    def serialize_bots(self, store: dict[str, Any]) -> list[dict[str, Any]]:
        out: list[dict[str, Any]] = []
        bots = store.get("bots") or {}
        if not isinstance(bots, dict):
            return out
        for bot_id, row in bots.items():
            if not isinstance(row, dict):
                continue
            payload = {**empty_bot_row(str(bot_id)), **row, "bot_id": str(bot_id)}
            payload["dot"] = compute_dot(payload)
            out.append(payload)
        out.sort(key=lambda r: int(r.get("last_proactive_at") or 0), reverse=True)
        return out

    async def list_status(self, user_id: int) -> dict[str, Any]:
        store = await self.get_store(user_id)
        bots = self.serialize_bots(store)
        return {
            "bots": bots,
            "updated_at": store.get("updated_at"),
            "version": store.get("version"),
            "dot_policy": {"priority": ["red", "yellow"], "one_per_bot": True},
        }

    async def push_proactive(
        self,
        user_id: int,
        *,
        bot_id: str,
        preview: str | None = None,
        event_kind: str = "proactive",
        event_id: str | None = None,
        at_ms: int | None = None,
        force: bool = False,
    ) -> dict[str, Any]:
        """Record a system-pushed / proactive message for a bot (sets red)."""
        ids = alias_bot_ids(bot_id)
        if not ids:
            raise ValueError("bot_id_required")
        now = int(at_ms or time.time() * 1000)
        store = await self.get_store(user_id)
        primary = ids[0]
        for bid in ids:
            row = self._ensure_row(store, bid)
            # Idempotent: same event_id does not bump unread unless force.
            if (
                event_id
                and row.get("event_id") == event_id
                and not force
                and int(row.get("last_proactive_at") or 0) > 0
            ):
                continue
            row["last_proactive_at"] = now
            if preview is not None:
                row["preview"] = preview[:200]
            row["event_kind"] = event_kind[:40]
            if event_id:
                row["event_id"] = event_id[:80]
            # New proactive resets reply cursor relative to this event.
            # Keep last_seen / last_replied as historical; compute_dot handles.
        store = await self.save_store(user_id, store)
        row = self._ensure_row(store, primary)
        payload = {**row, "dot": compute_dot(row)}
        return {"bot": payload, "bots": self.serialize_bots(store), "store": store}

    async def mark_seen(
        self,
        user_id: int,
        *,
        bot_id: str,
        at_ms: int | None = None,
    ) -> dict[str, Any]:
        """Open/read: red → yellow when proactive pending."""
        ids = alias_bot_ids(bot_id)
        if not ids:
            raise ValueError("bot_id_required")
        now = int(at_ms or time.time() * 1000)
        store = await self.get_store(user_id)
        for bid in ids:
            row = self._ensure_row(store, bid)
            proactive = int(row.get("last_proactive_at") or 0)
            if proactive <= 0:
                continue
            seen = int(row.get("last_seen_at") or 0)
            if seen < proactive:
                row["last_seen_at"] = max(now, proactive)
        store = await self.save_store(user_id, store)
        row = self._ensure_row(store, ids[0])
        return {"bot": {**row, "dot": compute_dot(row)}, "bots": self.serialize_bots(store)}

    async def mark_replied(
        self,
        user_id: int,
        *,
        bot_id: str,
        at_ms: int | None = None,
        dismiss: bool = False,
    ) -> dict[str, Any]:
        """User reply or dismiss pending feedback → clear yellow."""
        ids = alias_bot_ids(bot_id)
        if not ids:
            raise ValueError("bot_id_required")
        now = int(at_ms or time.time() * 1000)
        store = await self.get_store(user_id)
        for bid in ids:
            row = self._ensure_row(store, bid)
            proactive = int(row.get("last_proactive_at") or 0)
            if proactive <= 0:
                continue
            # Ensure seen if they reply without an explicit open mark.
            seen = int(row.get("last_seen_at") or 0)
            if seen < proactive:
                row["last_seen_at"] = max(now, proactive)
            row["last_replied_at"] = max(now, proactive)
            if dismiss:
                row["event_kind"] = "dismissed"
        store = await self.save_store(user_id, store)
        row = self._ensure_row(store, ids[0])
        return {"bot": {**row, "dot": compute_dot(row)}, "bots": self.serialize_bots(store)}

    async def ensure_demo_match_interest(
        self,
        user_id: int,
        *,
        preview: str | None = None,
    ) -> dict[str, Any]:
        """
        Demo: invent/match interest ping into 合拍 bot if no active attention.

        Does not change match status (pending/mutual/heartbeat/closed).
        Only creates a proactive attention event when the match bot has no
        current red/yellow (or never received this demo event).
        """
        store = await self.get_store(user_id)
        # Prefer ha2 id for compute; aliases keep spa in sync.
        row = self._ensure_row(store, HA2_MATCH_BOT)
        current = compute_dot(row)
        if current in ("red", "yellow"):
            return {
                "ensured": False,
                "reason": "already_active",
                "bot": {**row, "dot": current},
                "bots": self.serialize_bots(store),
            }
        # If they already cleared this exact demo event, do not re-spam unless
        # they never had a proactive at all (fresh user).
        if row.get("event_id") == DEMO_INTEREST_EVENT and int(
            row.get("last_replied_at") or 0
        ) >= int(row.get("last_proactive_at") or 0):
            # Allow re-seed only when fully cleared and older than 0 — for demo
            # we re-seed once per cold store; skip if already completed once.
            return {
                "ensured": False,
                "reason": "demo_already_cleared",
                "bot": {**row, "dot": None},
                "bots": self.serialize_bots(store),
            }

        text = (
            preview
            or "有人表达了对你的兴趣（演示推送）。打开合拍查看「收到的心动」。"
        )
        return {
            "ensured": True,
            **(
                await self.push_proactive(
                    user_id,
                    bot_id=HA2_MATCH_BOT,
                    preview=text,
                    event_kind="match_interest",
                    event_id=DEMO_INTEREST_EVENT,
                )
            ),
        }


personal_agent_bot_status = PersonalAgentBotStatus()
