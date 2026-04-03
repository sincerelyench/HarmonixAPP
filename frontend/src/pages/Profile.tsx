import React from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";

import { getUser } from "../api/user";
import type { UserTraitItem } from "../api/user";
import { getVerifyStatus } from "../api/verification";
import { AvatarPlaceholder } from "../components/AvatarPlaceholder";
import { TraitProgressBar } from "../components/TraitProgressBar";
import { useAppStore } from "../store/app";
import { scoreKeyLabel } from "../utils/scoreKeyLabels";

// ── icons ────────────────────────────────────────────────────────────────────
function IconVerified() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="#8B3A3A" stroke="none">
      <path d="M12 1L3 5v6c0 5.5 3.8 10.7 9 12 5.2-1.3 9-6.5 9-12V5L12 1z" />
      <polyline points="9 12 11 14 15 10" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  );
}

function IconHeart() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="#8B3A3A" stroke="none">
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
    </svg>
  );
}

function IconSparkle() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" stroke="none">
      <path d="M12 2l2.09 6.26L20 10l-5.91 1.74L12 18l-2.09-6.26L4 10l5.91-1.74z" />
    </svg>
  );
}

// ── helpers ──────────────────────────────────────────────────────────────────
const RELATIONSHIP_GOALS = ["寻求婚姻", "认真交往", "慢慢了解", "友谊优先"];

/** Map trait key+value to a concise Chinese label for pill display. */
const TRAIT_LABEL_MAP: Record<string, Record<string, string>> = {
  attachment_style: {
    secure: "安全型依恋",
    anxious: "焦虑型依恋",
    avoidant: "回避型依恋",
    disorganized: "混乱型依恋",
  },
  communication_style: {
    direct: "直接沟通",
    indirect: "含蓄表达",
    expressive: "表达型",
    reserved: "内敛型",
  },
  love_language: {
    words: "言语肯定",
    acts: "服务行为",
    gifts: "礼物",
    time: "陪伴时光",
    touch: "身体接触",
  },
  conflict_style: {
    collaborative: "协作解决",
    avoidant: "回避冲突",
    competitive: "竞争型",
    accommodating: "顺应型",
  },
  lifestyle: {
    adventurous: "探险型",
    homebody: "居家型",
    balanced: "平衡型",
    social: "社交型",
  },
};

/** Pick up to 3 personality label pills from text traits. */
function personalityTags(traits: UserTraitItem[]): string[] {
  const labels: string[] = [];
  for (const t of traits) {
    const map = TRAIT_LABEL_MAP[t.trait_key];
    if (map && t.trait_text && map[t.trait_text]) {
      labels.push(map[t.trait_text]);
    }
    if (labels.length >= 3) break;
  }
  return labels;
}

/** Pick traits that look like numeric scores (0–1) for the progress bars */
function numericTraits(traits: UserTraitItem[]): { label: string; value: number }[] {
  return traits
    .filter((t) => typeof t.trait_value === "number" && t.trait_value >= 0 && t.trait_value <= 1)
    .slice(0, 4)
    .map((t) => ({ label: scoreKeyLabel(t.trait_key), value: t.trait_value as number }));
}

/** Pick traits that are text strings for tag display */
function textTraits(traits: UserTraitItem[]): UserTraitItem[] {
  return traits.filter((t) => t.trait_text && !t.trait_value).slice(0, 6);
}

const DOC_TYPE_LABELS: Record<string, { label: string; icon: string; hint: string }> = {
  photo: { label: "真实照片", icon: "📸", hint: "提升匹配率 +35%" },
  degree: { label: "学历证书", icon: "🎓", hint: "学历认证" },
  salary: { label: "收入证明", icon: "💼", hint: "财务透明" },
  video: { label: "视频验证", icon: "🎥", hint: "真实身份" },
  id_card: { label: "身份证", icon: "🪪", hint: "实名认证" },
};

// ── Profile page ─────────────────────────────────────────────────────────────
export function ProfilePage() {
  const navigate = useNavigate();
  const userId = useAppStore((s) => s.currentUserId);
  const profile = useQuery({ queryKey: ["user", userId], queryFn: () => getUser(userId) });
  const verifyQuery = useQuery({ queryKey: ["verify-status", userId], queryFn: () => getVerifyStatus() });
  const [selectedGoal, setSelectedGoal] = React.useState(0);

  if (profile.isLoading) {
    return (
      <div className="px-4 pt-5 pb-6 space-y-4 animate-pulse">
        <div className="w-full bg-slate-200 rounded-[20px]" style={{ height: "280px" }} />
        <div className="h-6 bg-slate-200 rounded w-40" />
        <div className="h-4 bg-slate-100 rounded w-56" />
      </div>
    );
  }

  if (profile.isError) {
    return (
      <div className="mx-4 mt-5 p-4 text-sm text-red-600 rounded-2xl bg-red-50">
        {(profile.error as Error).message}
      </div>
    );
  }

  const data = profile.data;
  const age = data?.age ?? 28;
  const location = data?.location ?? "上海, 中国";
  const traits = data?.traits ?? [];
  const progBars = numericTraits(traits);
  const tags = textTraits(traits);
  const personalityPills = personalityTags(traits);

  const verifyDocs = verifyQuery.data?.documents ?? [];
  const approvedDocs = verifyDocs.filter((d) => d.status === "approved");
  const pendingDocs = verifyDocs.filter((d) => d.status === "pending");
  // Doc types not yet submitted at all
  const submittedTypes = new Set(verifyDocs.map((d) => d.doc_type));
  const unsubmittedTypes = (["photo", "degree", "salary", "video", "id_card"] as const).filter(
    (t) => !submittedTypes.has(t)
  );

  return (
    <div className="pb-6">
      {/* Photo area - Tinder style large card */}
      <div className="px-4 pt-5">
        <div
          className="w-full overflow-hidden relative"
          style={{ borderRadius: "var(--radius-xl)", height: "320px" }}
        >
          <div
            className="w-full h-full flex items-center justify-center"
            style={{ background: "linear-gradient(180deg, #f5f5f5 0%, #e8e8e8 100%)" }}
          >
            <AvatarPlaceholder name={`用户 ${userId}`} size={120} />
          </div>
        </div>
      </div>

      {/* Name + info */}
      <div className="px-4 mt-4">
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold" style={{ color: "var(--color-text-primary)" }}>
            用户 {userId}, {age}
          </h1>
          <IconVerified />
        </div>
        <p className="text-sm" style={{ color: "var(--color-text-secondary)" }}>
          {["active", "confirmed"].includes(data?.onboarding_stage ?? "") ? "档案已完成" : "建立中..."}
        </p>

        {/* Pill tags row */}
        <div className="flex flex-wrap gap-2 pt-3">
          {location && (
            <span 
              className="px-3 py-1.5 rounded-full text-sm" 
              style={{ background: "var(--color-bg-muted)", color: "var(--color-text-secondary)" }}
            >
              {location}
            </span>
          )}
          {personalityPills.length > 0
            ? personalityPills.map((tag) => (
                <span 
                  key={tag} 
                  className="px-3 py-1.5 rounded-full text-sm"
                  style={{ background: "var(--color-bg-muted)", color: "var(--color-text-secondary)" }}
                >
                  {tag}
                </span>
              ))
            : null}
          {tags.slice(0, 2).map((t) => (
            <span 
              key={t.trait_key} 
              className="px-3 py-1.5 rounded-full text-sm"
              style={{ background: "var(--color-bg-muted)", color: "var(--color-text-secondary)" }}
            >
              {t.trait_text}
            </span>
          ))}
        </div>
      </div>

      {/* Relationship Goal card */}
      <div className="px-4 mt-4">
        <div
          className="p-4"
          style={{ 
            borderRadius: "var(--radius-lg)", 
            background: "var(--color-bg-page)",
            boxShadow: "var(--shadow-sm)"
          }}
        >
          <div className="flex items-center gap-2 mb-3">
            <IconHeart />
            <p className="text-sm font-semibold" style={{ color: "var(--color-text-primary)" }}>关系目标</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {RELATIONSHIP_GOALS.map((goal, i) => (
              <button
                key={goal}
                type="button"
                onClick={() => setSelectedGoal(i)}
                className="px-4 py-2 rounded-full text-sm font-medium transition"
                style={
                  selectedGoal === i
                    ? { border: "1.5px solid var(--color-primary)", color: "var(--color-primary)", background: "white" }
                    : { border: "1.5px solid var(--color-border)", color: "var(--color-text-secondary)", background: "white" }
                }
              >
                {goal}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Trait progress bars */}
      {progBars.length > 0 && (
        <div className="px-4 mt-4">
          <div
            className="p-4"
            style={{ 
              borderRadius: "var(--radius-lg)", 
              background: "var(--color-bg-page)",
              boxShadow: "var(--shadow-sm)"
            }}
          >
            <p className="text-xs font-semibold uppercase tracking-widest mb-3" style={{ color: "var(--color-text-tertiary)" }}>
              性格维度
            </p>
            <div className="grid grid-cols-2 gap-4">
              {progBars.map((pb) => (
                <TraitProgressBar key={pb.label} label={pb.label} value={pb.value} />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* AI Portrait card */}
      <div className="px-4 mt-4">
        <div
          className="p-4"
          style={{ 
            borderRadius: "var(--radius-lg)", 
            background: "var(--color-bg-page)",
            boxShadow: "var(--shadow-sm)"
          }}
        >
          <div className="flex items-center gap-2 mb-3">
            <div
              className="flex items-center justify-center rounded-full text-white shrink-0"
              style={{ width: "36px", height: "36px", background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-dark))" }}
            >
              <IconSparkle />
            </div>
            <div>
              <p className="text-sm font-semibold" style={{ color: "var(--color-text-primary)" }}>AI 性格画像</p>
              <p className="text-[11px] uppercase tracking-wide" style={{ color: "var(--color-primary)" }}>
                心理性格分析
              </p>
            </div>
          </div>
          <p className="text-sm leading-relaxed" style={{ color: "var(--color-text-secondary)" }}>
            {tags.length > 0
              ? `基于你的性格特质分析，你展现出${tags.map((t) => t.trait_text).join("、")}等特点。`
              : "完成档案建立后，AI 将为你生成个性化的性格画像。"}
          </p>
        </div>
      </div>

      {/* Verify shortcut */}
      <div className="px-4 mt-4">
        <button
          type="button"
          onClick={() => navigate("/verify")}
          className="w-full flex items-center justify-between p-4 transition active:scale-[0.99]"
          style={{ 
            borderRadius: "var(--radius-lg)", 
            background: "var(--color-bg-page)",
            boxShadow: "var(--shadow-sm)"
          }}
        >
          <div>
            <p className="text-sm font-semibold" style={{ color: "var(--color-text-primary)" }}>验证状态</p>
            <p className="text-xs mt-0.5" style={{ color: "var(--color-text-tertiary)" }}>管理你的认证资料</p>
          </div>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--color-text-tertiary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </button>
      </div>

      {/* Authenticity Data Management */}
      <div className="px-4 mt-4">
        <div
          className="p-4"
          style={{ 
            borderRadius: "var(--radius-lg)", 
            background: "var(--color-bg-page)",
            boxShadow: "var(--shadow-sm)"
          }}
        >
          <div className="flex items-center gap-2 mb-3">
            <IconVerified />
            <p className="text-sm font-semibold" style={{ color: "var(--color-text-primary)" }}>真实性资料</p>
          </div>
          <p className="text-xs mb-3 leading-relaxed" style={{ color: "var(--color-text-tertiary)" }}>
            提交真实资料可显著提升匹配成功率，对方可申请验证。
          </p>

          {/* Approved documents */}
          {approvedDocs.length > 0 && (
            <>
              <p className="text-[10px] font-semibold uppercase tracking-widest mb-2" style={{ color: "var(--color-text-tertiary)" }}>已验证</p>
              <div className="space-y-2 mb-4">
                {approvedDocs.map((doc) => {
                  const meta = DOC_TYPE_LABELS[doc.doc_type] ?? { label: doc.doc_type, icon: "📄", hint: "" };
                  return (
                    <div key={doc.doc_type} className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-base">{meta.icon}</span>
                        <div>
                          <p className="text-xs font-medium" style={{ color: "var(--color-text-primary)" }}>{meta.label}</p>
                          <p className="text-[10px]" style={{ color: "var(--color-text-tertiary)" }}>{meta.hint}</p>
                        </div>
                      </div>
                      <span
                        className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                        style={{ background: "var(--color-success)", color: "white" }}
                      >
                        已验证
                      </span>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* Pending review documents */}
          {pendingDocs.length > 0 && (
            <>
              <p className="text-[10px] font-semibold uppercase tracking-widest mb-2" style={{ color: "var(--color-text-tertiary)" }}>审核中</p>
              <div className="space-y-2 mb-4">
                {pendingDocs.map((doc) => {
                  const meta = DOC_TYPE_LABELS[doc.doc_type] ?? { label: doc.doc_type, icon: "📄", hint: "" };
                  return (
                    <div key={doc.doc_type} className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-base">{meta.icon}</span>
                        <p className="text-xs font-medium" style={{ color: "var(--color-text-primary)" }}>{meta.label}</p>
                      </div>
                      <span
                        className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                        style={{ background: "var(--color-warning)", color: "white" }}
                      >
                        审核中
                      </span>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* Unsubmitted doc types — prompt to upload */}
          {unsubmittedTypes.length > 0 && (
            <>
              <p className="text-[10px] font-semibold uppercase tracking-widest mb-2" style={{ color: "var(--color-text-tertiary)" }}>待补充</p>
              <div className="space-y-2">
                {unsubmittedTypes.slice(0, 3).map((t) => {
                  const meta = DOC_TYPE_LABELS[t];
                  return (
                    <div key={t} className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-base">{meta.icon}</span>
                        <div>
                          <p className="text-xs font-medium" style={{ color: "var(--color-text-primary)" }}>{meta.label}</p>
                          <p className="text-[10px]" style={{ color: "var(--color-text-tertiary)" }}>{meta.hint}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate("/verify")}
                        className="text-[10px] font-semibold px-3 py-1 rounded-full transition active:scale-95"
                        style={{ background: "var(--color-bg-elevated)", color: "var(--color-primary)", border: "1px solid var(--color-border)" }}
                      >
                        上传
                      </button>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
