"use client";

import { useEffect, useState } from "react";
import { apiPath } from "@/lib/base-path";
import type { AuthSectionView, AuthSlotView } from "@/lib/authenticity";
import { PHOTO_MAX } from "@/lib/authenticity";

async function postUpload(slotKey: string, file: Blob, fileName: string, op: "add-photo" | "set-file") {
  const form = new FormData();
  form.set("op", op);
  if (op === "set-file") form.set("slot", slotKey);
  form.set("file", file, fileName);
  const response = await fetch(apiPath("/api/profile/authenticity/upload"), {
    method: "POST",
    credentials: "include",
    body: form,
  });
  const data = (await response.json()) as { error?: string; sections?: AuthSectionView[] };
  if (!response.ok) throw new Error(data.error || "上传失败");
  return data.sections ?? [];
}

function SavedFiles({ files }: { files: AuthSlotView["files"] }) {
  if (!files.length) return null;
  return (
    <div className="mt-2 flex flex-col gap-2">
      {files.map((file) => (
        <a
          key={file.id}
          href={apiPath(`/api/profile/authenticity/file/${file.id}`)}
          target="_blank"
          rel="noreferrer"
          className="text-[11px] text-[#B5A8F7] underline"
        >
          {file.mime.startsWith("image/") ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={apiPath(`/api/profile/authenticity/file/${file.id}`)}
              alt={file.name}
              className="mb-1 h-16 w-16 rounded object-cover"
            />
          ) : null}
          查看已保存：{file.name}
        </a>
      ))}
    </div>
  );
}

async function postOp(body: Record<string, unknown>) {
  const response = await fetch(apiPath("/api/profile/authenticity"), {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await response.json()) as { error?: string; sections?: AuthSectionView[] };
  if (!response.ok) throw new Error(data.error || "提交失败");
  return data.sections ?? [];
}

export function AuthenticityPanel() {
  const [sections, setSections] = useState<AuthSectionView[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const response = await fetch(apiPath("/api/profile/authenticity"), {
          credentials: "include",
          cache: "no-store",
        });
        if (!response.ok) return;
        const data = (await response.json()) as { sections?: AuthSectionView[] };
        if (!cancelled) setSections(data.sections ?? []);
      } catch {
        if (!cancelled) setError("真实性资料暂时没有读到");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function upload(slotKey: string, file: Blob, fileName: string, op: "add-photo" | "set-file") {
    setBusy(slotKey);
    setError("");
    try {
      setSections(await postUpload(slotKey, file, fileName, op));
    } catch (err) {
      setError(err instanceof Error ? err.message : "上传失败");
    } finally {
      setBusy("");
    }
  }

  async function run(slotKey: string, body: Record<string, unknown>) {
    setBusy(slotKey);
    setError("");
    try {
      setSections(await postOp(body));
    } catch (err) {
      setError(err instanceof Error ? err.message : "提交失败");
    } finally {
      setBusy("");
    }
  }

  return (
    <div id="authenticity" className="mb-6 space-y-3">
      <div className="px-1">
        <h3 className="text-sm font-medium text-[#F5F7FF]">真实性资料</h3>
        <p className="mt-1 text-xs leading-relaxed text-[#a5adc2]">
          提交后为待审状态，不自动通过。
        </p>
      </div>
      {error && <p className="rounded-lg bg-red-500/10 px-3 py-2 text-xs text-red-400">{error}</p>}
      {sections.map((section) => (
        <section key={section.id} className="rounded-2xl border border-white/5 bg-white/[0.03] p-4">
          <div className="flex items-start justify-between gap-3">
            <h4 className="text-sm font-medium text-[#F5F7FF]">{section.title}</h4>
            <span className="shrink-0 text-xs text-[#B5A8F7]">{section.status}</span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[#a5adc2]">{section.summary}</p>
          <details className="mt-2">
            <summary className="cursor-pointer text-xs text-[#B5A8F7]">查看要求</summary>
            <ol className="mt-2 list-decimal space-y-1 pl-4 text-xs leading-relaxed text-[#C9C3D4]">
              {section.steps.map((step) => <li key={step}>{step}</li>)}
            </ol>
            {section.submit.length > 0 && (
              <ul className="mt-2 space-y-1 text-xs text-[#F5F7FF]">
                {section.submit.map((item) => <li key={item}>提交：{item}</li>)}
              </ul>
            )}
            {section.exampleLines.length > 0 && (
              <div className="mt-2 rounded-xl border border-dashed border-white/10 bg-black/20 p-3">
                {section.exampleTitle && <p className="text-xs text-[#B5A8F7]">{section.exampleTitle}</p>}
                {section.exampleLines.map((line) => (
                  <p key={line} className="mt-1 font-mono text-xs text-[#F5F7FF]">{line}</p>
                ))}
                {section.exampleNote && <p className="mt-2 text-[11px] text-[#a5adc2]">{section.exampleNote}</p>}
              </div>
            )}
          </details>
          <div className="mt-3 space-y-3">
            {section.slots.map((item) => (
              <SlotControl
                key={item.key}
                sectionId={section.id}
                slot={item}
                photoCount={section.photoCount}
                busy={busy === item.key}
                onError={setError}
                onRun={(body) => run(item.key, body)}
                onUpload={(file, fileName, op) => upload(item.key, file, fileName, op)}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function SlotControl({
  sectionId,
  slot,
  photoCount,
  busy,
  onError,
  onRun,
  onUpload,
}: {
  sectionId: string;
  slot: AuthSlotView;
  photoCount: number | null;
  busy: boolean;
  onError: (message: string) => void;
  onRun: (body: Record<string, unknown>) => Promise<void>;
  onUpload: (file: Blob, fileName: string, op: "add-photo" | "set-file") => Promise<void>;
}) {
  const [code, setCode] = useState(slot.accept === "text" ? slot.fileName : "");

  if (slot.accept === "text") {
    return (
      <div className="rounded-lg border border-white/10 px-3 py-2">
        <p className="text-xs leading-relaxed text-[#C9C3D4]">{slot.guide}</p>
        <div className="mt-2 flex gap-2">
          <input
            value={code}
            onChange={(event) => setCode(event.target.value)}
            placeholder="备案表上的在线验证码"
            maxLength={40}
            className="min-w-0 flex-1 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-[#F5F7FF] outline-none"
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => void onRun({ op: "set-education-code", code })}
            className="rounded-lg bg-[#B5A8F7] px-3 py-2 text-xs text-[#080b16] disabled:opacity-50"
          >
            {busy ? "提交中" : slot.action}
          </button>
        </div>
      </div>
    );
  }

  const accept = slot.accept === "image" ? "image/*" : "image/*,application/pdf";
  const capture = slot.accept === "image" && (slot.key === "property" || slot.key === "vehicle" || slot.key === "workBadge")
    ? "environment"
    : undefined;

  async function captureFace() {
    if (!navigator.mediaDevices?.getUserMedia) {
      onError("当前浏览器打不开摄像头，不能做人脸识别，也不会记成已通过");
      return;
    }
    let stream: MediaStream | null = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false });
      const video = document.createElement("video");
      video.srcObject = stream;
      video.muted = true;
      await video.play();
      await new Promise((resolve) => window.setTimeout(resolve, 600));
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;
      canvas.getContext("2d")?.drawImage(video, 0, 0);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg"));
      if (!blob || blob.size <= 0) {
        onError("没有拍到正脸");
        return;
      }
      await onUpload(blob, "人脸识别.jpg", "set-file");
    } catch {
      onError("没有打开摄像头，人脸识别没有提交");
    } finally {
      stream?.getTracks().forEach((track) => track.stop());
    }
  }

  async function recordFromCamera() {
    if (!navigator.mediaDevices?.getUserMedia) {
      onError("当前浏览器打不开摄像头，请改用手机或换一台设备录制");
      return;
    }
    let stream: MediaStream | null = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false });
      const recorder = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      const blob = await new Promise<Blob>((resolve, reject) => {
        recorder.ondataavailable = (event) => {
          if (event.data.size > 0) chunks.push(event.data);
        };
        recorder.onerror = () => reject(new Error("录像失败"));
        recorder.onstop = () => resolve(new Blob(chunks, { type: recorder.mimeType || "video/webm" }));
        recorder.start();
        window.setTimeout(() => {
          if (recorder.state !== "inactive") recorder.stop();
        }, 8000);
      });
      if (blob.size <= 0) {
        onError("没有录到画面");
        return;
      }
      await onUpload(blob, "摄像头录像.webm", "set-file");
    } catch {
      onError("没有打开摄像头，录像没有提交");
    } finally {
      stream?.getTracks().forEach((track) => track.stop());
    }
  }

  if (slot.accept === "video" || slot.accept === "camera") {
    return (
      <div className="rounded-lg border border-white/10 px-3 py-2 text-xs text-[#F5F7FF]">
        <p className="leading-relaxed text-[#C9C3D4]">{slot.guide}</p>
        <button
          type="button"
          disabled={busy}
          onClick={() => void (slot.accept === "camera" ? captureFace() : recordFromCamera())}
          className="mt-2 rounded-md bg-[#B5A8F7] px-2 py-1 text-[11px] text-[#080b16] disabled:opacity-50"
        >
          {busy ? "提交中" : slot.action}
        </button>
        <p className="mt-1 text-[11px] text-[#a5adc2]">
          {slot.present ? "已保存" : "未提交"}
        </p>
        <SavedFiles files={slot.files} />
      </div>
    );
  }

  return (
    <label className="block rounded-lg border border-white/10 px-3 py-2 text-xs text-[#F5F7FF]">
      <p className="leading-relaxed text-[#C9C3D4]">{slot.guide}</p>
      <span className="mt-2 flex items-center justify-between gap-3">
        <span>
          {slot.action}
          {slot.present ? " · 已保存" : " · 未提交"}
          {sectionId === "photos" && slot.key === "photos" && photoCount !== null
            ? ` · ${photoCount}/${PHOTO_MAX}`
            : ""}
        </span>
        <input
            type="file"
            accept={accept}
            capture={capture}
            multiple={slot.key === "photos"}
            disabled={busy}
            className="max-w-[8rem] text-[11px]"
            onChange={(event) => {
              const files = Array.from(event.target.files ?? []);
              event.target.value = "";
              if (files.length === 0) return;
              if (slot.key === "photos") {
                const room = PHOTO_MAX - (photoCount ?? 0);
                if (room <= 0 || files.length > room) {
                  onError(`照片最多 ${PHOTO_MAX} 张`);
                  return;
                }
                void (async () => {
                  for (const file of files) {
                    if (file.size <= 0) {
                      onError("至少上传 1 张照片");
                      return;
                    }
                    await onUpload(file, file.name, "add-photo");
                  }
                })();
                return;
              }
              const file = files[0];
              if (!file || file.size <= 0) return;
              void onUpload(file, file.name, "set-file");
            }}
          />
        </span>
        <SavedFiles files={slot.files} />
    </label>
  );
}
