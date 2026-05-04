from pathlib import Path

from app.config import Settings


def test_settings_env_file_points_to_repo_root_env() -> None:
    configured = Path(str(Settings.model_config.get("env_file"))).resolve()
    expected = Path(__file__).resolve().parents[2] / ".env"
    assert configured == expected
