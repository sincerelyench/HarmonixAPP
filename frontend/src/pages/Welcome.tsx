import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAppStore } from "../store/app";
import { patchUser } from "../api/user";
import { ConsentModal } from "../components/ConsentModal";
import type { ConsentChoices } from "../components/ConsentModal";

// ── Welcome / 首登前置页 ────────────────────────────────────────────────────
// Shown before the onboarding conversation.
// Collects: 昵称 / 年龄 / 性别
// Shows: 安全感承诺
// Offers: 三按钮（开始讲故事 / 先看示例 / 跳过）

type Gender = "male" | "female" | "other";

const GENDER_LABELS: Record<Gender, string> = {
  female: "女",
  male: "男",
  other: "其他",
};

export function WelcomePage() {
  const navigate = useNavigate();
  const userId = useAppStore((s) => s.currentUserId);

  const [nickname, setNickname] = useState("");
  const [age, setAge] = useState("");
  const [gender, setGender] = useState<Gender | "">("");
  const [saving, setSaving] = useState(false);
  const [showSafety, setShowSafety] = useState(false);
  const [consentDone, setConsentDone] = useState(false);
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [_consent, setConsent] = useState<ConsentChoices | null>(null);

  const canProceed = nickname.trim().length > 0 && age.trim().length > 0 && gender !== "";

  const saveAndNavigate = (destination: "/onboarding" | "/matches") => {
    if (!canProceed || saving) return;
    // Navigate immediately — profile save happens in the background.
    // The onboarding page only needs the profile when it calls /onboard-session,
    // which happens after navigation. The PATCH completes well before then.
    navigate(destination);
    // Fire-and-forget: save profile without blocking navigation
    setSaving(true);
    patchUser({
      nickname: nickname.trim(),
      gender,
      age: Number.parseInt(age, 10),
    })
      .catch(() => {
        // Non-fatal — name/age/gender are best-effort on this page
      })
      .finally(() => {
        setSaving(false);
      });
  };

  return (
    <div className="flex flex-col h-full overflow-y-auto pb-8">
      {/* Hero */}
      <div
        className="mx-4 mt-5 rounded-3xl px-5 py-6 flex flex-col gap-2"
        style={{
          background: "linear-gradient(135deg, #C4786B 0%, #8B3A3A 100%)",
          boxShadow: "0 8px 32px rgba(139,58,58,0.30)",
        }}
      >
        <p className="text-white text-2xl font-bold leading-tight">欢迎来到<br />合拍实验室</p>
        <p className="text-white/75 text-sm leading-relaxed mt-1">
          这里不是速配工具。<br />
          我们帮你认识自己，再遇见真正契合的人。
        </p>
      </div>

      {/* Form */}
      <div className="px-4 mt-5 space-y-4">
        <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">
          先告诉我一点点
        </p>

        {/* Nickname */}
        <div className="bg-white rounded-2xl px-4 py-3" style={{ boxShadow: "0 2px 12px rgba(15,23,42,0.07)" }}>
          <label className="block text-[11px] text-slate-400 mb-1">你想叫什么名字？</label>
          <input
            type="text"
            maxLength={20}
            placeholder="昵称"
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            className="w-full bg-transparent text-sm text-slate-800 outline-none placeholder-slate-300"
          />
        </div>

        {/* Age */}
        <div className="bg-white rounded-2xl px-4 py-3" style={{ boxShadow: "0 2px 12px rgba(15,23,42,0.07)" }}>
          <label className="block text-[11px] text-slate-400 mb-1">你的年龄</label>
          <input
            type="number"
            min={18}
            max={80}
            placeholder="例如：28"
            value={age}
            onChange={(e) => setAge(e.target.value)}
            className="w-full bg-transparent text-sm text-slate-800 outline-none placeholder-slate-300"
          />
        </div>

        {/* Gender */}
        <div>
          <p className="text-[11px] text-slate-400 mb-2">你的性别</p>
          <div className="flex gap-3">
            {(["female", "male", "other"] as Gender[]).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGender(g)}
                className="flex-1 py-2.5 rounded-2xl text-sm font-semibold transition active:scale-95"
                style={{
                  background: gender === g ? "#8B3A3A" : "#ffffff",
                  color: gender === g ? "#ffffff" : "#64748b",
                  border: gender === g ? "1px solid #8B3A3A" : "1px solid #e2e8f0",
                  boxShadow: "0 2px 8px rgba(15,23,42,0.06)",
                }}
              >
                {GENDER_LABELS[g]}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Safety promise */}
      <div className="px-4 mt-5">
        <button
          type="button"
          onClick={() => setShowSafety((v) => !v)}
          className="w-full bg-white rounded-2xl px-4 py-3 flex items-center justify-between text-left"
          style={{ boxShadow: "0 2px 12px rgba(15,23,42,0.07)" }}
        >
          <div className="flex items-center gap-3">
            <span className="text-lg">🔒</span>
            <div>
              <p className="text-sm font-semibold text-slate-800">你的安全感承诺</p>
              <p className="text-xs text-slate-400 mt-0.5">点击了解我们如何保护你的隐私</p>
            </div>
          </div>
          <span className="text-slate-400 text-sm">{showSafety ? "▲" : "▼"}</span>
        </button>

        {showSafety && (
          <div
            className="mt-2 bg-white rounded-2xl px-4 py-4 space-y-2 text-sm text-slate-600 leading-relaxed"
            style={{ boxShadow: "0 2px 12px rgba(15,23,42,0.07)" }}
          >
            <p>✅ <strong>你的故事只服务于匹配</strong>，不用于广告或出售给第三方</p>
            <p>✅ <strong>你随时可以删除</strong>所有数据，无需任何理由</p>
            <p>✅ <strong>照片和虚拟画像</strong>在你主动开启前不会对外展示</p>
            <p>✅ <strong>AI 仅提取特质</strong>，不做人生评判，不存储原始对话</p>
          </div>
        )}
      </div>

      {/* Action buttons */}
      <div className="px-4 mt-6 space-y-3">
        <button
          type="button"
          disabled={!canProceed || saving}
          onClick={() => saveAndNavigate("/onboarding")}
          className="w-full py-4 rounded-2xl text-sm font-semibold text-white transition active:scale-[0.98] disabled:opacity-50"
          style={{
            background: "linear-gradient(135deg, #C4786B, #8B3A3A)",
            boxShadow: "0 6px 20px rgba(139,58,58,0.35)",
          }}
        >
          {saving ? "保存中..." : "✨ 开始讲我的故事"}
        </button>

        <button
          type="button"
          disabled={!canProceed || saving}
          onClick={() => saveAndNavigate("/matches")}
          className="w-full py-3.5 rounded-2xl text-sm font-semibold transition active:scale-[0.98] disabled:opacity-50"
          style={{
            background: "#ffffff",
            color: "#8B3A3A",
            border: "1px solid #C4786B",
            boxShadow: "0 2px 12px rgba(15,23,42,0.07)",
          }}
        >
          先看看有谁合拍
        </button>

        <button
          type="button"
          onClick={() => navigate("/")}
          className="w-full py-3 text-sm text-slate-400 transition hover:text-slate-600"
        >
          先跳过，稍后再说
        </button>
      </div>

      {/* Consent modal — shown on first visit */}
      {!consentDone && (
        <ConsentModal
          onConfirm={(choices) => {
            setConsent(choices);
            setConsentDone(true);
          }}
        />
      )}
    </div>
  );
}
