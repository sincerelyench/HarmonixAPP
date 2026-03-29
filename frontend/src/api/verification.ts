import { apiRequest, ApiError, API_BASE_URL, type ApiErrorPayload } from "./client";

export async function getVerifyStatus(userId: number) {
  return apiRequest<{ user_id: number; documents: { doc_type: string; status: string; reviewer_note?: string | null }[] }>(
    `/verify/status/${userId}`
  );
}

export async function uploadVerifyDocument(userId: number, docType: string, file: File) {
  const formData = new FormData();
  formData.append("file", file);
  const url = `${API_BASE_URL}/verify/upload?user_id=${encodeURIComponent(String(userId))}&doc_type=${encodeURIComponent(docType)}`;
  // multipart/form-data upload — cannot use apiRequest (which forces JSON Content-Type),
  // but we replicate its error-handling so callers always receive ApiError.
  const response = await fetch(url, {
    method: "POST",
    body: formData,
  });
  if (!response.ok) {
    const raw = await response.text();
    let payload: ApiErrorPayload | null = null;
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as { detail?: ApiErrorPayload | string };
        if (typeof parsed?.detail === "string") {
          payload = { message: parsed.detail };
        } else if (parsed?.detail && typeof parsed.detail === "object") {
          payload = parsed.detail as ApiErrorPayload;
        }
      } catch {
        payload = null;
      }
    }
    throw new ApiError(response.status, payload, raw);
  }
  return response.json() as Promise<{ doc_id: number; status: string; file_url: string }>;
}
