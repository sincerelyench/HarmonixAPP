import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ConsentModal } from "../components/ConsentModal";
import type { ConsentChoices } from "../components/ConsentModal";
import { patchUser, patchUserSettings } from "../api/user";

// Local gate key; also synced to backend onboarding_stage=intro_seen (P1-01).
export const INTRO_STORAGE_KEY = "harmonix_intro_seen";

const STEPS = [
  {
    icon: "💔",
    tag: "01 · 婚恋痛点",
    title: "相亲市场的三大困境",
    bullets: [
      "见面聊不深，不知道对方真实的价值观",
      "条件匹配了，相处起来却格格不入",
      "反复相亲消耗，不知道问题出在哪里",
    ],
    hint: "我们从这里出发，帮你真正解决问题",
  },
  {
    icon: "🎯",
    tag: "02 · 预期管理",
    title: "我们能做什么，做不到什么",
    bullets: [
      "✓ 帮你梳理自己——真实的性格、价值观和需求",
      "✓ 找到特质上高度契合的候选人，而不是条件对齐",
      "✗ 无法保证每一对都走到最后",
      "✗ 无法替代真实相处中的双向磨合",
    ],
    hint: "诚实面对，才能找到真正合适的人",
  },
  {
    icon: "🤝",
    tag: "03 · 承诺陪伴",
    title: "合拍陪你走完每一步",
    bullets: [
      "从第一次对话到双方确认心动",
      "AI 全程分析，帮你读懂自己和对方",
      "遇到困惑随时找 AI 聊，不是一个人面对",
    ],
    hint: "开始吧，你值得一段真实而深刻的关系",
  },
];

// ── Step 4 — profile collection form ─────────────────────────────────────────
interface ProfileDraft {
  nickname: string;
  age: string;
  gender: string;
}

function Step4Form({
  draft,
  onChange,
}: {
  draft: ProfileDraft;
  onChange: (d: ProfileDraft) => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      {/* Nickname */}
      <div>
        <label className="block text-xs font-semibold text-slate-500 mb-1.5 uppercase tracking-wide">
          你的昵称
        </label>
        <input
          type="text"
          placeholder="填一个你喜欢的名字"
          value={draft.nickname}
          onChange={(e) => onChange({ ...draft, nickname: e.target.value })}
          maxLength={20}
          className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-800 focus:outline-none focus:border-rose-300"
        />
      </div>

      {/* Age */}
      <div>
        <label className="block text-xs font-semibold text-slate-500 mb-1.5 uppercase tracking-wide">
          年龄
        </label>
        <input
          type="number"
          placeholder="你的年龄"
          value={draft.age}
          onChange={(e) => onChange({ ...draft, age: e.target.value })}
          min={18}
          max={70}
          className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-800 focus:outline-none focus:border-rose-300"
        />
      </div>

      {/* Gender */}
      <div>
        <label className="block text-xs font-semibold text-slate-500 mb-1.5 uppercase tracking-wide">
          性别
        </label>
        <div className="flex gap-3">
          {(["男", "女"] as const).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => onChange({ ...draft, gender: g })}
              className="flex-1 py-3 rounded-2xl text-sm font-semibold transition"
              style={{
                background: draft.gender === g ? "linear-gradient(135deg, #C4786B, #8B3A3A)" : "#F4F6FA",
                color: draft.gender === g ? "white" : "#64748b",
                border: draft.gender === g ? "none" : "1.5px solid #e2e8f0",
              }}
            >
              {g}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────────
export function IntroPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [showConsent, setShowConsent] = useState(false);
  const [profileDraft, setProfileDraft] = useState<ProfileDraft>({
    nickname: "",
    age: "",
    gender: "",
  });

  const totalSteps = STEPS.length + 1; // 3 info slides + 1 profile step

  const handleConsentConfirm = (choices: ConsentChoices) => {
    const nickname = profileDraft.nickname.trim();
    const ageNum = profileDraft.age ? parseInt(profileDraft.age, 10) : undefined;
    void (async () => {
      try {
        await patchUser({
          nickname,
          ...(profileDraft.gender ? { gender: profileDraft.gender } : {}),
          ...(ageNum && Number.isFinite(ageNum) ? { age: ageNum } : {}),
          onboarding_stage: "intro_seen",
        });
      } catch {
        // Non-fatal: local gate still advances.
      }
      try {
        await patchUserSettings({
          consent_share_photo: choices.photo,
          consent_share_avatar: choices.avatar,
        });
      } catch {
        // Non-fatal
      }
    })();
    localStorage.setItem(INTRO_STORAGE_KEY, "1");
    navigate("/onboarding");
  };

  const isStep4 = step === STEPS.length; // 0-indexed: 0,1,2 = info slides, 3 = form
  const current = !isStep4 ? STEPS[step] : null;

  // Step 4 CTA is enabled when at least nickname is filled
  const step4Ready = profileDraft.nickname.trim().length > 0;

  return (
    <div
      className="flex flex-col h-full min-h-0"
      style={{ background: "radial-gradient(ellipse at top, #eeddd8, #f4f7fb 60%, #eef0f5 100%)" }}
    >
      {/* Progress dots */}
      <div className="flex items-center justify-center gap-2 pt-5 pb-2 shrink-0">
        {Array.from({ length: totalSteps }).map((_, i) => (
          <div
            key={i}
            className="rounded-full transition-all duration-300"
            style={{
              width: i === step ? "24px" : "8px",
              height: "8px",
              background: i === step ? "#8B3A3A" : i < step ? "#C4786B" : "#e2c8c4",
            }}
          />
        ))}
      </div>

      {/* Card area */}
      <div className="flex-1 overflow-hidden flex items-center px-5">
        <div
          key={step}
          className="w-full rounded-3xl p-6 flex flex-col gap-4"
          style={{
            background: "rgba(255,255,255,0.92)",
            boxShadow: "0 8px 32px rgba(139,58,58,0.12)",
            border: "1px solid rgba(255,255,255,0.8)",
            animation: "fadeSlideIn 0.3s ease",
          }}
        >
          {current ? (
            <>
              {/* Icon + tag */}
              <div className="flex items-center gap-3">
                <div
                  className="flex items-center justify-center rounded-2xl text-2xl shrink-0"
                  style={{ width: "52px", height: "52px", background: "linear-gradient(135deg, #eeddd8, #f9e8e4)" }}
                >
                  {current.icon}
                </div>
                <span
                  className="text-xs font-semibold tracking-widest uppercase"
                  style={{ color: "#C4786B" }}
                >
                  {current.tag}
                </span>
              </div>

              {/* Title */}
              <h2 className="text-xl font-bold text-slate-900 leading-snug">
                {current.title}
              </h2>

              {/* Bullets */}
              <ul className="space-y-3">
                {current.bullets.map((b, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-slate-700 leading-relaxed">
                    <span
                      className="mt-1 shrink-0 rounded-full"
                      style={{
                        width: "6px",
                        height: "6px",
                        background: b.startsWith("✗") ? "#94a3b8" : "#C4786B",
                        flexShrink: 0,
                        marginTop: "6px",
                      }}
                    />
                    <span className={b.startsWith("✗") ? "text-slate-400" : ""}>{b}</span>
                  </li>
                ))}
              </ul>

              {/* Hint */}
              <p className="text-xs text-slate-400 italic leading-relaxed border-t border-slate-100 pt-3">
                {current.hint}
              </p>
            </>
          ) : (
            /* Step 4 — profile form */
            <>
              <div className="flex items-center gap-3">
                <div
                  className="flex items-center justify-center rounded-2xl text-2xl shrink-0"
                  style={{ width: "52px", height: "52px", background: "linear-gradient(135deg, #eeddd8, #f9e8e4)" }}
                >
                  ✨
                </div>
                <span
                  className="text-xs font-semibold tracking-widest uppercase"
                  style={{ color: "#C4786B" }}
                >
                  04 · 开始你的故事
                </span>
              </div>

              <h2 className="text-xl font-bold text-slate-900 leading-snug">
                简单认识一下你
              </h2>
              <p className="text-sm text-slate-500 -mt-2 leading-relaxed">
                AI 会用这些信息为你生成专属开场白，你可以之后随时修改
              </p>

              <Step4Form draft={profileDraft} onChange={setProfileDraft} />
            </>
          )}
        </div>
      </div>

      {/* Bottom actions — NO skip button on any step */}
      <div className="shrink-0 px-5 pb-8 pt-4">
        {isStep4 ? (
          <button
            type="button"
            disabled={!step4Ready}
            onClick={() => setShowConsent(true)}
            className="w-full py-4 rounded-2xl text-sm font-semibold text-white transition active:scale-[0.98] disabled:opacity-50"
            style={{
              background: "linear-gradient(135deg, #C4786B, #8B3A3A)",
              boxShadow: "0 6px 20px rgba(139,58,58,0.30)",
            }}
          >
            开始我的故事 →
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setStep((s) => s + 1)}
            className="w-full py-4 rounded-2xl text-sm font-semibold text-white transition active:scale-[0.98]"
            style={{
              background: "linear-gradient(135deg, #C4786B, #8B3A3A)",
              boxShadow: "0 6px 20px rgba(139,58,58,0.30)",
            }}
          >
            下一步
          </button>
        )}
      </div>

      {/* Consent modal — shown after "开始我的故事" is tapped */}
      {showConsent && (
        <ConsentModal onConfirm={handleConsentConfirm} />
      )}

      <style>{`
        @keyframes fadeSlideIn {
          from { opacity: 0; transform: translateX(18px); }
          to   { opacity: 1; transform: translateX(0); }
        }
      `}</style>
    </div>
  );
}
