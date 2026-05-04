from __future__ import annotations

import argparse
from datetime import UTC, datetime
import json
import ssl
import time
from urllib import error, request

from app.utils.ngrok_diagnostics import (
    append_jsonl,
    correlate_incidents,
    load_ngrok_signals,
    load_probe_events,
    load_state_events,
    utc_now_iso,
)


def _http_get(url: str, timeout: float, insecure: bool = False) -> tuple[int | None, str | None, float]:
    start = time.perf_counter()
    context = ssl._create_unverified_context() if insecure else None
    try:
        with request.urlopen(url, timeout=timeout, context=context) as response:
            status = int(response.status)
            duration_ms = (time.perf_counter() - start) * 1000.0
            return status, None, duration_ms
    except error.HTTPError as exc:
        duration_ms = (time.perf_counter() - start) * 1000.0
        return int(exc.code), str(exc), duration_ms
    except Exception as exc:
        duration_ms = (time.perf_counter() - start) * 1000.0
        return None, str(exc), duration_ms


def _collect_probe(args: argparse.Namespace) -> None:
    iteration = 0
    while args.count <= 0 or iteration < args.count:
        status_code, err, duration_ms = _http_get(args.url, args.timeout, insecure=args.insecure)
        append_jsonl(
            args.output,
            {
                "timestamp": utc_now_iso(),
                "url": args.url,
                "status_code": status_code,
                "error": err,
                "duration_ms": round(duration_ms, 2),
            },
        )
        iteration += 1
        time.sleep(args.interval)


def _collect_agent_state(args: argparse.Namespace) -> None:
    iteration = 0
    while args.count <= 0 or iteration < args.count:
        start = time.perf_counter()
        status_code: int | None = None
        err: str | None = None
        urls: list[str] = []
        try:
            with request.urlopen(args.endpoint, timeout=args.timeout) as response:
                status_code = int(response.status)
                body = response.read().decode("utf-8")
            parsed = json.loads(body)
            tunnels = parsed.get("tunnels", []) if isinstance(parsed, dict) else []
            urls = [
                item.get("public_url")
                for item in tunnels
                if isinstance(item, dict) and isinstance(item.get("public_url"), str)
            ]
        except error.HTTPError as exc:
            status_code = int(exc.code)
            err = str(exc)
        except Exception as exc:
            err = str(exc)
        duration_ms = (time.perf_counter() - start) * 1000.0
        payload: dict[str, object] = {
            "timestamp": utc_now_iso(),
            "endpoint": args.endpoint,
            "status_code": status_code,
            "duration_ms": round(duration_ms, 2),
            "error": err,
            "tunnel_count": len(urls),
            "public_urls": urls,
        }
        append_jsonl(args.output, payload)
        iteration += 1
        time.sleep(args.interval)


def _render_timeline(args: argparse.Namespace) -> None:
    probe_events = load_probe_events(args.probe_log)
    state_events = load_state_events(args.state_log)
    ngrok_signals = []
    if args.ngrok_log:
        try:
            ngrok_signals = load_ngrok_signals(args.ngrok_log)
        except FileNotFoundError:
            print(f"Warning: ngrok log not found, continuing without signals: {args.ngrok_log}")
    incidents = correlate_incidents(
        probe_events=probe_events,
        state_events=state_events,
        ngrok_signals=ngrok_signals,
        window_seconds=args.window_seconds,
    )
    if not incidents:
        print("No failed probe incidents found.")
        return

    print(f"Found {len(incidents)} failed probe incident(s).")
    for idx, incident in enumerate(incidents, start=1):
        ts = incident.timestamp.astimezone(UTC).isoformat().replace("+00:00", "Z")
        labels = ",".join(incident.signal_labels) if incident.signal_labels else "none"
        print(
            f"[{idx}] {ts} class={incident.classification} "
            f"probe_status={incident.probe_status} probe_error={incident.probe_error or '-'} "
            f"state_tunnels={incident.state_tunnel_count} state_error={incident.state_error or '-'} "
            f"signals={labels}"
        )

    if args.output_json:
        with open(args.output_json, "w", encoding="utf-8") as fh:
            for incident in incidents:
                fh.write(json.dumps(incident.to_dict(), ensure_ascii=True, sort_keys=True))
                fh.write("\n")
        print(f"JSON incident report written to {args.output_json}")


def _build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="ngrok diagnostics toolkit")
    sub = parser.add_subparsers(dest="command", required=True)

    probe = sub.add_parser("probe", help="capture external probe status")
    probe.add_argument("--url", required=True)
    probe.add_argument("--output", required=True)
    probe.add_argument("--interval", type=float, default=5.0)
    probe.add_argument("--count", type=int, default=0)
    probe.add_argument("--timeout", type=float, default=6.0)
    probe.add_argument("--insecure", action="store_true", help="disable TLS verification for probe URL")
    probe.set_defaults(func=_collect_probe)

    state = sub.add_parser("agent-state", help="capture local ngrok tunnel state")
    state.add_argument("--endpoint", default="http://127.0.0.1:4040/api/tunnels")
    state.add_argument("--output", required=True)
    state.add_argument("--interval", type=float, default=5.0)
    state.add_argument("--count", type=int, default=0)
    state.add_argument("--timeout", type=float, default=3.0)
    state.set_defaults(func=_collect_agent_state)

    timeline = sub.add_parser("timeline", help="correlate probe failures with state/logs")
    timeline.add_argument("--probe-log", required=True)
    timeline.add_argument("--state-log", required=True)
    timeline.add_argument("--ngrok-log")
    timeline.add_argument("--window-seconds", type=int, default=10)
    timeline.add_argument("--output-json")
    timeline.set_defaults(func=_render_timeline)

    return parser


def main() -> None:
    parser = _build_parser()
    args = parser.parse_args()
    args.func(args)


if __name__ == "__main__":
    main()
