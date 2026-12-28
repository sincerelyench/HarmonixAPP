/**
 * Call a configured face-compare service. A missing service, a failed call,
 * or any payload other than `{ matched: true }` is not a pass.
 */

export interface FaceCompareResult {
  available: boolean;
  matched: boolean;
  detail: string;
}

const SAVED_UNAVAILABLE =
  "照片和录像已保存。没有接上人脸比对服务，不能确认是本人，这些照片还不能使用。";
const NO_PASS = "比对服务没有给出通过结果，照片还不能使用。";
const MATCHED = "比对服务确认这些照片和录像是同一人。这些照片可以使用。";

export async function comparePerson(photos: Buffer[], video: Buffer): Promise<FaceCompareResult> {
  const url = process.env.FACE_COMPARE_URL?.trim() ?? "";
  if (!url || photos.length < 1 || video.length < 1) {
    return { available: false, matched: false, detail: SAVED_UNAVAILABLE };
  }
  try {
    const body = new FormData();
    photos.slice(0, 15).forEach((photo, index) => {
      body.append("photos", new Blob([new Uint8Array(photo)]), `photo-${index}.bin`);
    });
    body.append("video", new Blob([new Uint8Array(video)]), "liveness.bin");
    const headers: Record<string, string> = {};
    const key = process.env.FACE_COMPARE_KEY?.trim();
    if (key) headers.Authorization = `Bearer ${key}`;
    const response = await fetch(url, { method: "POST", body, headers });
    if (!response.ok) return { available: true, matched: false, detail: NO_PASS };
    const data = (await response.json()) as { matched?: unknown };
    if (data?.matched === true) return { available: true, matched: true, detail: MATCHED };
    return { available: true, matched: false, detail: NO_PASS };
  } catch {
    return { available: true, matched: false, detail: NO_PASS };
  }
}
