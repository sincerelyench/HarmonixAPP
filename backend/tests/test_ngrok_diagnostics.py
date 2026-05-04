from __future__ import annotations

import json

from app.utils.ngrok_diagnostics import (
    correlate_incidents,
    load_ngrok_signals,
    load_probe_events,
    load_state_events,
)


def _write_jsonl(path, rows):
    with path.open("w", encoding="utf-8") as fh:
        for row in rows:
            if isinstance(row, str):
                fh.write(row)
            else:
                fh.write(json.dumps(row, ensure_ascii=True))
            fh.write("\n")


def test_failed_probe_with_zero_tunnels_is_agent_offline(tmp_path) -> None:
    ts = "2026-04-25T12:00:00Z"
    probe_log = tmp_path / "probe.jsonl"
    state_log = tmp_path / "state.jsonl"

    _write_jsonl(probe_log, [{"timestamp": ts, "status_code": 502, "error": "bad gateway"}])
    _write_jsonl(state_log, [{"timestamp": ts, "tunnel_count": 0, "public_urls": []}])

    incidents = correlate_incidents(
        probe_events=load_probe_events(str(probe_log)),
        state_events=load_state_events(str(state_log)),
        ngrok_signals=[],
        window_seconds=5,
    )

    assert len(incidents) == 1
    assert incidents[0].classification == "agent_offline_or_unbound"


def test_failed_probe_with_rebind_signal_marks_competition(tmp_path) -> None:
    ts = "2026-04-25T12:00:00Z"
    probe_log = tmp_path / "probe.jsonl"
    state_log = tmp_path / "state.jsonl"
    ngrok_log = tmp_path / "ngrok.jsonl"

    _write_jsonl(probe_log, [{"timestamp": ts, "status_code": 404, "error": "hostname not found"}])
    _write_jsonl(state_log, [{"timestamp": ts, "tunnel_count": 1, "public_urls": ["https://x.ngrok.app"]}])
    _write_jsonl(ngrok_log, [{"time": ts, "msg": "hostname rebind detected"}])

    incidents = correlate_incidents(
        probe_events=load_probe_events(str(probe_log)),
        state_events=load_state_events(str(state_log)),
        ngrok_signals=load_ngrok_signals(str(ngrok_log)),
        window_seconds=5,
    )

    assert len(incidents) == 1
    assert incidents[0].classification == "possible_hostname_competition_or_rebind"


def test_malformed_json_lines_are_ignored(tmp_path) -> None:
    probe_log = tmp_path / "probe.jsonl"
    _write_jsonl(
        probe_log,
        [
            "{not json}",
            {"timestamp": "2026-04-25T12:00:00Z", "status_code": 200, "error": None},
            {"status_code": 500, "error": "missing timestamp"},
        ],
    )

    events = load_probe_events(str(probe_log))
    assert len(events) == 1
    assert events[0].status_code == 200
