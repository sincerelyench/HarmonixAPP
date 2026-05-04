from __future__ import annotations

from dataclasses import asdict, dataclass
from datetime import UTC, datetime
import json
from pathlib import Path


@dataclass(frozen=True)
class ProbeEvent:
    timestamp: datetime
    status_code: int | None
    error: str | None
    duration_ms: float | None


@dataclass(frozen=True)
class StateEvent:
    timestamp: datetime
    tunnel_count: int | None
    error: str | None
    public_urls: tuple[str, ...]


@dataclass(frozen=True)
class NgrokSignal:
    timestamp: datetime
    label: str
    raw: dict[str, object]


@dataclass(frozen=True)
class Incident:
    timestamp: datetime
    classification: str
    probe_status: int | None
    probe_error: str | None
    state_tunnel_count: int | None
    state_error: str | None
    signal_labels: tuple[str, ...]

    def to_dict(self) -> dict[str, object]:
        payload = asdict(self)
        payload["timestamp"] = self.timestamp.isoformat().replace("+00:00", "Z")
        return payload


def utc_now_iso() -> str:
    return datetime.now(UTC).isoformat().replace("+00:00", "Z")


def parse_utc(value: str) -> datetime:
    if value.endswith("Z"):
        value = value[:-1] + "+00:00"
    dt = datetime.fromisoformat(value)
    if dt.tzinfo is None:
        return dt.replace(tzinfo=UTC)
    return dt.astimezone(UTC)


def append_jsonl(path: str, payload: dict[str, object]) -> None:
    with Path(path).expanduser().open("a", encoding="utf-8") as fh:
        fh.write(json.dumps(payload, ensure_ascii=True, sort_keys=True))
        fh.write("\n")


def _iter_jsonl(path: str):
    for raw_line in Path(path).expanduser().read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line:
            continue
        try:
            data = json.loads(line)
        except json.JSONDecodeError:
            continue
        if isinstance(data, dict):
            yield data


def load_probe_events(path: str) -> list[ProbeEvent]:
    events: list[ProbeEvent] = []
    for row in _iter_jsonl(path):
        ts = row.get("timestamp")
        if not isinstance(ts, str):
            continue
        status = row.get("status_code")
        error = row.get("error")
        duration = row.get("duration_ms")
        events.append(
            ProbeEvent(
                timestamp=parse_utc(ts),
                status_code=status if isinstance(status, int) else None,
                error=error if isinstance(error, str) and error else None,
                duration_ms=float(duration) if isinstance(duration, (float, int)) else None,
            )
        )
    events.sort(key=lambda x: x.timestamp)
    return events


def load_state_events(path: str) -> list[StateEvent]:
    events: list[StateEvent] = []
    for row in _iter_jsonl(path):
        ts = row.get("timestamp")
        if not isinstance(ts, str):
            continue
        tunnel_count = row.get("tunnel_count")
        error = row.get("error")
        public_urls_raw = row.get("public_urls")
        public_urls: tuple[str, ...] = tuple(
            x for x in public_urls_raw if isinstance(x, str)
        ) if isinstance(public_urls_raw, list) else tuple()
        events.append(
            StateEvent(
                timestamp=parse_utc(ts),
                tunnel_count=tunnel_count if isinstance(tunnel_count, int) else None,
                error=error if isinstance(error, str) and error else None,
                public_urls=public_urls,
            )
        )
    events.sort(key=lambda x: x.timestamp)
    return events


def load_ngrok_signals(path: str) -> list[NgrokSignal]:
    labels = {
        "rebind": ("rebind", "binding", "hostname"),
        "disconnect": ("disconnect", "session closed", "eof"),
        "reconnect": ("reconnect", "re-establish", "dial"),
        "connect_error": ("connect failed", "connection refused", "timeout"),
    }
    signals: list[NgrokSignal] = []
    for row in _iter_jsonl(path):
        ts_raw = row.get("time") or row.get("ts") or row.get("timestamp")
        if not isinstance(ts_raw, str):
            continue
        text = json.dumps(row, ensure_ascii=True).lower()
        for label, hints in labels.items():
            if any(h in text for h in hints):
                signals.append(NgrokSignal(timestamp=parse_utc(ts_raw), label=label, raw=row))
                break
    signals.sort(key=lambda x: x.timestamp)
    return signals


def _failed_probe(event: ProbeEvent) -> bool:
    return event.error is not None or event.status_code is None or event.status_code >= 400


def _nearest_state(event: ProbeEvent, state_events: list[StateEvent], window_seconds: int) -> StateEvent | None:
    best: StateEvent | None = None
    best_delta = float("inf")
    for state in state_events:
        delta = abs((state.timestamp - event.timestamp).total_seconds())
        if delta > window_seconds:
            continue
        if delta < best_delta:
            best = state
            best_delta = delta
    return best


def _signal_labels(event: ProbeEvent, ngrok_signals: list[NgrokSignal], window_seconds: int) -> tuple[str, ...]:
    labels: list[str] = []
    for signal in ngrok_signals:
        delta = abs((signal.timestamp - event.timestamp).total_seconds())
        if delta <= window_seconds:
            labels.append(signal.label)
    return tuple(sorted(set(labels)))


def _classify(state: StateEvent | None, signal_labels: tuple[str, ...]) -> str:
    if state is None:
        return "no_local_state_signal"
    if state.error:
        return "local_agent_state_unavailable"
    if state.tunnel_count == 0:
        return "agent_offline_or_unbound"
    if "rebind" in signal_labels:
        return "possible_hostname_competition_or_rebind"
    if "disconnect" in signal_labels or "reconnect" in signal_labels or "connect_error" in signal_labels:
        return "agent_transport_instability"
    return "edge_mapping_intermittent"


def correlate_incidents(
    probe_events: list[ProbeEvent],
    state_events: list[StateEvent],
    ngrok_signals: list[NgrokSignal],
    window_seconds: int = 10,
) -> list[Incident]:
    incidents: list[Incident] = []
    for probe in probe_events:
        if not _failed_probe(probe):
            continue
        state = _nearest_state(probe, state_events, window_seconds)
        labels = _signal_labels(probe, ngrok_signals, window_seconds)
        incidents.append(
            Incident(
                timestamp=probe.timestamp,
                classification=_classify(state, labels),
                probe_status=probe.status_code,
                probe_error=probe.error,
                state_tunnel_count=state.tunnel_count if state else None,
                state_error=state.error if state else None,
                signal_labels=labels,
            )
        )
    return incidents
