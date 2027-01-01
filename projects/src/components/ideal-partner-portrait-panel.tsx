"use client";

import { useRef, useState } from "react";
import {
  COMPARE_DIMENSIONS,
  applyComparePick,
  applyFreeText,
  idealPortraitPhotoSrc,
  portraitReady,
  portraitSummaryLine,
  resolveSamplePhotoGender,
  setPortraitWorkMode,
  type CompareDimensionId,
  type IdealPartnerPortraitPrefs,
  type PortraitWorkMode,
} from "@/lib/ideal-partner-portrait";

type Props = {
  prefs: IdealPartnerPortraitPrefs;
  onChange: (next: IdealPartnerPortraitPrefs) => void;
  onPersist: (next: IdealPartnerPortraitPrefs) => void;
  onSeedChat?: (text: string) => void;
  /** Viewer gender from profile / demo user — drives opposite-sex sample photos */
  viewerGender?: string | null;
  /** Map public path through app base (/ha2, /spa, …) */
  withBasePath?: (path: string) => string;
};

export function IdealPartnerPortraitPanel({
  prefs,
  onChange,
  onPersist,
  onSeedChat,
  viewerGender = null,
  withBasePath = (p) => p,
}: Props) {
  const [dimIndex, setDimIndex] = useState(0);
  const [hint, setHint] = useState<string | null>(null);
  const uploadRef = useRef<HTMLInputElement>(null);
  const dim = COMPARE_DIMENSIONS[dimIndex] ?? COMPARE_DIMENSIONS[0];
  const ready = portraitReady(prefs);
  const sampleSide = resolveSamplePhotoGender(viewerGender);

  function switchMode(mode: PortraitWorkMode) {
    const next = setPortraitWorkMode(prefs, mode);
    onChange(next);
    onPersist(next);
  }

  function pickOption(choice: "A" | "B", label: string) {
    const next = applyComparePick(prefs, dim.id, choice, label);
    onChange(next);
    onPersist(next);
    setHint(`已记下：${dim.title} → ${label}`);
    onSeedChat?.(`对比「${dim.title}」我更倾向「${label}」`);
    if (dimIndex < COMPARE_DIMENSIONS.length - 1) {
      setDimIndex((i) => Math.min(i + 1, COMPARE_DIMENSIONS.length - 1));
    }
  }

  function onUploadFile(file: File | undefined, dimensionId: CompareDimensionId) {
    if (!file) return;
    if (file.size > 1.5 * 1024 * 1024) {
      setHint("照片过大（请选小于约 1.5MB 的图片）");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : "";
      if (!dataUrl) {
        setHint("读取照片失败");
        return;
      }
      const label = "上传参考图（偏好锚点）";
      const next = applyComparePick(prefs, dimensionId, "upload", label, dataUrl);
      onChange(next);
      onPersist(next);
      setHint(
        `已用上传图作为「${COMPARE_DIMENSIONS.find((d) => d.id === dimensionId)?.title}」参考`,
      );
      onSeedChat?.(
        `我上传了一张喜欢的人的参考照片，作为「${COMPARE_DIMENSIONS.find((d) => d.id === dimensionId)?.title}」偏好锚点`,
      );
    };
    reader.onerror = () => setHint("读取照片失败");
    reader.readAsDataURL(file);
  }

  return (
    <div className="mx-5 mb-2 shrink-0 rounded-2xl bg-white/5 px-3 py-2.5">
      <div className="flex items-center gap-2">
        <p className="min-w-0 flex-1 truncate text-xs text-[#F5F7FF]">
          理想对象（画像）
          {ready ? ` · ${portraitSummaryLine(prefs)}` : " · 照片对比或文字举例"}
        </p>
      </div>

      <div className="mt-2 flex gap-1.5">
        {(
          [
            { id: "compare" as const, label: "对比选择" },
            { id: "describe" as const, label: "文字描述" },
          ] as const
        ).map((tab) => {
          const on = prefs.workMode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => switchMode(tab.id)}
              className={`rounded-full px-3 py-1 text-[11px] transition-colors ${
                on
                  ? "bg-[#B5A8F7] font-semibold text-[#080b16]"
                  : "bg-white/10 text-[#a5adc2]"
              }`}
              aria-pressed={on}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {prefs.workMode === "compare" ? (
        <div className="mt-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] text-[#a5adc2]">
              {dim.title} · {dim.prompt}
            </p>
            <p className="shrink-0 text-[10px] text-[#6B6578]">
              {dimIndex + 1}/{COMPARE_DIMENSIONS.length}
            </p>
          </div>
          {dim.kind === "photo" ? (
            <p className="text-[10px] text-[#6B6578]">
              样本为真实{sampleSide === "female" ? "女性" : "男性"}照片（按你的性别匹配异性）·
              Unsplash 可商用素材
            </p>
          ) : (
            <p className="text-[10px] text-[#6B6578]">本维用具体文字例子，不配图</p>
          )}

          {dim.kind === "photo" ? (
            <div className="grid grid-cols-2 gap-2">
              {dim.options.map((opt) => {
                const selected = prefs.picks[dim.id]?.choice === opt.id;
                const src = idealPortraitPhotoSrc(
                  viewerGender,
                  dim.id as "appearance" | "body",
                  opt.id,
                  withBasePath,
                );
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => pickOption(opt.id, opt.label)}
                    className={`overflow-hidden rounded-xl text-left transition ${
                      selected ? "ring-2 ring-[#B5A8F7]" : "ring-1 ring-white/10"
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={src}
                      alt={`${opt.label}样本`}
                      className="h-36 w-full object-cover"
                      loading="lazy"
                    />
                    <div className="bg-black/25 px-2 py-1.5">
                      <p className="text-[11px] font-medium text-[#F5F7FF]">
                        {opt.id}. {opt.label}
                      </p>
                      <p className="text-[10px] leading-snug text-[#a5adc2]">{opt.hint}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="space-y-2">
              {dim.options.map((opt) => {
                const selected = prefs.picks[dim.id]?.choice === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => pickOption(opt.id, opt.label)}
                    className={`w-full rounded-xl px-3 py-2.5 text-left transition ${
                      selected
                        ? "bg-[#B5A8F7]/20 ring-2 ring-[#B5A8F7]"
                        : "bg-white/5 ring-1 ring-white/10"
                    }`}
                  >
                    <p className="text-[12px] font-medium text-[#F5F7FF]">
                      {opt.id}. {opt.label}
                    </p>
                    <p className="mt-1 text-[11px] leading-relaxed text-[#a5adc2]">
                      {opt.hint}
                    </p>
                  </button>
                );
              })}
            </div>
          )}

          {dim.allowUpload && dim.kind === "photo" ? (
            <>
              <input
                ref={uploadRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  onUploadFile(file, dim.id);
                }}
              />
              <button
                type="button"
                onClick={() => uploadRef.current?.click()}
                className="flex w-full items-center gap-3 rounded-xl bg-white/5 px-3 py-2 text-left"
              >
                {prefs.picks[dim.id]?.choice === "upload" &&
                prefs.picks[dim.id]?.uploadDataUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={prefs.picks[dim.id]!.uploadDataUrl}
                    alt=""
                    className="h-10 w-10 rounded-lg object-cover"
                  />
                ) : (
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 text-[10px] text-[#a5adc2]">
                    上传
                  </div>
                )}
                <div>
                  <p className="text-[11px] text-[#B5A8F7]">上传喜欢的人作参考</p>
                  <p className="text-[10px] text-[#6B6578]">
                    本机预览锚点 · 未接对象存储时仅本地（stub）
                  </p>
                </div>
              </button>
            </>
          ) : null}

          <div className="flex gap-2">
            <button
              type="button"
              disabled={dimIndex <= 0}
              onClick={() => setDimIndex((i) => Math.max(0, i - 1))}
              className="rounded-full px-2.5 py-1 text-[11px] text-[#a5adc2] disabled:opacity-30"
            >
              上一组
            </button>
            <button
              type="button"
              disabled={dimIndex >= COMPARE_DIMENSIONS.length - 1}
              onClick={() =>
                setDimIndex((i) => Math.min(COMPARE_DIMENSIONS.length - 1, i + 1))
              }
              className="rounded-full px-2.5 py-1 text-[11px] text-[#B5A8F7] disabled:opacity-30"
            >
              下一组
            </button>
            <button
              type="button"
              onClick={() => switchMode("describe")}
              className="ml-auto rounded-full px-2.5 py-1 text-[11px] text-[#a5adc2]"
            >
              改用文字描述
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-2.5 space-y-2">
          <p className="text-[11px] text-[#a5adc2]">
            用你自己的话描述喜欢的人。觉得难写时，可切回照片对比或文字举例。
          </p>
          <textarea
            value={prefs.freeText}
            onChange={(e) => onChange(applyFreeText(prefs, e.target.value))}
            onBlur={() => onPersist(prefs)}
            rows={3}
            maxLength={1200}
            placeholder="外貌、身材、性格、生活节奏、价值观…"
            className="w-full rounded-xl bg-white/5 px-3 py-2 text-sm text-[#F5F7FF] outline-none placeholder:text-[#6B6578] focus:ring-1 focus:ring-[#B5A8F7]/40"
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onPersist(prefs);
                setHint("已保存文字描述");
                if (prefs.freeText.trim()) {
                  onSeedChat?.(`我想找的人大致是：${prefs.freeText.trim().slice(0, 200)}`);
                }
              }}
              className="rounded-full bg-[#B5A8F7] px-3 py-1 text-[11px] font-semibold text-[#080b16]"
            >
              保存描述
            </button>
            <button
              type="button"
              onClick={() => switchMode("compare")}
              className="rounded-full px-2.5 py-1 text-[11px] text-[#B5A8F7]"
            >
              说不清？去对比
            </button>
          </div>
        </div>
      )}

      {prefs.preferenceTags.length > 0 ? (
        <div className="mt-2 flex flex-wrap gap-1">
          {prefs.preferenceTags.slice(0, 8).map((tag) => (
            <span
              key={tag}
              className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-[#a5adc2]"
            >
              {tag}
            </span>
          ))}
        </div>
      ) : null}

      {hint ? <p className="mt-1.5 text-[11px] text-[#B5A8F7]">{hint}</p> : null}
    </div>
  );
}
