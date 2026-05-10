from importlib.util import module_from_spec, spec_from_file_location
import asyncio
from pathlib import Path
import sys


def _load_verify_module():
    script_path = Path(__file__).resolve().parents[1] / "scripts" / "verify_doubao_stack.py"
    spec = spec_from_file_location("verify_doubao_stack", script_path)
    assert spec is not None
    assert spec.loader is not None
    module = module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


def test_is_placeholder_value() -> None:
    module = _load_verify_module()

    assert module._is_placeholder_value("")
    assert module._is_placeholder_value("<doubao-ark-api-key>")
    assert module._is_placeholder_value("your_api_key")
    assert module._is_placeholder_value("change-me-secret")
    assert not module._is_placeholder_value("real-looking-token")


def test_provider_preflight_issues_detects_missing_or_placeholder() -> None:
    module = _load_verify_module()

    issues = module._provider_preflight_issues(
        {
            "DOUBAO_API_KEY": "<doubao-ark-api-key>",
            "DOUBAO_SPEECH_API_KEY": "",
            "DOUBAO_SPEECH_RESOURCE_ID": "resource-123",
        }
    )

    assert issues == ["DOUBAO_API_KEY", "DOUBAO_SPEECH_API_KEY"]


def test_provider_preflight_issues_pass_when_all_values_present() -> None:
    module = _load_verify_module()

    issues = module._provider_preflight_issues(
        {
            "DOUBAO_API_KEY": "ark-key",
            "DOUBAO_SPEECH_API_KEY": "speech-key",
            "DOUBAO_SPEECH_RESOURCE_ID": "resource-123",
        }
    )

    assert issues == []


def test_check_listening_record_bootstrap_requires_sauc_fields() -> None:
    module = _load_verify_module()

    async def _fake_request_json(**_kwargs):
        return 200, {
            "provider_session": {
                "ws_url": "wss://openspeech.bytedance.com/api/v3/sauc/bigmodel_nostream",
                "api_key": "sauc-key",
                "app_key": "app-key",
            }
        }

    module._request_json = _fake_request_json
    results = asyncio.run(module.check_listening_record_bootstrap("https://example.com/api/v1", "jwt"))

    assert len(results) == 1
    assert results[0].name == "listening_record.bootstrap"
    assert not results[0].ok
    assert results[0].detail == "missing=resource_id"


def test_check_listening_record_bootstrap_accepts_complete_sauc_fields() -> None:
    module = _load_verify_module()

    async def _fake_request_json(**_kwargs):
        return 200, {
            "provider_session": {
                "ws_url": "wss://openspeech.bytedance.com/api/v3/sauc/bigmodel_nostream",
                "api_key": "sauc-key",
                "app_key": "app-key",
                "resource_id": "volc.seedasr.sauc.duration",
            }
        }

    module._request_json = _fake_request_json
    results = asyncio.run(module.check_listening_record_bootstrap("https://example.com/api/v1", "jwt"))

    assert len(results) == 1
    assert results[0].name == "listening_record.bootstrap"
    assert results[0].ok
    assert results[0].detail == "fields complete"


def test_check_listening_record_provider_handshake_reports_bootstrap_failure() -> None:
    module = _load_verify_module()

    async def _fake_request_json(**_kwargs):
        return 503, {"detail": {"code": "PROVIDER_NOT_CONFIGURED"}}

    module._request_json = _fake_request_json
    results = asyncio.run(module.check_listening_record_provider_handshake("https://example.com/api/v1", "jwt"))

    assert len(results) == 1
    assert results[0].name == "listening_record.provider_handshake"
    assert not results[0].ok
    assert results[0].detail == "bootstrap status=503 payload={'detail': {'code': 'PROVIDER_NOT_CONFIGURED'}}"


def test_check_listening_record_provider_handshake_reports_missing_fields() -> None:
    module = _load_verify_module()

    async def _fake_request_json(**_kwargs):
        return 200, {
            "provider_session": {
                "ws_url": "wss://openspeech.bytedance.com/api/v3/sauc/bigmodel_nostream",
                "api_key": "sauc-key",
            }
        }

    module._request_json = _fake_request_json
    results = asyncio.run(module.check_listening_record_provider_handshake("https://example.com/api/v1", "jwt"))

    assert len(results) == 1
    assert results[0].name == "listening_record.provider_handshake"
    assert not results[0].ok
    assert results[0].detail == "bootstrap payload missing ws_url/api_key/app_key/resource_id"
