"""Doubao stack verifier.

Important auth note:
- ``--token`` must be a backend JWT used by Harmonix APIs
  (``Authorization: Bearer <jwt>``).
- It is NOT a WeChat access token.
- In development only (when ``WECHAT_APP_ID`` is unset), backend
  ``POST /api/v1/auth/wx_login`` accepts any ``code`` string and returns a
  JWT, which is useful for local diagnostics.
"""

from __future__ import annotations

import argparse
import asyncio
import math
import re
import ssl
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import httpx
from websockets.asyncio.client import connect as ws_connect
from websockets.exceptions import InvalidHandshake, InvalidStatus

from app.services.asr_service import ASRServiceError, asr_service
from app.services.llm_service import llm_service
from app.utils.embedding import embedding_service
from app.config import get_settings


@dataclass(slots=True)
class CheckResult:
    name: str
    ok: bool
    detail: str
    fatal: bool = True


_PLACEHOLDER_PATTERN = re.compile(r"<[^>]+>")


def _is_placeholder_value(value: str) -> bool:
    stripped = value.strip()
    if not stripped:
        return True
    lowered = stripped.lower()
    if _PLACEHOLDER_PATTERN.search(stripped):
        return True
    return lowered.startswith("your_") or lowered.startswith("change-me")


def _provider_preflight_issues(values: dict[str, str]) -> list[str]:
    required = {
        "DOUBAO_API_KEY": values.get("DOUBAO_API_KEY", ""),
        "DOUBAO_SPEECH_API_KEY": values.get("DOUBAO_SPEECH_API_KEY", ""),
        "DOUBAO_SPEECH_RESOURCE_ID": values.get("DOUBAO_SPEECH_RESOURCE_ID", ""),
    }
    return [name for name, value in required.items() if _is_placeholder_value(value)]


def check_provider_local_config() -> list[CheckResult]:
    settings = get_settings()
    issues = _provider_preflight_issues(
        {
            "DOUBAO_API_KEY": settings.doubao_api_key,
            "DOUBAO_SPEECH_API_KEY": settings.doubao_speech_api_key,
            "DOUBAO_SPEECH_RESOURCE_ID": settings.doubao_speech_resource_id,
        }
    )
    if issues:
        detail = "missing_or_placeholder=" + ",".join(issues)
        return [
            CheckResult(
                name="provider.config.preflight",
                ok=False,
                detail=detail,
                fatal=True,
            )
        ]
    return [
        CheckResult(
            name="provider.config.preflight",
            ok=True,
            detail="required Doubao provider config present",
            fatal=True,
        )
    ]


def _mime_for_file(path: Path) -> str:
    suffix = path.suffix.lower()
    if suffix == ".wav":
        return "audio/wav"
    if suffix == ".mp3":
        return "audio/mpeg"
    if suffix == ".m4a":
        return "audio/m4a"
    return "application/octet-stream"


async def check_llm_provider() -> list[CheckResult]:
    probe = await llm_service.health_probe()
    responses_ok = bool(probe.get("responses_api", {}).get("ok"))
    chat_ok = bool(probe.get("chat_completions", {}).get("ok"))
    aggregate_ok = responses_ok or chat_ok
    return [
        CheckResult(
            name="llm.provider.responses_api",
            ok=responses_ok,
            detail=str(probe.get("responses_api", {}).get("error") or "ok"),
            fatal=False,
        ),
        CheckResult(
            name="llm.provider.chat_completions",
            ok=chat_ok,
            detail=str(probe.get("chat_completions", {}).get("error") or "ok"),
            fatal=False,
        ),
        CheckResult(
            name="llm.provider.aggregate",
            ok=aggregate_ok,
            detail="at least one API path is healthy" if aggregate_ok else "both responses and chat_completions failed",
            fatal=True,
        ),
    ]


async def check_embedding_provider() -> list[CheckResult]:
    try:
        vector = await embedding_service.get_embedding("diagnostic embedding probe")
    except Exception as exc:
        return [
            CheckResult(
                name="embedding.provider",
                ok=False,
                detail=f"request failed: {exc}",
                fatal=True,
            )
        ]

    dim = len(vector)
    norm = math.sqrt(sum(v * v for v in vector))
    has_signal = any(abs(v) > 1e-12 for v in vector)
    ok = dim == 2048 and has_signal and 0.9 <= norm <= 1.1

    detail = f"dim={dim} norm={norm:.4f} has_signal={has_signal}"
    return [
        CheckResult(
            name="embedding.provider",
            ok=ok,
            detail=detail,
            fatal=True,
        )
    ]


async def check_asr_provider(audio_path: Path, user_id: int) -> list[CheckResult]:
    audio_bytes = audio_path.read_bytes()
    mime = _mime_for_file(audio_path)

    try:
        text = await asr_service.transcribe_oneshot(
            audio_bytes=audio_bytes,
            content_type=mime,
            filename=audio_path.name,
            user_id=user_id,
        )
    except ASRServiceError as exc:
        return [
            CheckResult(
                name="asr.provider",
                ok=False,
                detail=f"{exc.code}: {exc.message}",
                fatal=True,
            )
        ]
    except Exception as exc:
        return [
            CheckResult(
                name="asr.provider",
                ok=False,
                detail=f"request failed: {exc}",
                fatal=True,
            )
        ]

    cleaned = text.strip()
    return [
        CheckResult(
            name="asr.provider",
            ok=bool(cleaned),
            detail=f"chars={len(cleaned)} text={cleaned[:80]}",
            fatal=True,
        )
    ]


async def _request_json(
    *,
    method: str,
    url: str,
    token: str,
    json_body: dict[str, Any] | None = None,
    files: dict[str, tuple[str, bytes, str]] | None = None,
) -> tuple[int, dict[str, Any]]:
    headers = {"Authorization": f"Bearer {token}"}
    async with httpx.AsyncClient(timeout=20.0) as client:
        response = await client.request(
            method=method,
            url=url,
            headers=headers,
            json=json_body,
            files=files,
        )
        try:
            payload = response.json()
        except Exception:
            payload = {}
    if not isinstance(payload, dict):
        payload = {}
    return response.status_code, payload


async def check_llm_backend(base_url: str, token: str) -> list[CheckResult]:
    url = f"{base_url.rstrip('/')}/system/health/llm"
    try:
        status_code, payload = await _request_json(method="GET", url=url, token=token)
    except Exception as exc:
        return [
            CheckResult(
                name="llm.backend.health",
                ok=False,
                detail=f"request failed: {exc}",
                fatal=True,
            )
        ]

    if status_code != 200:
        return [
            CheckResult(
                name="llm.backend.health",
                ok=False,
                detail=f"status={status_code} payload={payload}",
                fatal=True,
            )
        ]

    ok = bool(payload.get("ok"))
    if not ok:
        responses_ok = bool(payload.get("responses_api", {}).get("ok"))
        chat_ok = bool(payload.get("chat_completions", {}).get("ok"))
        ok = responses_ok or chat_ok

    return [
        CheckResult(
            name="llm.backend.health",
            ok=ok,
            detail=f"status={status_code} payload_ok={payload.get('ok')}",
            fatal=True,
        )
    ]


async def check_asr_backend(base_url: str, token: str, audio_path: Path) -> list[CheckResult]:
    url = f"{base_url.rstrip('/')}/ai/speech-to-text"
    audio_bytes = audio_path.read_bytes()
    mime = _mime_for_file(audio_path)
    files = {"file": (audio_path.name, audio_bytes, mime)}

    try:
        status_code, payload = await _request_json(
            method="POST",
            url=url,
            token=token,
            files=files,
        )
    except Exception as exc:
        return [
            CheckResult(
                name="asr.backend",
                ok=False,
                detail=f"request failed: {exc}",
                fatal=True,
            )
        ]

    if status_code != 200:
        return [
            CheckResult(
                name="asr.backend",
                ok=False,
                detail=f"status={status_code} payload={payload}",
                fatal=True,
            )
        ]

    text = payload.get("text")
    cleaned = text.strip() if isinstance(text, str) else ""
    return [
        CheckResult(
            name="asr.backend",
            ok=bool(cleaned),
            detail=f"status={status_code} chars={len(cleaned)} text={cleaned[:80]}",
            fatal=True,
        )
    ]


async def check_realtime_bootstrap(base_url: str, token: str) -> list[CheckResult]:
    url = f"{base_url.rstrip('/')}/voice/session/bootstrap"
    body = {"mode": "companion", "provider": "doubao-realtime", "match_id": None}

    try:
        status_code, payload = await _request_json(
            method="POST",
            url=url,
            token=token,
            json_body=body,
        )
    except Exception as exc:
        return [
            CheckResult(
                name="realtime.bootstrap",
                ok=False,
                detail=f"request failed: {exc}",
                fatal=True,
            )
        ]

    if status_code != 200:
        return [
            CheckResult(
                name="realtime.bootstrap",
                ok=False,
                detail=f"status={status_code} payload={payload}",
                fatal=True,
            )
        ]

    provider_session = payload.get("provider_session")
    required_fields = ["ws_url", "ws_uri", "app_id", "app_key", "access_token", "resource_id"]
    missing: list[str] = []
    if isinstance(provider_session, dict):
        missing = [field for field in required_fields if not provider_session.get(field)]
    else:
        missing = required_fields

    return [
        CheckResult(
            name="realtime.bootstrap",
            ok=not missing,
            detail="fields complete" if not missing else f"missing={','.join(missing)}",
            fatal=True,
        )
    ]


async def check_listening_record_bootstrap(base_url: str, token: str) -> list[CheckResult]:
    url = f"{base_url.rstrip('/')}/voice/session/bootstrap"
    body = {"mode": "listening_record", "provider": "doubao-realtime", "match_id": None}

    try:
        status_code, payload = await _request_json(
            method="POST",
            url=url,
            token=token,
            json_body=body,
        )
    except Exception as exc:
        return [
            CheckResult(
                name="listening_record.bootstrap",
                ok=False,
                detail=f"request failed: {exc}",
                fatal=True,
            )
        ]

    if status_code != 200:
        return [
            CheckResult(
                name="listening_record.bootstrap",
                ok=False,
                detail=f"status={status_code} payload={payload}",
                fatal=True,
            )
        ]

    provider_session = payload.get("provider_session")
    required_fields = ["ws_url", "api_key", "app_key", "resource_id"]
    missing: list[str] = []
    if isinstance(provider_session, dict):
        missing = [field for field in required_fields if not provider_session.get(field)]
    else:
        missing = required_fields

    return [
        CheckResult(
            name="listening_record.bootstrap",
            ok=not missing,
            detail="fields complete" if not missing else f"missing={','.join(missing)}",
            fatal=True,
        )
    ]


async def check_listening_record_provider_handshake(base_url: str, token: str) -> list[CheckResult]:
    url = f"{base_url.rstrip('/')}/voice/session/bootstrap"
    body = {"mode": "listening_record", "provider": "doubao-realtime", "match_id": None}

    try:
        status_code, payload = await _request_json(
            method="POST",
            url=url,
            token=token,
            json_body=body,
        )
    except Exception as exc:
        return [
            CheckResult(
                name="listening_record.provider_handshake",
                ok=False,
                detail=f"bootstrap request failed: {exc}",
                fatal=True,
            )
        ]

    if status_code != 200:
        return [
            CheckResult(
                name="listening_record.provider_handshake",
                ok=False,
                detail=f"bootstrap status={status_code} payload={payload}",
                fatal=True,
            )
        ]

    provider_session = payload.get("provider_session")
    if not isinstance(provider_session, dict):
        return [
            CheckResult(
                name="listening_record.provider_handshake",
                ok=False,
                detail="bootstrap payload missing provider_session",
                fatal=True,
            )
        ]

    ws_url = str(provider_session.get("ws_url") or "")
    api_key = str(provider_session.get("api_key") or "")
    app_key = str(provider_session.get("app_key") or "")
    resource_id = str(provider_session.get("resource_id") or "")
    if not ws_url or not api_key or not app_key or not resource_id:
        return [
            CheckResult(
                name="listening_record.provider_handshake",
                ok=False,
                detail="bootstrap payload missing ws_url/api_key/app_key/resource_id",
                fatal=True,
            )
        ]

    headers = {
        "X-Api-Access-Key": api_key,
        "X-Api-App-Key": app_key,
        "X-Api-Resource-Id": resource_id,
        "X-Api-Request-Id": "harmonix-sauc-probe",
        "X-Api-Sequence": "1",
    }

    try:
        ssl_ctx = ssl.create_default_context()
        ssl_ctx.check_hostname = False
        ssl_ctx.verify_mode = ssl.CERT_NONE
        async with ws_connect(ws_url, additional_headers=headers, open_timeout=10, proxy=None, ssl=ssl_ctx) as websocket:
            await websocket.close()
        return [
            CheckResult(
                name="listening_record.provider_handshake",
                ok=True,
                detail="websocket handshake succeeded",
                fatal=True,
            )
        ]
    except InvalidStatus as exc:
        response = exc.response
        body_text = ""
        if response is not None:
            try:
                body_bytes = bytes(response.body)
                body_text = body_bytes.decode("utf-8", errors="replace").strip()
            except Exception as body_exc:
                body_text = f"<body read failed: {body_exc}>"
            status = response.status_code
            headers_text = list(response.headers.raw_items())
        else:
            status = "unknown"
            headers_text = {}
        detail = f"status={status} headers={headers_text} body={body_text}"
        return [
            CheckResult(
                name="listening_record.provider_handshake",
                ok=False,
                detail=detail,
                fatal=True,
            )
        ]
    except InvalidHandshake as exc:
        return [
            CheckResult(
                name="listening_record.provider_handshake",
                ok=False,
                detail=f"invalid handshake: {exc}",
                fatal=True,
            )
        ]
    except Exception as exc:
        return [
            CheckResult(
                name="listening_record.provider_handshake",
                ok=False,
                detail=f"probe failed: {exc}",
                fatal=True,
            )
        ]


def _print_results(results: list[CheckResult]) -> None:
    for item in results:
        badge = "PASS" if item.ok else "FAIL"
        print(f"[{badge}] {item.name} - {item.detail}")


def _parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Verify Doubao model chain end-to-end",
        epilog=(
            "Auth reminder: --token expects Harmonix backend JWT. "
            "Do not pass WeChat access_token. "
            "Dev-only shortcut: if WECHAT_APP_ID is unset, call "
            "POST /api/v1/auth/wx_login with any code string to get a JWT."
        ),
    )
    parser.add_argument("--base-url", required=True, help="Backend API base URL, e.g. https://host/api/v1")
    parser.add_argument("--token", required=True, help="Bearer token for backend API")
    parser.add_argument("--user-id", required=True, type=int, help="User id for provider and backend checks")
    parser.add_argument("--audio-file", required=True, help="Path to short audio file (wav/mp3/m4a)")
    parser.add_argument("--provider-only", action="store_true", help="Run provider-level checks only")
    parser.add_argument("--backend-only", action="store_true", help="Run backend-level checks only")
    args = parser.parse_args()
    if args.provider_only and args.backend_only:
        parser.error("--provider-only and --backend-only cannot be used together")
    return args


async def _run(args: argparse.Namespace) -> int:
    audio_path = Path(args.audio_file)
    if not audio_path.exists() or not audio_path.is_file():
        print(f"[FAIL] input.audio_file - file not found: {audio_path}")
        return 1

    checks: list[CheckResult] = []

    if not args.backend_only:
        preflight = check_provider_local_config()
        checks.extend(preflight)
        preflight_failed = any((not item.ok) and item.fatal for item in preflight)
        if preflight_failed:
            checks.append(
                CheckResult(
                    name="provider.checks.skipped",
                    ok=False,
                    detail="provider API checks skipped due to local config preflight failure",
                    fatal=False,
                )
            )
        else:
            checks.extend(await check_llm_provider())
            checks.extend(await check_embedding_provider())
            checks.extend(await check_asr_provider(audio_path=audio_path, user_id=args.user_id))

    if not args.provider_only:
        checks.extend(await check_llm_backend(base_url=args.base_url, token=args.token))
        checks.extend(await check_asr_backend(base_url=args.base_url, token=args.token, audio_path=audio_path))
        checks.extend(await check_realtime_bootstrap(base_url=args.base_url, token=args.token))
        checks.extend(await check_listening_record_bootstrap(base_url=args.base_url, token=args.token))
        checks.extend(await check_listening_record_provider_handshake(base_url=args.base_url, token=args.token))

    _print_results(checks)
    has_fatal_failure = any((not item.ok) and item.fatal for item in checks)
    return 1 if has_fatal_failure else 0


def main() -> None:
    args = _parse_args()
    code = asyncio.run(_run(args))
    raise SystemExit(code)


if __name__ == "__main__":
    main()
