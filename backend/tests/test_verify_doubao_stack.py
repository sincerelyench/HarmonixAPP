from importlib.util import module_from_spec, spec_from_file_location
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
