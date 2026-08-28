import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";

import { confirmHeartbeat, getDecision } from "../api/decision";
import { AvatarPlaceholder } from "../components/AvatarPlaceholder";
import { scoreKeyLabel } from "../utils/scoreKeyLabels";
import { SectionLabel } from "../components/SectionLabel";
import { TraitProgressBar } from "../components/TraitProgressBar";
import { useAppStore } from "../store/app";
import { useToastStore } from "../store/toast";

// ── Name helpers ─────────────────────────────────────────────────────────────
const DEMO_NAMES: Record<number, string> = {
  101: "苏菲亚", 102: "詹姆斯", 103: "艾米丽", 104: "凯文", 105: "莉莉", 106: "埃里克",
};
function matchName(matchId: number, candidateId?: number) {
  if (candidateId && DEMO_NAMES[candidateId]) return DEMO_NAMES[candidateId];
  const names = ["晓雨", "俊杰", "思琪", "浩然", "雨涵"];
  return names[matchId % names.length];
}

// ── Score breakdown → trait bars ──────────────────────────────────────────────
function breakdownToTraits(
  breakdown: Record<string, number> | null | undefined
): { label: string; value: number }[] {
  if (!breakdown) return [];
  return Object.entries(breakdown)
    .filter(([, v]) => typeof v === "number" && v >= 0 && v <= 1)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 4)
    .map(([k, v]) => ({ label: scoreKeyLabel(k), value: v }));
}

// ── Heartbeat celebration overlay ─────────────────────────────────────────────
function HeartbeatCelebration({
  score,
  matchId,
  userId,
  onDismiss,
}: {
  score: number | null | undefined;
  matchId: number;
  userId: number;
  onDismiss: () => void;
}) {
  const [visible, setVisible] = useState(false);
  const pct = score != null ? Math.round(score * 100) : null;
  const myName = DEMO_NAMES[userId] ?? `用户 ${userId}`;
  const partnerName = matchName(matchId);

  useEffect(() => {
    // Slight delay so the mount animation is smooth
    const t = setTimeout(() => setVisible(true), 60);
    return () => clearTimeout(t);
  }, []);

  // Floating hearts data (position + size + delay)
  const floatingHearts = [
    { x: 12, size: 18, delay: 0 },
    { x: 78, size: 24, delay: 0.4 },
    { x: 30, size: 14, delay: 0.8 },
    { x: 60, size: 20, delay: 1.1 },
    { x: 45, size: 28, delay: 0.2 },
    { x: 85, size: 16, delay: 0.6 },
    { x: 20, size: 22, delay: 1.4 },
    { x: 70, size: 12, delay: 0.9 },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden"
      style={{
        background: "linear-gradient(160deg, #3d1218 0%, #7a2535 40%, #C4786B 100%)",
        opacity: visible ? 1 : 0,
        transition: "opacity 0.5s ease",
      }}
    >
      {/* Floating hearts background */}
      {floatingHearts.map((h, i) => (
        <div
          key={i}
          className="absolute pointer-events-none"
          style={{
            left: `${h.x}%`,
            bottom: "-10%",
            animation: `floatUp 3.5s ease-in ${h.delay}s infinite`,
            opacity: 0,
          }}
        >
          <svg width={h.size} height={h.size} viewBox="0 0 24 24" fill="rgba(255,255,255,0.25)" stroke="none">
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
          </svg>
        </div>
      ))}

      {/* Central content */}
      <div className="relative z-10 flex flex-col items-center text-center px-8" style={{ maxWidth: "340px" }}>

        {/* Pulsing heart icon */}
        <div
          className="flex items-center justify-center rounded-full mb-6"
          style={{
            width: "96px",
            height: "96px",
            background: "rgba(255,255,255,0.15)",
            backdropFilter: "blur(12px)",
            border: "2px solid rgba(255,255,255,0.3)",
            animation: "heartPulse 1.6s ease-in-out infinite",
          }}
        >
          <svg width="48" height="48" viewBox="0 0 24 24" fill="white" stroke="none">
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
          </svg>
        </div>

        {/* Headline */}
        <h1 className="text-3xl font-bold text-white leading-tight mb-2">
          心动成功！
        </h1>
        <p className="text-white/70 text-sm mb-8 leading-relaxed">
          你们彼此确认了心动，即将进入专属模式
        </p>

        {/* Two avatars + connection line */}
        <div className="flex items-center gap-4 mb-6">
          <div className="flex flex-col items-center gap-2">
            <div style={{ filter: "drop-shadow(0 0 16px rgba(255,255,255,0.4))" }}>
              <AvatarPlaceholder name={`${myName} ${userId}`} size={64} />
            </div>
            <p className="text-white text-xs font-semibold">{myName}</p>
          </div>

          {/* Connection line with pulsing heart */}
          <div className="flex flex-col items-center gap-1">
            <div className="flex items-center gap-1">
              <div className="w-10 h-0.5 rounded-full" style={{ background: "rgba(255,255,255,0.4)" }} />
              <div style={{ animation: "heartPulse 1.0s ease-in-out infinite" }}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="white" stroke="none">
                  <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                </svg>
              </div>
              <div className="w-10 h-0.5 rounded-full" style={{ background: "rgba(255,255,255,0.4)" }} />
            </div>
            {pct != null && (
              <span className="text-[11px] font-bold text-white/80">{pct}%</span>
            )}
          </div>

          <div className="flex flex-col items-center gap-2">
            <div style={{ filter: "drop-shadow(0 0 16px rgba(255,255,255,0.4))" }}>
              <AvatarPlaceholder name={`${partnerName} ${matchId}`} size={64} />
            </div>
            <p className="text-white text-xs font-semibold">{partnerName}</p>
          </div>
        </div>

        {/* Score badge */}
        {pct != null && (
          <div
            className="px-6 py-2 rounded-full mb-8"
            style={{
              background: "rgba(255,255,255,0.15)",
              backdropFilter: "blur(8px)",
              border: "1px solid rgba(255,255,255,0.25)",
            }}
          >
            <p className="text-white font-semibold text-sm">契合度 {pct}%</p>
          </div>
        )}

        {/* Exclusive mode notice */}
        <div
          className="w-full rounded-2xl px-5 py-4 mb-8 text-left"
          style={{
            background: "rgba(255,255,255,0.12)",
            backdropFilter: "blur(8px)",
            border: "1px solid rgba(255,255,255,0.2)",
          }}
        >
          <p className="text-white/90 text-xs font-semibold uppercase tracking-widest mb-2">专属模式已开启</p>
          <ul className="space-y-1.5">
            {[
              "你们将进入专属频道，其他匹配暂时暂停",
              "将为你们提供专属的关系成长建议",
              "你们的对话将得到优先级最高的 助手辅助",
            ].map((item) => (
              <li key={item} className="flex items-start gap-2 text-white/70 text-xs">
                <span className="mt-0.5">✦</span>
                {item}
              </li>
            ))}
          </ul>
        </div>

        {/* CTA */}
        <button
          type="button"
          onClick={onDismiss}
          className="w-full py-4 rounded-2xl font-semibold text-sm transition active:scale-[0.98]"
          style={{
            background: "white",
            color: "#8B3A3A",
            boxShadow: "0 8px 24px rgba(0,0,0,0.25)",
          }}
        >
          开始专属对话 →
        </button>
      </div>

      {/* Keyframe styles */}
      <style>{`
        @keyframes heartPulse {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.18); }
        }
        @keyframes floatUp {
          0%   { transform: translateY(0) rotate(-10deg); opacity: 0; }
          10%  { opacity: 0.7; }
          90%  { opacity: 0.3; }
          100% { transform: translateY(-90vh) rotate(15deg); opacity: 0; }
        }
      `}</style>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
function IconSparkle() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none">
      <path d="M12 2l2.09 6.26L20 10l-5.91 1.74L12 18l-2.09-6.26L4 10l5.91-1.74z" />
    </svg>
  );
}

function IconHeart({ filled = false }: { filled?: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill={filled ? "white" : "none"} stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
    </svg>
  );
}

export function DecisionPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const pushToast = useToastStore((s) => s.push);
  const userId = useAppStore((s) => s.currentUserId);
  const matchId = useAppStore((s) => s.selectedMatchId) ?? 1;
  const setHasHeartbeat = useAppStore((s) => s.setHasHeartbeat);
  const name = matchName(matchId);

  // Show the celebration overlay once heartbeat is confirmed
  const [showCelebration, setShowCelebration] = useState(false);

  const decision = useQuery({
    queryKey: ["decision", matchId],
    queryFn: () => getDecision(matchId),
  });

  const heartbeat = useMutation({
    mutationFn: () => confirmHeartbeat(matchId),
    onSuccess: async (data) => {
      if (data.status === "heartbeat") {
        setHasHeartbeat(true);
        setShowCelebration(true);
      } else {
        pushToast("success", "心动已发送，等待对方确认 💌");
      }
      await queryClient.invalidateQueries({ queryKey: ["decision", matchId] });
      await queryClient.invalidateQueries({ queryKey: ["matches", userId] });
    },
    onError: (error) => pushToast("error", (error as Error).message),
  });

  // Also show celebration if the match is already in heartbeat status when page loads
  useEffect(() => {
    if (decision.data?.status === "heartbeat" && !showCelebration) {
      // Don't auto-show on load — only on fresh confirmation
    }
  }, [decision.data?.status, showCelebration]);

  if (decision.isLoading) {
    return (
      <div className="px-4 pt-5 pb-6 space-y-4 animate-pulse">
        <div className="h-48 bg-slate-200 rounded-2xl" />
        <div className="h-6 bg-slate-200 rounded w-40" />
        <div className="h-32 bg-slate-100 rounded-2xl" />
        <div className="h-12 bg-slate-200 rounded-2xl" />
      </div>
    );
  }

  if (decision.isError) {
    return (
      <div className="mx-4 mt-5 p-4 text-sm text-red-600 rounded-2xl bg-red-50">
        {(decision.error as Error).message}
      </div>
    );
  }

  if (!decision.data) {
    return (
      <div className="mx-4 mt-5 p-4 text-sm text-slate-500 rounded-2xl bg-white"
        style={{ boxShadow: "0 2px 12px rgba(15,23,42,0.07)" }}>
        暂无匹配数据
      </div>
    );
  }

  const data = decision.data;
  const growthAreas = data.explanation.growth_areas ?? [];
  const traitBars = breakdownToTraits(data.score_breakdown);
  const isHeartbeat = data.status === "heartbeat";

  return (
    <>
      {/* ── Heartbeat celebration overlay ────────────────────────────────── */}
      {showCelebration && (
        <HeartbeatCelebration
          score={data.score}
          matchId={matchId}
          userId={userId}
          onDismiss={() => {
            setShowCelebration(false);
            navigate("/chat");
          }}
        />
      )}

      <div className="pb-6">
        {/* ── Matchmaker intro card ─────────────────────────────────────── */}
        <div
          className="mx-4 mt-4 px-4 py-3 rounded-2xl flex items-center gap-3"
          style={{ background: "#fdf4ff", border: "1px solid #e9d5ff" }}
        >
          <span className="text-xl leading-none">💑</span>
          <p className="text-xs leading-relaxed" style={{ color: "#7c3aed" }}>
            会陪着你们走 · 每对合适的人都需要时间了解，不要轻易放弃
          </p>
        </div>

        {/* ── Heartbeat banner (already in heartbeat mode) ─────────────── */}
        {isHeartbeat && (
          <div
            className="mx-4 mt-4 px-4 py-3 rounded-2xl flex items-center gap-3"
            style={{ background: "linear-gradient(135deg, #7a2535, #C4786B)" }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="white" stroke="none">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
            </svg>
            <div>
              <p className="text-white text-sm font-semibold">专属心动模式</p>
              <p className="text-white/70 text-xs">你们已进入彼此专属的关系旅程</p>
            </div>
          </div>
        )}
        {isHeartbeat && (
          <div className="px-4 mt-3">
            <button
              type="button"
              onClick={() => navigate("/chat")}
              className="w-full py-3 rounded-2xl text-sm font-semibold text-white transition active:scale-[0.98]"
              style={{ background: "linear-gradient(135deg, #7a2535, #C4786B)" }}
            >
              进入心动工作台 →
            </button>
          </div>
        )}

        {/* ── Mutual banner (both confirmed interest, ready for heartbeat) */}
        {data.status === "mutual" && !isHeartbeat && (
          <div
            className="mx-4 mt-4 px-4 py-3 rounded-2xl flex items-center gap-3"
            style={{ background: "#f0fdf4", border: "1px solid #bbf7d0" }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#16a34a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
            <div>
              <p className="text-sm font-semibold" style={{ color: "#15803d" }}>对方已回应心动</p>
              <p className="text-xs" style={{ color: "#16a34a" }}>双方均感兴趣，现在可以发送专属心动</p>
            </div>
          </div>
        )}

        {/* ── AI Portrait card ─────────────────────────────────────────── */}
        <div className="px-4 pt-5">
          <div
            className="bg-white p-4 rounded-2xl"
            style={{ boxShadow: "0 2px 12px rgba(15,23,42,0.07)" }}
          >
            <div className="flex items-start gap-3 mb-4">
              <div
                className="flex items-center justify-center rounded-full text-white shrink-0"
                style={{ width: "48px", height: "48px", background: "linear-gradient(135deg, #C4786B, #8B3A3A)" }}
              >
                <IconSparkle />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 leading-tight">
                  关于 {name} 的 性格画像
                </h2>
                <SectionLabel className="mt-0.5">心理性格分析</SectionLabel>
              </div>
            </div>

            <p className="text-sm italic leading-relaxed text-slate-600 mb-4">
              "{data.explanation.why_compatible}"
            </p>

            {traitBars.length > 0 && (
              <div className="grid grid-cols-2 gap-4 pt-3 border-t border-slate-100">
                {traitBars.map((t) => (
                  <TraitProgressBar key={t.label} label={t.label} value={t.value} />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* ── Match profile mini card ──────────────────────────────────── */}
        <div className="px-4 mt-4">
          <div
            className="bg-white p-4 rounded-2xl flex items-center gap-4"
            style={{ boxShadow: "0 2px 12px rgba(15,23,42,0.07)" }}
          >
            <AvatarPlaceholder name={`${name} ${matchId}`} size={56} />
            <div className="flex-1 min-w-0">
              <p className="text-base font-bold text-slate-900">{name}</p>
              <p className="text-xs text-slate-400 mt-0.5">匹配 #{matchId}</p>
              {data.score != null && (
                <p className="text-xs mt-0.5 font-semibold" style={{ color: "#8B3A3A" }}>
                  契合度 {Math.round(data.score * 100)}%
                </p>
              )}
              <p className="text-xs mt-1" style={{ color: data.eligible_for_heartbeat ? "#16a34a" : "#94a3b8" }}>
                {isHeartbeat
                  ? "❤️ 专属心动伴侣"
                  : data.status === "mutual"
                  ? "✓ 双方互感兴趣，可发心动"
                  : data.eligible_for_heartbeat
                  ? "✓ 可以发送心动"
                  : "尚未满足发心动条件"}
              </p>
            </div>
          </div>
        </div>

        {/* ── Growth areas ─────────────────────────────────────────────── */}
        {growthAreas.length > 0 && (
          <div className="px-4 mt-4">
            <div
              className="bg-white p-4 rounded-2xl"
              style={{ boxShadow: "0 2px 12px rgba(15,23,42,0.07)" }}
            >
              <p className="text-xs font-semibold uppercase tracking-widest text-slate-400 mb-3">成长空间</p>
              <ul className="space-y-2">
                {growthAreas.map((item) => (
                  <li key={item} className="flex items-start gap-2 text-sm text-slate-600">
                    <span className="text-slate-300 mt-0.5">•</span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* ── Risk flags ───────────────────────────────────────────────── */}
        {(data.explanation.risk_flags ?? []).length > 0 && (
          <div className="px-4 mt-4">
            <div
              className="bg-amber-50 p-4 rounded-2xl"
              style={{ border: "1px solid #fde68a" }}
            >
              <p className="text-xs font-semibold uppercase tracking-widest text-amber-600 mb-3">注意事项</p>
              <ul className="space-y-2">
                {data.explanation.risk_flags.map((flag) => (
                  <li key={flag} className="flex items-start gap-2 text-sm text-amber-800">
                    <span className="text-amber-400 mt-0.5">⚠</span>
                    {flag}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* ── Heartbeat button ─────────────────────────────────────────── */}
        {!isHeartbeat && (
          <div className="px-4 mt-5">
            <button
              type="button"
              onClick={() => heartbeat.mutate()}
              disabled={heartbeat.isPending || !data.eligible_for_heartbeat}
              className="w-full flex items-center justify-center gap-2 py-4 rounded-2xl text-sm font-semibold text-white transition active:scale-[0.98] disabled:opacity-50"
              style={{
                background: data.eligible_for_heartbeat
                  ? "linear-gradient(135deg, #C4786B, #8B3A3A)"
                  : "#CBD5E1",
                boxShadow: data.eligible_for_heartbeat ? "0 6px 20px rgba(139,58,58,0.35)" : "none",
              }}
            >
              <IconHeart filled />
              {heartbeat.isPending
                ? "发送中..."
                : data.eligible_for_heartbeat
                ? data.status === "mutual"
                  ? "确认心动，开始专属旅程 💌"
                  : "发送心动 💌"
                : "继续深入了解，心动条件尚未满足"}
            </button>

            {!data.eligible_for_heartbeat && (
              <p className="text-center text-xs text-slate-400 mt-2">
                {[
                  !data.rule_checks.score_gt_0_80 && "契合度需超过 80%",
                  !data.rule_checks.status_allows_heartbeat && "需要双方先确认感兴趣",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            )}
          </div>
        )}
        {/* ── AI chat entry ─────────────────────────────────────────────── */}
        <div className="px-4 mt-4">
          <button
            type="button"
            onClick={() => navigate("/")}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl text-sm transition active:scale-[0.98]"
            style={{
              background: "#f5f3ff",
              border: "1px solid #ddd6fe",
              color: "#7c3aed",
            }}
          >
            <span>🤝</span>
            <span>相处遇到困惑？和助手 聊聊 →</span>
          </button>
        </div>
      </div>
    </>
  );
}
