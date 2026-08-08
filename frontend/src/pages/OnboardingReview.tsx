import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";

import { getUser, patchRelationshipProfile } from "../api/user";
import type { UserTraitItem } from "../api/user";
import { useAppStore } from "../store/app";

// ── OnboardingReview — 提炼-确认-可编辑卡片 ────────────────────────────────
// Shown immediately after trait extraction succeeds.
// Groups traits into 4 sections per PM doc (合拍实验室.pdf):
//   1. 优势（Strengths）
//   2. 挑战（Challenges）
//   3. 理想画像（Ideal partner）
//   4. 优先级（Priority / relationship goal）
//
// Each item is inline-editable. User confirms to proceed to matches.

// ── Heuristic grouping: classify trait keys into sections ─────────────────
const STRENGTH_KEYWORDS = ["open", "stable", "empathy", "warm", "flexible", "curious", "honest", "secure", "trust", "calm", "adaptab"];
const CHALLENGE_KEYWORDS = ["anxious", "avoidant", "conflict", "fearful", "insecure", "dismissive", "dependent", "impulsive"];
const IDEAL_KEYWORDS = ["ideal", "partner", "want", "seek", "prefer", "希望", "期待", "想要"];

function classifyTrait(key: string): "strength" | "challenge" | "ideal" | "priority" {
  const k = key.toLowerCase();
  if (CHALLENGE_KEYWORDS.some((kw) => k.includes(kw))) return "challenge";
  if (IDEAL_KEYWORDS.some((kw) => k.includes(kw))) return "ideal";
  if (k.includes("goal") || k.includes("priority") || k.includes("timeline") || k.includes("目标") || k.includes("优先")) return "priority";
  if (STRENGTH_KEYWORDS.some((kw) => k.includes(kw))) return "strength";
  // Default: strengths for numeric traits, ideal for text traits
  return "strength";
}

function getTraitDisplay(t: UserTraitItem): string {
  if (t.trait_text) return t.trait_text;
  if (typeof t.trait_value === "number") return `${Math.round(t.trait_value * 100)}%`;
  return "";
}

// Section config
const SECTIONS = [
  { key: "strength" as const, label: "你的优势", emoji: "✨", color: "#16a34a", bg: "#f0fdf4" },
  { key: "challenge" as const, label: "需要留意", emoji: "🔍", color: "#d97706", bg: "#fffbeb" },
  { key: "ideal" as const, label: "理想画像", emoji: "💫", color: "#8B3A3A", bg: "#fff5f5" },
  { key: "priority" as const, label: "关系优先级", emoji: "🎯", color: "#6d28d9", bg: "#f5f3ff" },
];

type SectionKey = "strength" | "challenge" | "ideal" | "priority";

// ── Editable tag component ────────────────────────────────────────────────────
function EditableTag({
  value,
  color,
  bg,
  onChange,
  onRemove,
}: {
  value: string;
  color: string;
  bg: string;
  onChange: (v: string) => void;
  onRemove: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  if (editing) {
    return (
      <div className="flex items-center gap-1">
        <input
          autoFocus
          className="text-xs rounded-full px-3 py-1 outline-none border"
          style={{ borderColor: color, color, background: bg, minWidth: "80px", maxWidth: "140px" }}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => {
            if (draft.trim()) onChange(draft.trim());
            setEditing(false);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              if (draft.trim()) onChange(draft.trim());
              setEditing(false);
            }
            if (e.key === "Escape") setEditing(false);
          }}
        />
      </div>
    );
  }

  return (
    <span
      className="inline-flex items-center gap-1.5 text-xs rounded-full px-3 py-1 cursor-pointer transition active:scale-95"
      style={{ background: bg, color, border: `1px solid ${color}33` }}
      onClick={() => setEditing(true)}
      title="点击编辑"
    >
      {value}
      <button
        type="button"
        className="opacity-50 hover:opacity-100 leading-none ml-0.5"
        onClick={(e) => { e.stopPropagation(); onRemove(); }}
      >
        ×
      </button>
    </span>
  );
}

export function OnboardingReviewPage() {
  const navigate = useNavigate();
  const userId = useAppStore((s) => s.currentUserId);
  const profile = useQuery({ queryKey: ["user", userId], queryFn: () => getUser(userId) });

  // Local editable state: sections → list of strings
  const [sections, setSections] = useState<Record<SectionKey, string[]> | null>(null);

  // When profile loads, initialise editable sections (once)
  const rawTraits: UserTraitItem[] = profile.data?.traits ?? [];
  if (rawTraits.length > 0 && sections === null) {
    const grouped: Record<SectionKey, string[]> = { strength: [], challenge: [], ideal: [], priority: [] };
    for (const t of rawTraits) {
      const display = getTraitDisplay(t);
      if (!display) continue;
      const section = classifyTrait(t.trait_key);
      grouped[section].push(display);
    }
    // Ensure each section has at least one placeholder
    if (grouped.strength.length === 0) grouped.strength.push("待补充");
    if (grouped.challenge.length === 0) grouped.challenge.push("待补充");
    if (grouped.ideal.length === 0) grouped.ideal.push("真诚可靠");
    if (grouped.priority.length === 0) grouped.priority.push("认真交往");
    // Trigger state initialisation (this is safe in render for first-time init)
    setTimeout(() => setSections(grouped), 0);
  }

  const editItem = (section: SectionKey, idx: number, value: string) => {
    setSections((prev) => {
      if (!prev) return prev;
      const copy = { ...prev, [section]: [...prev[section]] };
      copy[section][idx] = value;
      return copy;
    });
  };

  const removeItem = (section: SectionKey, idx: number) => {
    setSections((prev) => {
      if (!prev) return prev;
      const copy = { ...prev, [section]: prev[section].filter((_, i) => i !== idx) };
      return copy;
    });
  };

  const addItem = (section: SectionKey) => {
    setSections((prev) => {
      if (!prev) return prev;
      return { ...prev, [section]: [...prev[section], "新标签"] };
    });
  };

  if (profile.isLoading || sections === null) {
    return (
      <div className="px-4 pt-10 flex flex-col items-center gap-3 animate-pulse">
        <div className="h-6 w-40 bg-slate-200 rounded" />
        <div className="h-32 w-full bg-slate-100 rounded-2xl" />
        <div className="h-32 w-full bg-slate-100 rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="flex flex-col pb-8 overflow-y-auto">
      {/* Header */}
      <div className="px-4 pt-5 pb-4">
        <h2 className="text-xl font-bold text-slate-900">你的特质档案 ✨</h2>
        <p className="text-sm text-slate-500 mt-1">AI 已提炼出以下洞察，你可以直接点击编辑或删除</p>
      </div>

      {/* Section cards */}
      <div className="px-4 space-y-4">
        {SECTIONS.map(({ key, label, emoji, color, bg }) => {
          const items = sections[key];
          return (
            <div
              key={key}
              className="bg-white rounded-2xl p-4"
              style={{ boxShadow: "0 2px 12px rgba(15,23,42,0.07)" }}
            >
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span>{emoji}</span>
                  <p className="text-sm font-semibold text-slate-800">{label}</p>
                </div>
                <button
                  type="button"
                  onClick={() => addItem(key)}
                  className="text-xs px-2 py-1 rounded-full transition"
                  style={{ color, background: bg, border: `1px solid ${color}44` }}
                >
                  + 添加
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {items.length === 0 ? (
                  <span className="text-xs text-slate-400 italic">暂无数据</span>
                ) : (
                  items.map((item, idx) => (
                    <EditableTag
                      key={`${key}-${idx}`}
                      value={item}
                      color={color}
                      bg={bg}
                      onChange={(v) => editItem(key, idx, v)}
                      onRemove={() => removeItem(key, idx)}
                    />
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Notice */}
      <div className="px-4 mt-4">
        <p className="text-xs text-slate-400 text-center leading-relaxed">
          这些内容只用于内部匹配计算，不会直接展示给对方
        </p>
      </div>

      {/* CTA */}
      <div className="px-4 mt-5 space-y-3">
        <button
          type="button"
          onClick={() => {
            void (async () => {
              if (sections) {
                try {
                  await patchRelationshipProfile({
                    self_profile: sections.strength,
                    ideal_partner_profile: sections.ideal,
                    relationship_priorities: sections.priority,
                    growth_plan: sections.challenge,
                  });
                } catch {
                  // Non-fatal: still allow navigation.
                }
              }
              navigate("/matches");
            })();
          }}
          className="w-full py-4 rounded-2xl text-sm font-semibold text-white transition active:scale-[0.98]"
          style={{
            background: "linear-gradient(135deg, #C4786B, #8B3A3A)",
            boxShadow: "0 6px 20px rgba(139,58,58,0.35)",
          }}
        >
          确认并查看合拍对象 →
        </button>
        <button
          type="button"
          onClick={() => navigate("/profile")}
          className="w-full py-3 text-sm text-slate-500 transition hover:text-slate-700"
        >
          先去完善档案
        </button>
      </div>
    </div>
  );
}
