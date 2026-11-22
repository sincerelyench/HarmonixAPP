/** Identify a stored upload from its bytes. A declared MIME type is not enough. */

export function sniffMedia(payload: Buffer): string | null {
  if (payload.length < 12) return null;
  if (payload[0] === 0xff && payload[1] === 0xd8 && payload[2] === 0xff) return "image/jpeg";
  if (payload.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return "image/png";
  }
  if (payload.subarray(0, 4).toString("ascii") === "RIFF" && payload.subarray(8, 12).toString("ascii") === "WEBP") {
    return "image/webp";
  }
  if (payload.subarray(0, 5).toString("ascii") === "%PDF-") return "application/pdf";
  if (payload[0] === 0x1a && payload[1] === 0x45 && payload[2] === 0xdf && payload[3] === 0xa3) {
    return "video/webm";
  }
  if (payload.subarray(4, 8).toString("ascii") === "ftyp") {
    const brand = payload.subarray(8, 12).toString("ascii");
    if (brand === "heic" || brand === "heif" || brand === "mif1" || brand === "msf1") return "image/heic";
    return "video/mp4";
  }
  return null;
}

const IMAGE = new Set(["image/jpeg", "image/png", "image/webp", "image/heic"]);
const FILE = new Set([...IMAGE, "application/pdf"]);
const VIDEO = new Set(["video/mp4", "video/webm"]);

export function mediaAllowed(kind: "image" | "video" | "file" | "camera", mime: string): boolean {
  if (kind === "image" || kind === "camera") return IMAGE.has(mime);
  if (kind === "video") return VIDEO.has(mime);
  return FILE.has(mime);
}
