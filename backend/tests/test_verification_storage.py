"""Unit tests for COS/MinIO storage helpers in verification_service."""

from __future__ import annotations

import pytest

from app.services.verification_service import VerificationService, cos_configured


@pytest.mark.smoke
def test_cos_configured_false_when_secrets_empty(monkeypatch) -> None:
    from app.services import verification_service as vs

    monkeypatch.setattr(vs.settings, "cos_secret_id", "")
    monkeypatch.setattr(vs.settings, "cos_secret_key", "")
    assert cos_configured() is False


def test_cos_configured_true_when_secrets_present(monkeypatch) -> None:
    from app.services import verification_service as vs

    monkeypatch.setattr(vs.settings, "cos_secret_id", "AKIDxxx")
    monkeypatch.setattr(vs.settings, "cos_secret_key", "secret")
    assert cos_configured() is True


def test_parse_storage_ref_cos_scheme() -> None:
    backend, bucket, key = VerificationService.parse_storage_ref(
        "cos://private-bucket/101/id_card/abc.jpg"
    )
    assert backend == "cos"
    assert bucket == "private-bucket"
    assert key == "101/id_card/abc.jpg"


def test_parse_storage_ref_virtual_hosted_cos() -> None:
    backend, bucket, key = VerificationService.parse_storage_ref(
        "https://harmonix-docs.cos.ap-guangzhou.myqcloud.com/101/avatar/x.png"
    )
    assert backend == "cos"
    assert bucket == "harmonix-docs"
    assert key == "101/avatar/x.png"


def test_parse_storage_ref_minio_path() -> None:
    backend, bucket, key = VerificationService.parse_storage_ref(
        "http://minio:9000/harmonix-docs/101/photo/a.jpg"
    )
    assert backend == "minio"
    assert bucket == "harmonix-docs"
    assert key == "101/photo/a.jpg"


def test_public_cos_url_uses_cdn(monkeypatch) -> None:
    from app.services import verification_service as vs

    svc = VerificationService()
    monkeypatch.setattr(vs.settings, "cos_cdn_domain", "cdn.example.com")
    monkeypatch.setattr(vs.settings, "cos_scheme", "https")
    url = svc._public_cos_url("bucket", "u/avatar/a.jpg")
    assert url == "https://cdn.example.com/u/avatar/a.jpg"
