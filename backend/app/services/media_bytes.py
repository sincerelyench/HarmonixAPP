"""Identify an upload from its bytes. A declared MIME type is not enough."""

from __future__ import annotations


def sniff_media(payload: bytes) -> str | None:
    if len(payload) < 12:
        return None
    if payload[:3] == b"\xff\xd8\xff":
        return "image/jpeg"
    if payload[:8] == b"\x89PNG\r\n\x1a\n":
        return "image/png"
    if payload[:4] == b"RIFF" and payload[8:12] == b"WEBP":
        return "image/webp"
    if payload[:5] == b"%PDF-":
        return "application/pdf"
    if payload[:4] == b"\x1aE\xdf\xa3":
        return "video/webm"
    if payload[4:8] == b"ftyp":
        brand = payload[8:12]
        if brand in {b"heic", b"heix", b"heif", b"mif1", b"msf1"}:
            return "image/heic"
        return "video/mp4"
    return None


def media_allowed(allowed: frozenset[str], sniffed: str | None) -> bool:
    if sniffed is None:
        return False
    if sniffed in allowed:
        return True
    if sniffed == "video/mp4" and allowed & {"video/mp4", "video/quicktime", "video/x-m4v", "video/webm"}:
        return True
    if sniffed == "image/heic" and allowed & {"image/heic", "image/heif"}:
        return True
    return False
