"""Face comparison for life photos and a liveness video.

A missing service, a failed call, or any body other than ``{"matched": true}``
is not a pass. This module never invents a match.
"""

from __future__ import annotations

import json
import uuid
from urllib.error import URLError
from urllib.request import Request, urlopen

from app.config import get_settings

settings = get_settings()

SAVED_UNAVAILABLE = "照片和录像已保存。没有接上人脸比对服务，不能确认是本人，这些照片还不能使用。"
NO_PASS = "比对服务没有给出通过结果，照片还不能使用。"
MATCHED_NOTE = "人脸比对确认是同一人"
MATCHED_DETAIL = "比对服务确认这些照片和录像是同一人。这些照片可以使用。"


def compare_person(photos: list[bytes], video: bytes) -> dict[str, object]:
    url = settings.face_compare_url.strip()
    if not url or not photos or not video:
        return {"available": False, "matched": False, "detail": SAVED_UNAVAILABLE}
    try:
        payload = _multipart(photos[:15], video)
        headers = {"Content-Type": payload[0]}
        key = settings.face_compare_key.strip()
        if key:
            headers["Authorization"] = f"Bearer {key}"
        request = Request(url, data=payload[1], headers=headers, method="POST")
        with urlopen(request, timeout=20) as response:
            raw = response.read()
        data = json.loads(raw.decode("utf-8"))
    except (URLError, TimeoutError, OSError, json.JSONDecodeError, UnicodeError, ValueError):
        return {"available": True, "matched": False, "detail": NO_PASS}
    if isinstance(data, dict) and data.get("matched") is True:
        return {"available": True, "matched": True, "detail": MATCHED_DETAIL}
    return {"available": True, "matched": False, "detail": NO_PASS}


def _multipart(photos: list[bytes], video: bytes) -> tuple[str, bytes]:
    boundary = uuid.uuid4().hex
    chunks: list[bytes] = []

    def add(name: str, filename: str, data: bytes) -> None:
        chunks.append(f"--{boundary}\r\n".encode())
        chunks.append(
            f'Content-Disposition: form-data; name="{name}"; filename="{filename}"\r\n'.encode()
        )
        chunks.append(b"Content-Type: application/octet-stream\r\n\r\n")
        chunks.append(data)
        chunks.append(b"\r\n")

    for index, photo in enumerate(photos):
        add("photos", f"photo-{index}.bin", photo)
    add("video", "liveness.bin", video)
    chunks.append(f"--{boundary}--\r\n".encode())
    return f"multipart/form-data; boundary={boundary}", b"".join(chunks)
