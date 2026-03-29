// ── ConsentModal — 分级隐私同意 ─────────────────────────────────────────────
// Shown on first entry to Welcome page.
// Three tiers per PM doc (合拍实验室.pdf):
//   1. 文本档案（必选） — always on
//   2. 照片（可选）
//   3. 虚拟画像（可选）

import { useState } from "react";

export type ConsentChoices = {
  text: true; // always required
  photo: boolean;
  avatar: boolean;
};

const TIERS = [
  {
    key: "text" as const,
    required: true,
    emoji: "📝",
    title: "文字档案",
    desc: "你的故事和性格特质将用于匹配计算（必须开启）",
  },
  {
    key: "photo" as const,
    required: false,
    emoji: "📷",
    title: "照片",
    desc: "上传照片，让真实形象帮助你获得更多心动",
  },
  {
    key: "avatar" as const,
    required: false,
    emoji: "🎭",
    title: "虚拟画像",
    desc: "AI 生成匿名风格图，在完全公开前保护你的隐私",
  },
];

type Props = {
  onConfirm: (choices: ConsentChoices) => void;
};

export function ConsentModal({ onConfirm }: Props) {
  const [photo, setPhoto] = useState(false);
  const [avatar, setAvatar] = useState(false);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center"
      style={{ background: "rgba(0,0,0,0.45)", backdropFilter: "blur(4px)" }}
    >
      <div
        className="w-full max-w-[390px] bg-white rounded-t-3xl pb-8 px-5 pt-5"
        style={{ boxShadow: "0 -12px 40px rgba(15,23,42,0.2)" }}
      >
        {/* Handle bar */}
        <div className="flex justify-center mb-4">
          <div className="h-1 w-10 rounded-full bg-slate-200" />
        </div>

        <h3 className="text-base font-bold text-slate-900 mb-1">选择你愿意分享的内容</h3>
        <p className="text-xs text-slate-500 mb-5 leading-relaxed">
          你可以随时在档案页修改这些选项
        </p>

        <div className="space-y-3 mb-6">
          {TIERS.map((tier) => {
            const checked = tier.key === "text" ? true : tier.key === "photo" ? photo : avatar;
            const toggle =
              tier.key === "text"
                ? undefined
                : tier.key === "photo"
                  ? () => setPhoto((v) => !v)
                  : () => setAvatar((v) => !v);

            return (
              <button
                key={tier.key}
                type="button"
                disabled={tier.required}
                onClick={toggle}
                className="w-full flex items-start gap-4 p-4 rounded-2xl text-left transition active:scale-[0.99]"
                style={{
                  background: checked ? "#fff5f5" : "#f8fafc",
                  border: checked ? "1.5px solid #C4786B" : "1.5px solid #e2e8f0",
                }}
              >
                <span className="text-2xl shrink-0 mt-0.5">{tier.emoji}</span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-slate-800">{tier.title}</p>
                    {tier.required && (
                      <span
                        className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                        style={{ background: "#8B3A3A", color: "white" }}
                      >
                        必选
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5 leading-snug">{tier.desc}</p>
                </div>
                {/* Toggle indicator */}
                <div
                  className="shrink-0 mt-0.5 h-5 w-5 rounded-full flex items-center justify-center transition"
                  style={{
                    background: checked ? "#8B3A3A" : "white",
                    border: checked ? "none" : "1.5px solid #cbd5e1",
                  }}
                >
                  {checked && (
                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => onConfirm({ text: true, photo, avatar })}
          className="w-full py-4 rounded-2xl text-sm font-semibold text-white transition active:scale-[0.98]"
          style={{
            background: "linear-gradient(135deg, #C4786B, #8B3A3A)",
            boxShadow: "0 6px 20px rgba(139,58,58,0.35)",
          }}
        >
          确认并继续
        </button>
      </div>
    </div>
  );
}
