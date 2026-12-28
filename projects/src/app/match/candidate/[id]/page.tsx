"use client";

/**
 * ha2「查看决策」— mirrors iOS DecisionView (info + score + AI explanation + checks).
 * Replaces the old photo-forward “表达心动” candidate shell.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Lock } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { apiPath } from "@/lib/base-path";
import { cn } from "@/lib/utils";
import { scoreKeyLabel, matchStatusLabel } from "@/lib/display-labels";

type MatchProfile = {
  nickname?: string | null;
  age?: number | null;
  occupation?: string | null;
  location?: string | null;
  photo_url?: string | null;
  photo_presentation_label?: string | null;
  matched_preferences?: string[];
  risk_flags?: string[];
};

type MatchRow = {
  id: number;
  candidate_user_id: string;
  candidate_id?: string;
  score: number;
  status: string;
  score_breakdown?: Record<string, number>;
  ai_reason_text?: string | null;
  confirmed_by_me?: boolean;
  declined_by_me?: boolean;
  photo_unlocked?: boolean;
  photo_preview?: string | null;
  wait_deadline?: string | null;
  profile?: MatchProfile;
  bio?: string;
};

type BillingStatus = {
  hasActiveCoverage: boolean;
  unlockedCandidateIds?: string[];
  perActionPriceYuan: number;
};

const HEARTBEAT_THRESHOLD = 0.8;

function scoreText(score: number) {
  return `${Math.round(Math.max(0, Math.min(score, 1)) * 100)}%`;
}

function metaLine(profile?: MatchProfile | null) {
  if (!profile) return "";
  const bits: string[] = [];
  if (profile.age != null) bits.push(`${profile.age}岁`);
  if (profile.occupation) bits.push(profile.occupation);
  if (profile.location) bits.push(profile.location);
  return bits.join(" · ");
}

function statusText(status: string, eligible: boolean) {
  if (status === "heartbeat") return "已进入心动";
  if (status === "mutual") return eligible ? "双向确认 · 可进心动" : "双向确认";
  if (status === "pending") return "待双方确认";
  return matchStatusLabel(status);
}

export default function CandidateDecisionPage() {
  const params = useParams();
  const router = useRouter();
  const { user } = useAuth();
  const candidateId = String(params.id || "");

  const [row, setRow] = useState<MatchRow | null>(null);
  const [billing, setBilling] = useState<BillingStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2400);
  };

  const load = useCallback(async () => {
    setLoadFailed(false);
    try {
      const [candRes, billRes] = await Promise.all([
        fetch(apiPath("/api/match/candidates"), { credentials: "include" }),
        fetch(apiPath("/api/match/billing"), { credentials: "include" }),
      ]);
      if (!candRes.ok) {
        setLoadFailed(true);
        return;
      }
      const candData = await candRes.json();
      const billData = await billRes.json().catch(() => ({}));
      if (billData.status) setBilling(billData.status);

      const matches: MatchRow[] = candData.matches || [];
      const expressed: Array<{
        match_id: string;
        target_user_id: string;
        score: number | null;
        status: string;
        ai_reason_text: string | null;
        other_confirmed: boolean;
        profile: MatchProfile;
        wait_deadline?: string | null;
      }> = Array.isArray(candData.expressed) ? candData.expressed : [];

      const fromMatches = matches.find(
        (m) => String(m.candidate_id || m.candidate_user_id) === candidateId,
      );
      if (fromMatches) {
        setRow(fromMatches);
        return;
      }

      const fromExpressed = expressed.find((e) => e.target_user_id === candidateId);
      if (fromExpressed) {
        setRow({
          id: Number(fromExpressed.match_id) || 0,
          candidate_user_id: fromExpressed.target_user_id,
          candidate_id: fromExpressed.target_user_id,
          score: fromExpressed.score ?? 0,
          status: fromExpressed.status,
          ai_reason_text: fromExpressed.ai_reason_text,
          confirmed_by_me: true,
          photo_unlocked: Boolean(fromExpressed.profile?.photo_url),
          wait_deadline: fromExpressed.wait_deadline,
          profile: fromExpressed.profile,
        });
        return;
      }

      setRow(null);
    } catch {
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  }, [candidateId]);

  useEffect(() => {
    void load();
  }, [load]);

  const unlocked = useMemo(() => {
    if (!row) return false;
    if (row.photo_unlocked) return true;
    if (billing?.hasActiveCoverage) return true;
    const id = row.candidate_id || row.candidate_user_id;
    return Boolean(billing?.unlockedCandidateIds?.includes(id));
  }, [row, billing]);

  const eligibleForHeartbeat = (row?.score ?? 0) > HEARTBEAT_THRESHOLD;
  const price = billing?.perActionPriceYuan ?? 10;
  const name = row?.profile?.nickname || "候选人";
  const photo = unlocked ? row?.profile?.photo_url || null : null;
  const breakdown = row?.score_breakdown
    ? Object.entries(row.score_breakdown).sort((a, b) => b[1] - a[1])
    : [];
  const checks = [
    {
      ok: (row?.score ?? 0) > HEARTBEAT_THRESHOLD,
      label: `匹配分 > ${Math.round(HEARTBEAT_THRESHOLD * 100)}%`,
    },
    {
      ok: Boolean(row?.confirmed_by_me) || row?.status === "mutual" || row?.status === "heartbeat",
      label: "你已确认感兴趣",
    },
    {
      ok: row?.status === "mutual" || row?.status === "heartbeat",
      label: "对方已确认感兴趣",
    },
  ];

  const confirmInterest = async () => {
    if (!user || !row || confirming) return;
    setConfirming(true);
    try {
      const res = await fetch(apiPath("/api/crush"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          userId: user.id,
          candidateId: row.candidate_id || row.candidate_user_id,
          action: "interested",
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { isMutual?: boolean };
      showToast("已确认感兴趣");
      if (data.isMutual) {
        router.push("/crush");
        return;
      }
      await load();
    } finally {
      setConfirming(false);
    }
  };

  const unlockPhoto = async () => {
    if (!user || !row || unlocking) return;
    setUnlocking(true);
    try {
      const res = await fetch(apiPath("/api/match/billing"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          kind: "action",
          action: "unlock_photo",
          candidateId: row.candidate_id || row.candidate_user_id,
          confirm: true,
          userId: user.id,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || "演示支付失败");
        return;
      }
      if (data.status) setBilling(data.status);
      showToast(data.notice || "已解锁照片");
      await load();
    } finally {
      setUnlocking(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center bg-[--bg-deep] text-[--text-muted]">
        正在加载决策信息...
      </div>
    );
  }

  if (loadFailed) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 bg-[--bg-deep] px-6">
        <p className="text-sm text-[--text-muted]">无法加载决策信息，请检查网络后重试</p>
        <button
          type="button"
          onClick={() => {
            setLoading(true);
            void load();
          }}
          className="rounded-xl bg-[--accent-warm] px-4 py-2 text-sm text-[--bg-deep]"
        >
          重试
        </button>
      </div>
    );
  }

  if (!row) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 bg-[--bg-deep] px-6">
        <p className="text-sm text-[--text-muted]">找不到该匹配对象</p>
        <button
          type="button"
          onClick={() => router.push("/match")}
          className="text-sm text-[--accent-warm]"
        >
          返回合拍
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col bg-[--bg-deep]">
      <header className="flex items-center gap-3 px-6 pt-12 pb-4">
        <button
          type="button"
          onClick={() => router.back()}
          className="flex h-8 w-8 items-center justify-center rounded-full bg-white/5 text-[--text-main]"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <h1 className="font-serif text-xl font-medium text-[--text-main]">匹配决策</h1>
      </header>

      <div className="flex-1 overflow-y-auto px-6 pb-28">
        {/* Header — iOS info-forward, not photo hero */}
        <section className="mb-4 rounded-2xl border border-white/5 bg-white/[0.03] p-5">
          <div className="flex items-start gap-3">
            <div className="relative h-[52px] w-[52px] shrink-0 overflow-hidden rounded-full bg-white/5">
              {photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={photo}
                  alt=""
                  className={cn("h-full w-full object-cover", !unlocked && "scale-110 blur-xl")}
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-[--accent-warm]">
                  {name.charAt(0)}
                </div>
              )}
              {!unlocked && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                  <Lock className="h-3.5 w-3.5 text-[--accent-warm]" />
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="font-serif text-lg text-[--text-main]">{name}</h2>
              {metaLine(row.profile) ? (
                <p className="mt-0.5 text-xs text-[--text-muted]">{metaLine(row.profile)}</p>
              ) : null}
              {row.profile?.photo_presentation_label ? (
                <p className="mt-0.5 text-[10px] text-[#C4B5A0]">
                  {row.profile.photo_presentation_label}
                </p>
              ) : null}
              <p className="mt-2 text-xs leading-relaxed text-[--text-muted]">
                查看当前关系是否已经进入心动推进阶段。进入心动后可在心动工作台与对方真实双向聊天。
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => router.push(`/match/chat/${encodeURIComponent(String(params.id))}`)}
            className="mt-4 w-full rounded-xl border border-white/15 py-2.5 text-sm text-[--text-main]"
          >
            申请聊天
          </button>
          {!unlocked && (
            <button
              type="button"
              disabled={unlocking}
              onClick={() => void unlockPhoto()}
              className="mt-4 w-full rounded-xl border border-[--accent-warm]/40 py-2.5 text-sm text-[--accent-warm] disabled:opacity-60"
            >
              {unlocking
                ? "演示支付中..."
                : `申请看照片 · ¥${price.toFixed(0)}（演示支付）`}
            </button>
          )}
        </section>

        {row.status === "mutual" || row.status === "heartbeat" ? (
          <div className="mb-4 rounded-2xl border border-[--accent-green]/30 bg-[--accent-green]/10 px-4 py-3 text-sm text-[--accent-green]">
            对方已回应心动，可以进入心动工作台继续推进
          </div>
        ) : null}

        {/* Score */}
        <section className="mb-4 rounded-2xl border border-white/5 bg-white/[0.03] p-5">
          <h3 className="mb-3 text-xs font-semibold tracking-wide text-[--text-muted]">
            匹配分
          </h3>
          <div className="flex items-baseline gap-3">
            <span className="text-4xl font-bold text-[--accent-warm]">
              {scoreText(row.score)}
            </span>
            <span className="text-sm text-[--text-muted]">
              {statusText(row.status, eligibleForHeartbeat)}
            </span>
          </div>
          {breakdown.length > 0 ? (
            <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-5">
              {breakdown.map(([k, v]) => (
                <div
                  key={k}
                  className="rounded-xl bg-white/[0.04] px-2 py-2 text-center"
                >
                  <div className="text-[10px] text-[--text-muted]">
                    {scoreKeyLabel(k)}
                  </div>
                  <div className="mt-0.5 text-xs font-semibold text-[--text-main]">
                    {Math.round(v * 100)}%
                  </div>
                </div>
              ))}
            </div>
          ) : null}
          <p className="mt-3 text-[10px] text-[--text-muted]">
            分项由确定性规则计算，系统不参与排序决策。
          </p>
        </section>

        {/* AI explanation */}
        <section className="mb-4 rounded-2xl border border-white/5 bg-white/[0.03] p-5">
          <h3 className="mb-3 text-xs font-semibold tracking-wide text-[--text-muted]">
            匹配解读
          </h3>
          <p className="text-sm leading-relaxed text-[--text-main]">
            {row.ai_reason_text || "暂无解释文案。"}
          </p>
          {(row.profile?.risk_flags || []).length > 0 ? (
            <p className="mt-3 text-xs text-red-300">
              风险提示：{(row.profile?.risk_flags || []).join(" · ")}
            </p>
          ) : null}
          {(row.profile?.matched_preferences || []).length > 0 ? (
            <div className="mt-3 flex flex-wrap gap-2">
              {(row.profile?.matched_preferences || []).map((t) => (
                <span
                  key={t}
                  className="rounded-full bg-white/5 px-2.5 py-0.5 text-[11px] text-[--text-main]"
                >
                  {t}
                </span>
              ))}
            </div>
          ) : null}
        </section>

        {/* Eligibility checks — iOS checksCard */}
        <section className="mb-4 rounded-2xl border border-white/5 bg-white/[0.03] p-5">
          <h3 className="mb-3 text-xs font-semibold tracking-wide text-[--text-muted]">
            心动资格检查
          </h3>
          <ul className="space-y-2">
            {checks.map((c) => (
              <li
                key={c.label}
                className={cn(
                  "flex items-center gap-2 text-sm",
                  c.ok ? "text-[--accent-green]" : "text-[--text-muted]",
                )}
              >
                <span>{c.ok ? "✓" : "○"}</span>
                <span>{c.label}</span>
              </li>
            ))}
          </ul>
        </section>

        {!row.confirmed_by_me && row.status === "pending" ? (
          <button
            type="button"
            disabled={confirming}
            onClick={() => void confirmInterest()}
            className="mb-3 w-full rounded-xl bg-gradient-to-r from-[--accent-warm] to-[--accent-warm]/80 py-3 text-sm font-medium text-[--bg-deep] disabled:opacity-60"
          >
            {confirming ? "处理中..." : "确认感兴趣"}
          </button>
        ) : null}

        {row.status === "mutual" || row.status === "heartbeat" ? (
          <button
            type="button"
            onClick={() => router.push("/crush")}
            className="w-full rounded-xl bg-gradient-to-r from-[--accent-warm] to-[--accent-warm]/80 py-3 text-sm font-medium text-[--bg-deep]"
          >
            进入心动工作台
          </button>
        ) : (
          <button
            type="button"
            onClick={() => router.push("/match")}
            className="w-full rounded-xl border border-white/10 py-3 text-sm text-[--text-muted]"
          >
            返回合拍列表
          </button>
        )}
      </div>

      {toast ? (
        <div className="fixed bottom-10 left-1/2 z-[70] -translate-x-1/2 rounded-full bg-white/90 px-4 py-2 text-sm text-[--bg-deep] shadow-lg">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
