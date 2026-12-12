import io
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request


BASE_URL = os.getenv("BACKEND_BASE_URL", "http://localhost:8000/api/v1")
ADMIN_KEY = os.getenv("ADMIN_REVIEW_KEY", "change-me")


def request_json(
    method: str,
    path: str,
    body: dict | None = None,
    query: dict | None = None,
    headers: dict | None = None,
) -> dict:
    url = f"{BASE_URL}{path}"
    if query:
        url = f"{url}?{urllib.parse.urlencode(query)}"

    payload = None
    req_headers = {"Content-Type": "application/json"}
    if headers:
        req_headers.update(headers)
    if body is not None:
        payload = json.dumps(body).encode("utf-8")

    request = urllib.request.Request(
        url=url, data=payload, headers=req_headers, method=method
    )
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            raw = response.read().decode("utf-8")
            return json.loads(raw) if raw else {}
    except urllib.error.HTTPError as exc:
        raw = exc.read().decode("utf-8") if exc.fp else ""
        raise RuntimeError(f"{method} {path} failed: {exc.code} {raw}") from exc
    except urllib.error.URLError as exc:
        raise RuntimeError(f"{method} {path} failed: {exc}") from exc


def login_as(code: str) -> tuple[int, str]:
    payload = request_json("POST", "/auth/wx_login", {"code": code})
    user_id = int(payload["user_id"])
    token = str(payload["access_token"])
    return user_id, token


def upload_file(
    path: str,
    fields: dict[str, str],
    file_field: str,
    filename: str,
    content: bytes,
    content_type: str,
    headers: dict | None = None,
) -> dict:
    boundary = "----ErosBoundary7MA4YWxkTrZu0gW"
    body = io.BytesIO()

    for key, value in fields.items():
        body.write(f"--{boundary}\r\n".encode("utf-8"))
        body.write(
            f'Content-Disposition: form-data; name="{key}"\r\n\r\n'.encode("utf-8")
        )
        body.write(value.encode("utf-8"))
        body.write(b"\r\n")

    body.write(f"--{boundary}\r\n".encode("utf-8"))
    body.write(
        f'Content-Disposition: form-data; name="{file_field}"; filename="{filename}"\r\n'.encode(
            "utf-8"
        )
    )
    body.write(f"Content-Type: {content_type}\r\n\r\n".encode("utf-8"))
    body.write(content)
    body.write(b"\r\n")
    body.write(f"--{boundary}--\r\n".encode("utf-8"))

    req_headers = {"Content-Type": f"multipart/form-data; boundary={boundary}"}
    if headers:
        req_headers.update(headers)

    request = urllib.request.Request(
        url=f"{BASE_URL}{path}",
        data=body.getvalue(),
        headers=req_headers,
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            raw = response.read().decode("utf-8")
            return json.loads(raw) if raw else {}
    except urllib.error.HTTPError as exc:
        raw = exc.read().decode("utf-8") if exc.fp else ""
        raise RuntimeError(f"POST {path} upload failed: {exc.code} {raw}") from exc


def main() -> int:
    print("[1/10] login two stable openids (no seeded demo personas)")
    user_a, token_a = login_as("smoke_e2e_user_a")
    user_b, token_b = login_as("smoke_e2e_user_b")

    print("[2/10] onboard users")
    request_json(
        "POST",
        "/user/onboard",
        {
            "chat_history": "我重视稳定关系，也希望伴侣能真诚沟通。平时喜欢运动和读书，期待两年内结婚。",
        },
        headers={"Authorization": f"Bearer {token_a}"},
    )
    request_json(
        "POST",
        "/user/onboard",
        {
            "chat_history": "我喜欢有边界感但能表达情绪的人，生活方式偏平衡，重视家庭和责任，计划三年内成家。",
        },
        headers={"Authorization": f"Bearer {token_b}"},
    )

    print("[3/10] read user profile")
    profile = request_json(
        "GET", f"/user/{user_a}", headers={"Authorization": f"Bearer {token_a}"}
    )
    if profile.get("id") != user_a:
        raise RuntimeError("user profile assertion failed")

    print("[4/10] fetch matches")
    matches_payload = request_json(
        "GET", "/match/", headers={"Authorization": f"Bearer {token_a}"}
    )
    matches = matches_payload.get("matches", [])
    if not matches:
        raise RuntimeError("expected at least one match")

    selected = next((m for m in matches if m.get("candidate_user_id") == user_b), None)
    if selected is None:
        selected = matches[0]
    match_id = int(selected["id"])

    print("[5/10] confirm match interest")
    request_json(
        "POST",
        f"/match/{match_id}/confirm",
        headers={"Authorization": f"Bearer {token_a}"},
    )
    request_json(
        "POST",
        f"/match/{match_id}/confirm",
        headers={"Authorization": f"Bearer {token_b}"},
    )

    print("[6/10] decision analysis")
    decision = request_json(
        "GET",
        f"/decision/{match_id}",
        headers={"Authorization": f"Bearer {token_a}"},
    )
    if "eligible_for_heartbeat" not in decision:
        raise RuntimeError("decision payload assertion failed")

    print("[7/10] heartbeat confirmation user A")
    hb1 = request_json(
        "POST",
        f"/decision/{match_id}/heartbeat",
        headers={"Authorization": f"Bearer {token_a}"},
    )
    if user_a not in hb1.get("confirmed_user_ids", []):
        raise RuntimeError("heartbeat confirmation for user A failed")

    print("[8/10] heartbeat confirmation user B")
    hb2 = request_json(
        "POST",
        f"/decision/{match_id}/heartbeat",
        headers={"Authorization": f"Bearer {token_b}"},
    )
    if hb2.get("status") != "heartbeat":
        raise RuntimeError("heartbeat final status assertion failed")

    print("[9/10] chat suggest")
    suggest = request_json(
        "POST",
        "/chat/suggest",
        {
            "match_id": match_id,
            "user_message": "我想跟对方约周末见面，但怕太唐突。",
        },
        headers={"Authorization": f"Bearer {token_a}"},
    )
    if not suggest.get("suggestion"):
        raise RuntimeError("chat suggestion assertion failed")

    print("[10/10] verification upload/status/review")
    upload = upload_file(
        "/verify/upload?doc_type=photo",
        fields={},
        file_field="file",
        filename="selfie.txt",
        content=b"demo verification content",
        content_type="text/plain",
        headers={"Authorization": f"Bearer {token_a}"},
    )
    doc_id = upload.get("doc_id")
    if not doc_id:
        raise RuntimeError("verification upload assertion failed")

    _ = request_json(
        "GET", f"/verify/status/{user_a}", headers={"Authorization": f"Bearer {token_a}"}
    )
    review = request_json(
        "PATCH",
        f"/verify/{doc_id}/review",
        body={"status": "approved", "reviewer_note": "looks good"},
        headers={"X-Admin-Key": ADMIN_KEY},
    )
    if review.get("status") != "approved":
        raise RuntimeError("verification review assertion failed")

    print("smoke e2e passed")
    print(
        f"tip: stream test -> {BASE_URL}/chat/stream?match_id={match_id}&prompt=给我一个开场建议"
    )
    _ = ADMIN_KEY
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as exc:
        print(f"smoke e2e failed: {exc}", file=sys.stderr)
        raise SystemExit(1)
