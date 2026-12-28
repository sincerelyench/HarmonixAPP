"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { harmonyTabVisible } from "@/lib/harmony-rules";
import { BackToHome } from "@/components/back-to-home";
import { fetchHasMutualContact } from "@/components/bottom-nav";
import { PrivacyBadge } from "@/components/privacy-badge";
import { useAuth } from "@/lib/auth-context";
import { apiPath } from "@/lib/base-path";
import { offerFromRejectionReason } from "@/lib/plan-offer";
import { cn } from "@/lib/utils";
import { FEEDBACK_TAG_OPTIONS } from "@/lib/match-inbound";
import { scoreKeyLabel, matchStatusLabel } from "@/lib/display-labels";
import { getLocalBotDot, markBotReplied, markBotSeen } from "@/lib/bot-status";
import { CreditCard, Lock, SlidersHorizontal } from "lucide-react";
import { MatchEmptyGuide } from "@/components/match-empty-guide";
import type { EmptyInsightApiPayload } from "@/lib/match-empty-insight";

type SubTab = "candidates" | "expressed" | "received";

type MatchProfile = {
  nickname?: string | null;
  age?: number | null;
  occupation?: string | null;
  location?: string | null;
  photo_url?: string | null;
  photo_presentation_label?: string | null;
  matched_preferences?: string[];
  risk_flags?: string[];
  verification_status?: string;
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
};

type ExpressedRow = {
  match_id: string;
  target_user_id: string;
  score: number | null;
  ai_reason_text: string | null;
  status: string;
  other_confirmed: boolean;
  other_declined: boolean;
  seen_by_other: boolean;
  rejection_reason?: string | null;
  wait_deadline?: string | null;
  profile: MatchProfile & { nickname: string };
};

type ReceivedRow = {
  match_id: string;
  requester_user_id: string;
  score: number;
  status: string;
  ai_reason_text: string;
  wait_deadline?: string | null;
  profile: MatchProfile & { nickname: string };
};

type BillingStatus = {
  hasActiveCoverage: boolean;
  activePlanTitle?: string | null;
  refundPromise?: boolean;
  perActionPriceYuan: number;
  paymentLabel?: string;
  unlockedCandidateIds?: string[];
};

type PlanInfo = {
  code: string;
  priceYuan: number;
  title: string;
  subtitle: string;
  refundPromise: boolean;
};

const GENDER_OPTIONS = [
  { value: null as string | null, label: "异性默认" },
  { value: "male", label: "男生" },
  { value: "female", label: "女生" },
  { value: "any", label: "不限" },
];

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

function deadlineLine(raw?: string | null): { text: string; urgent: boolean } | null {
  if (!raw) return null;
  const target = new Date(raw);
  if (Number.isNaN(target.getTime())) return null;
  const days = Math.ceil((target.getTime() - Date.now()) / 86400000);
  if (days < 0) return { text: "已过等待时限", urgent: true };
  if (days === 0) return { text: "等待回应截止：今天", urgent: true };
  return { text: `等待回应截止：${days} 天后`, urgent: days <= 2 };
}

function statusLabel(status: string) {
  return matchStatusLabel(status);
}

export default function MatchPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [subTab, setSubTab] = useState<SubTab>("candidates");
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [matches, setMatches] = useState<MatchRow[]>([]);
  const [expressedApi, setExpressedApi] = useState<ExpressedRow[]>([]);
  const [received, setReceived] = useState<ReceivedRow[]>([]);
  const [feedbackTags, setFeedbackTags] = useState<string[]>(FEEDBACK_TAG_OPTIONS);
  const [billing, setBilling] = useState<BillingStatus | null>(null);
  const [plans, setPlans] = useState<PlanInfo[]>([]);
  const [showPlans, setShowPlans] = useState(false);
  const [showPrefs, setShowPrefs] = useState(false);
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<Set<number>>(new Set());
  const [pendingDecline, setPendingDecline] = useState<Set<string>>(new Set());
  const [localExpressed, setLocalExpressed] = useState<Set<number>>(new Set());
  const [feedbackTarget, setFeedbackTarget] = useState<MatchRow | null>(null);
  const [feedbackText, setFeedbackText] = useState("");
  const [feedbackSelected, setFeedbackSelected] = useState<Set<string>>(new Set());
  const [feedbackSubmitting, setFeedbackSubmitting] = useState(false);
  const [declineTarget, setDeclineTarget] = useState<{ matchId: string; name: string } | null>(
    null,
  );
  const [declineReason, setDeclineReason] = useState("");
  const savedRejectionRef = useRef<string | null>(null);

  // preferences sheet
  const [prefsLoading, setPrefsLoading] = useState(false);
  const [prefsSaving, setPrefsSaving] = useState(false);
  const [prefsError, setPrefsError] = useState<string | null>(null);
  const [prefMinAge, setPrefMinAge] = useState("");
  const [prefMaxAge, setPrefMaxAge] = useState("");
  const [prefGender, setPrefGender] = useState<string | null>(null);
  const [prefLocations, setPrefLocations] = useState("");
  const [prefPriority, setPrefPriority] = useState("");
  const [prefDealbreakers, setPrefDealbreakers] = useState("");
  const [emptyInsight, setEmptyInsight] = useState<EmptyInsightApiPayload | null>(
    null,
  );

  const price = billing?.perActionPriceYuan ?? 10;

  const fresh = useMemo(
    () =>
      matches
        .filter(
          (m) =>
            !m.confirmed_by_me &&
            !m.declined_by_me &&
            !localExpressed.has(m.id) &&
            m.status === "pending",
        )
        .sort((a, b) => b.score - a.score),
    [matches, localExpressed],
  );

  const expressedFallback = useMemo(
    () =>
      matches.filter(
        (m) =>
          (m.confirmed_by_me || localExpressed.has(m.id)) &&
          !expressedApi.some((e) => e.target_user_id === (m.candidate_id || m.candidate_user_id)),
      ),
    [matches, localExpressed, expressedApi],
  );

  const expressedCount = expressedApi.length + expressedFallback.length;

  useEffect(() => {
    for (const item of expressedApi) {
      const offer = offerFromRejectionReason(item.rejection_reason || "");
      if (!offer || savedRejectionRef.current === offer.focus) continue;
      savedRejectionRef.current = offer.focus;
      void fetch(apiPath("/api/profile"), {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile: { plan_offer: offer } }),
      }).catch(() => undefined);
      break;
    }
  }, [expressedApi]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2400);
  };

  const reload = useCallback(async () => {
    if (!user?.id) return;
    const [candRes, billRes, insightRes] = await Promise.all([
      fetch(apiPath("/api/match/candidates"), { credentials: "include" }),
      fetch(apiPath("/api/match/billing"), { credentials: "include" }),
      fetch(apiPath("/api/match/empty-insight"), { credentials: "include" }),
    ]);
    if (!candRes.ok) {
      setLoadFailed(true);
      return;
    }
    const candData = await candRes.json();
    const billData = await billRes.json().catch(() => ({}));
    const insightData = insightRes.ok
      ? await insightRes.json().catch(() => null)
      : null;
    setMatches(candData.matches || []);
    setExpressedApi(Array.isArray(candData.expressed) ? candData.expressed : []);
    setReceived(Array.isArray(candData.received) ? candData.received : []);
    if (Array.isArray(candData.feedback_tags) && candData.feedback_tags.length) {
      setFeedbackTags(candData.feedback_tags);
    }
    if (billData.status) setBilling(billData.status);
    if (Array.isArray(billData.plans)) setPlans(billData.plans);
    if (insightData && typeof insightData === "object" && !insightData.error) {
      setEmptyInsight(insightData as EmptyInsightApiPayload);
    } else {
      setEmptyInsight(null);
    }
    setLoadFailed(false);
  }, [user?.id]);

  const [matchAttention, setMatchAttention] = useState<"red" | "yellow" | null>(null);

  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;
    void (async () => {
      const inHeartbeat = await fetchHasMutualContact(user.id);
      if (cancelled) return;
      if (!harmonyTabVisible(inHeartbeat)) {
        router.replace("/crush");
        return;
      }
      try {
        await reload();
        // Opening 合拍 clears red → yellow until reply/dismiss.
        await markBotSeen("match");
        if (!cancelled) setMatchAttention(getLocalBotDot("match"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id, reload]);

  const clearMatchAttention = async (dismiss = false) => {
    await markBotReplied("match", { dismiss });
    setMatchAttention(null);
  };

  const loadReceived = async () => {
    const res = await fetch(apiPath("/api/match/received"), { credentials: "include" });
    if (!res.ok) return;
    const data = await res.json();
    setReceived(Array.isArray(data.received) ? data.received : []);
  };

  const onSubTab = (tab: SubTab) => {
    setSubTab(tab);
    if (tab === "received") void loadReceived();
    if (tab === "expressed") void reload();
  };

  const confirmInterest = async (row: MatchRow) => {
    if (!user || pendingConfirm.has(row.id)) return;
    setPendingConfirm((s) => new Set(s).add(row.id));
    try {
      await fetch(apiPath("/api/crush"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          userId: user.id,
          candidateId: row.candidate_id || row.candidate_user_id,
          action: "interested",
        }),
      });
      setLocalExpressed((s) => new Set(s).add(row.id));
      showToast("已确认感兴趣");
      await clearMatchAttention();
      await reload();
      // iOS: stay on 合拍候选；卡片移出 fresh → 已表达计数上升
    } finally {
      setPendingConfirm((s) => {
        const n = new Set(s);
        n.delete(row.id);
        return n;
      });
    }
  };

  const unlockPhoto = async (row: MatchRow) => {
    if (!user || paying) return;
    setPaying(true);
    setPayError(null);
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
        setPayError(data.error || "演示支付失败");
        showToast(data.error || "演示支付失败");
        return;
      }
      if (data.status) setBilling(data.status);
      showToast(data.notice || "已解锁照片");
      await reload();
    } catch {
      showToast("网络异常");
    } finally {
      setPaying(false);
    }
  };

  const buyPlan = async (planCode: string) => {
    if (!user) return;
    setPaying(true);
    setPayError(null);
    try {
      const res = await fetch(apiPath("/api/match/billing"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ kind: "plan", planCode, confirm: true, userId: user.id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPayError(data.error || "购买失败");
        return;
      }
      if (data.status) setBilling(data.status);
      showToast(data.notice || "购买成功");
      await reload();
      setShowPlans(false);
    } catch {
      setPayError("网络异常");
    } finally {
      setPaying(false);
    }
  };

  const addSlot = async () => {
    if (!user || paying) return;
    setPaying(true);
    try {
      const res = await fetch(apiPath("/api/match/billing"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          kind: "action",
          action: "add_match_slot",
          confirm: true,
          userId: user.id,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.status) {
        setBilling(data.status);
        showToast(data.notice || "已增加合拍对象名额");
        await reload();
      }
    } finally {
      setPaying(false);
    }
  };

  const declineReceived = async (matchId: string, reason: string) => {
    if (pendingDecline.has(matchId)) return;
    setPendingDecline((s) => new Set(s).add(matchId));
    try {
      const res = await fetch(apiPath("/api/match/received"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          matchId,
          action: "decline",
          reason: reason.trim() || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setReceived(Array.isArray(data.received) ? data.received : []);
        showToast("已婉拒");
        await clearMatchAttention();
      }
    } finally {
      setPendingDecline((s) => {
        const n = new Set(s);
        n.delete(matchId);
        return n;
      });
    }
  };

  const openFeedback = (row: MatchRow) => {
    setFeedbackTarget(row);
    setFeedbackText("");
    setFeedbackSelected(new Set());
  };

  const submitFeedback = async () => {
    if (!feedbackTarget || feedbackSubmitting) return;
    setFeedbackSubmitting(true);
    try {
      const res = await fetch(apiPath("/api/match/feedback"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          matchId: feedbackTarget.id,
          candidateId: feedbackTarget.candidate_id || feedbackTarget.candidate_user_id,
          text: feedbackText.trim() || null,
          tags: feedbackSelected.size ? [...feedbackSelected] : null,
        }),
      });
      if (res.ok) {
        showToast("反馈已提交，谢谢你");
        setFeedbackTarget(null);
      }
    } finally {
      setFeedbackSubmitting(false);
    }
  };

  const openPrefs = async () => {
    setShowPrefs(true);
    setPrefsLoading(true);
    setPrefsError(null);
    try {
      const res = await fetch(apiPath("/api/match/preferences"), { credentials: "include" });
      const data = await res.json();
      if (!res.ok) {
        setPrefsError(data.error || "加载失败");
        return;
      }
      setPrefMinAge(data.minAge != null ? String(data.minAge) : "");
      setPrefMaxAge(data.maxAge != null ? String(data.maxAge) : "");
      setPrefGender(data.preferredGender ?? null);
      setPrefLocations((data.preferredLocations || []).join("，"));
      setPrefPriority((data.priorityTags || []).join("，"));
      setPrefDealbreakers((data.dealbreakers || []).join("，"));
    } catch {
      setPrefsError("网络异常");
    } finally {
      setPrefsLoading(false);
    }
  };

  const savePrefs = async () => {
    setPrefsSaving(true);
    setPrefsError(null);
    try {
      const res = await fetch(apiPath("/api/match/preferences"), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          minAge: prefMinAge.trim() || null,
          maxAge: prefMaxAge.trim() || null,
          preferredGender: prefGender,
          preferredLocations: prefLocations,
          priorityTags: prefPriority,
          dealbreakers: prefDealbreakers,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPrefsError(data.error || "保存失败");
        return;
      }
      setShowPrefs(false);
      showToast("偏好已保存");
    } catch {
      setPrefsError("网络异常");
    } finally {
      setPrefsSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center bg-[--bg-deep] text-[--text-muted]">
        正在加载匹配候选...
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col bg-[--bg-deep]">
      <header className="px-6 pt-12 pb-3">
        <BackToHome className="mb-3" />
        <h1 className="font-serif text-2xl text-[--text-main]">合拍</h1>
        <p className="mt-1 text-sm text-[--text-muted]">
          结构化画像 + 确定性匹配，不是随机刷卡。
        </p>
        {matchAttention === "yellow" ? (
          <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-[#E8C15D]/35 bg-[#E8C15D]/10 px-3 py-2 text-sm text-[--text-main]">
            <span>已查看主动提醒；处理「收到的心动」或点知道了可清黄点。</span>
            <button
              type="button"
              className="shrink-0 rounded-lg bg-white/10 px-2.5 py-1 text-xs"
              onClick={() => void clearMatchAttention(true)}
            >
              知道了
            </button>
          </div>
        ) : null}
      </header>

      <div className="px-6">
        <div className="mb-3 grid grid-cols-3 gap-2 rounded-2xl bg-white/[0.04] p-1">
          {(
            [
              ["candidates", "合拍候选"],
              ["expressed", "已表达"],
              ["received", "收到的心动"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => onSubTab(key)}
              className={cn(
                "rounded-xl py-2 text-xs font-medium transition",
                subTab === key
                  ? "bg-[--accent-warm] text-[--bg-deep]"
                  : "text-[--text-muted]",
              )}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="mb-4 rounded-2xl border border-white/5 bg-white/[0.03] p-4">
          <div className="flex flex-wrap items-center gap-2">
            <Metric title="候选" value={fresh.length} />
            <Metric title="已表达" value={expressedCount} />
            <Metric title="收到的心动" value={received.length} />
            <div className="ml-auto flex gap-2">
              <button
                type="button"
                onClick={() => void openPrefs()}
                className="flex items-center gap-1 rounded-full border border-white/10 px-3 py-1.5 text-[11px] text-[--text-main]"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                匹配偏好
              </button>
              <button
                type="button"
                onClick={() => {
                  setPayError(null);
                  setShowPlans(true);
                }}
                className="flex items-center gap-1 rounded-full border border-white/10 px-3 py-1.5 text-[11px] text-[--text-main]"
              >
                <CreditCard className="h-3.5 w-3.5" />
                套餐
              </button>
            </div>
          </div>
          {billing?.hasActiveCoverage ? (
            <p className="mt-3 text-xs text-[--accent-green]/90">
              {billing.activePlanTitle || "会员"}已生效
              {billing.refundPromise ? " · 含退款承诺（演示/待人工）" : " · 无退款承诺"}
            </p>
          ) : (
            <p className="mt-3 text-xs text-[--text-muted]">
              按次 ¥{price.toFixed(0)}：看照片 / 增加对象（演示支付）
            </p>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-6 pb-28">
        {subTab === "candidates" && (
          <>
            {fresh.length === 0 && loadFailed ? (
              <Empty
                title="无法加载匹配候选"
                message="请检查网络后重试"
                actionLabel="重试"
                onAction={() => void reload()}
              />
            ) : fresh.length === 0 ? (
              <MatchEmptyGuide
                insight={emptyInsight}
                onOpenPrefs={() => void openPrefs()}
                onOpenPlans={() => {
                  setPayError(null);
                  setShowPlans(true);
                }}
              />
            ) : (
              fresh.map((row, index) => (
                <CandidateCard
                  key={row.id}
                  row={row}
                  index={index}
                  price={price}
                  covered={Boolean(billing?.hasActiveCoverage)}
                  unlockedIds={billing?.unlockedCandidateIds || []}
                  confirming={pendingConfirm.has(row.id)}
                  unlockBusy={paying}
                  onConfirm={() => void confirmInterest(row)}
                  onUnlock={() => void unlockPhoto(row)}
                  onChat={() =>
                    router.push(
                      `/match/chat/${encodeURIComponent(String(row.candidate_id || row.candidate_user_id))}`,
                    )
                  }
                  onFeedback={() => openFeedback(row)}
                />
              ))
            )}
          </>
        )}

        {subTab === "expressed" && (
          <>
            {expressedCount === 0 ? (
              <Empty
                title="还没有表达过兴趣"
                message="点击候选里的确认感兴趣后，会在这里追踪对方是否查看和回应。"
              />
            ) : (
              <>
                {expressedApi.map((item) => (
                  <ExpressedCard
                    key={item.match_id}
                    name={item.profile.nickname}
                    meta={metaLine(item.profile)}
                    score={item.score}
                    reason={item.ai_reason_text}
                    rejectionReason={item.rejection_reason || null}
                    stateLabel={
                      item.other_declined
                        ? "已婉拒"
                        : item.other_confirmed || item.status === "mutual"
                          ? "也感兴趣"
                          : "等待回应"
                    }
                    seen={item.seen_by_other}
                    deadline={deadlineLine(item.wait_deadline)}
                    prefs={item.profile.matched_preferences || []}
                    onDecision={() =>
                      router.push(`/match/candidate/${item.target_user_id}`)
                    }
                  />
                ))}
                {expressedFallback.map((row) => (
                  <ExpressedCard
                    key={row.id}
                    name={row.profile?.nickname || "候选人"}
                    meta={metaLine(row.profile)}
                    score={row.score}
                    reason={row.ai_reason_text || null}
                    rejectionReason={null}
                    stateLabel="等待回应"
                    seen={false}
                    deadline={deadlineLine(row.wait_deadline)}
                    prefs={row.profile?.matched_preferences || []}
                    onDecision={() =>
                      router.push(
                        `/match/candidate/${row.candidate_id || row.candidate_user_id}`,
                      )
                    }
                  />
                ))}
              </>
            )}
          </>
        )}

        {subTab === "received" && (
          <>
            {received.length === 0 ? (
              <Empty
                title="还没有收到心动"
                message="当对方先确认感兴趣后，会显示在这里。"
              />
            ) : (
              received.map((item) => (
                <ReceivedCard
                  key={item.match_id}
                  item={item}
                  declining={pendingDecline.has(item.match_id)}
                  onDecision={() =>
                    router.push(`/match/candidate/${item.requester_user_id}`)
                  }
                  onDecline={() => {
                    setDeclineReason("");
                    setDeclineTarget({
                      matchId: item.match_id,
                      name: item.profile.nickname,
                    });
                  }}
                />
              ))
            )}
          </>
        )}
      </div>

      <div className="pointer-events-none fixed bottom-20 left-0 right-0 flex justify-center">
        <PrivacyBadge />
      </div>

      {toast ? (
        <div className="fixed bottom-28 left-1/2 z-[70] -translate-x-1/2 rounded-full bg-white/90 px-4 py-2 text-sm text-[--bg-deep] shadow-lg">
          {toast}
        </div>
      ) : null}

      {declineTarget ? (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/55 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-t-3xl border-t border-white/10 bg-[--bg-deep] p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
            <h2 className="font-serif text-xl text-[--text-main]">婉拒 {declineTarget.name}</h2>
            <p className="mt-2 text-xs text-[--text-muted]">
              可以留一句原因。对方会看到这句话。只有理由里有可以练习的相处方式时，对方的提升计划才会出现。距离、年龄或单纯不合适不会出现。
            </p>
            <textarea
              value={declineReason}
              onChange={(e) => setDeclineReason(e.target.value)}
              placeholder="例如：聊天时感觉不太会接话"
              rows={3}
              className="mt-4 w-full rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-[--text-main] outline-none placeholder:text-[--text-muted]"
            />
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                className="flex-1 rounded-xl border border-white/10 py-2 text-sm text-[--text-muted]"
                onClick={() => setDeclineTarget(null)}
              >
                取消
              </button>
              <button
                type="button"
                className="flex-1 rounded-xl bg-[--accent-warm] py-2 text-sm font-semibold text-[--bg-deep]"
                onClick={() => {
                  const id = declineTarget.matchId;
                  const text = declineReason;
                  setDeclineTarget(null);
                  void declineReceived(id, text);
                }}
              >
                确认婉拒
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Feedback sheet — iOS「不合适 / 告诉助手」 */}
      {feedbackTarget && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/55 backdrop-blur-sm">
          <div className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-t-3xl border-t border-white/10 bg-[--bg-deep] p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-serif text-xl text-[--text-main]">告诉助手 你的感受</h2>
              <button
                type="button"
                className="text-sm text-[--accent-warm]"
                onClick={() => setFeedbackTarget(null)}
              >
                关闭
              </button>
            </div>
            <p className="mb-4 text-xs text-[--text-muted]">
              你的反馈将帮助系统更好理解你的偏好（不改变匹配评分）
            </p>
            <div className="mb-4 space-y-2">
              {feedbackTags.map((tag) => {
                const on = feedbackSelected.has(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() =>
                      setFeedbackSelected((prev) => {
                        const n = new Set(prev);
                        if (n.has(tag)) n.delete(tag);
                        else n.add(tag);
                        return n;
                      })
                    }
                    className={cn(
                      "flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm",
                      on ? "bg-[--accent-warm]/15 text-[--accent-warm]" : "bg-white/[0.04] text-[--text-main]",
                    )}
                  >
                    <span>{tag}</span>
                    {on ? <span>✓</span> : null}
                  </button>
                );
              })}
            </div>
            <textarea
              value={feedbackText}
              onChange={(e) => setFeedbackText(e.target.value)}
              placeholder="也可以补充一句你的真实想法"
              rows={3}
              className="mb-4 w-full rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-[--text-main] outline-none placeholder:text-[--text-muted]"
            />
            <button
              type="button"
              disabled={feedbackSubmitting}
              onClick={() => void submitFeedback()}
              className="w-full rounded-xl bg-gradient-to-r from-[--accent-warm] to-[--accent-warm]/80 py-3 text-sm font-medium text-[--bg-deep] disabled:opacity-60"
            >
              {feedbackSubmitting ? "提交中..." : "提交反馈"}
            </button>
          </div>
        </div>
      )}

      {/* Preferences sheet */}
      {showPrefs && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/55 backdrop-blur-sm">
          <div className="max-h-[88vh] w-full max-w-md overflow-y-auto rounded-t-3xl border-t border-white/10 bg-[--bg-deep] p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-serif text-xl text-[--text-main]">匹配偏好</h2>
              <button
                type="button"
                className="text-sm text-[--accent-warm]"
                onClick={() => !prefsSaving && setShowPrefs(false)}
              >
                关闭
              </button>
            </div>
            <p className="mb-4 text-xs leading-relaxed text-[--text-muted]">
              用于召回和排序候选。评分仍由确定性规则计算，系统不参与排序决策。
            </p>
            {prefsLoading ? (
              <p className="py-8 text-center text-sm text-[--text-muted]">正在加载偏好...</p>
            ) : (
              <div className="space-y-5">
                <section>
                  <h3 className="mb-2 text-sm font-medium text-[--text-main]">想遇见谁</h3>
                  <div className="grid grid-cols-2 gap-2">
                    {GENDER_OPTIONS.map((opt) => (
                      <button
                        key={String(opt.value)}
                        type="button"
                        onClick={() => setPrefGender(opt.value)}
                        className={cn(
                          "rounded-xl border px-3 py-2.5 text-left text-sm",
                          prefGender === opt.value
                            ? "border-[--accent-warm]/50 bg-[--accent-warm]/10 text-[--text-main]"
                            : "border-white/10 bg-white/[0.03] text-[--text-muted]",
                        )}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </section>
                <section>
                  <h3 className="mb-2 text-sm font-medium text-[--text-main]">年龄范围</h3>
                  <div className="flex gap-2">
                    <input
                      value={prefMinAge}
                      onChange={(e) => setPrefMinAge(e.target.value)}
                      placeholder="最小 18"
                      inputMode="numeric"
                      className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-[--text-main]"
                    />
                    <input
                      value={prefMaxAge}
                      onChange={(e) => setPrefMaxAge(e.target.value)}
                      placeholder="最大 40"
                      inputMode="numeric"
                      className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-[--text-main]"
                    />
                  </div>
                </section>
                <section className="space-y-3">
                  <Field
                    label="偏好城市"
                    value={prefLocations}
                    onChange={setPrefLocations}
                    placeholder="上海，北京，深圳"
                  />
                  <Field
                    label="优先标签"
                    value={prefPriority}
                    onChange={setPrefPriority}
                    placeholder="成长型，稳定沟通"
                  />
                  <Field
                    label="明确不接受"
                    value={prefDealbreakers}
                    onChange={setPrefDealbreakers}
                    placeholder="异地，长期冷战"
                  />
                </section>
                {prefsError ? <p className="text-sm text-red-300">{prefsError}</p> : null}
                <button
                  type="button"
                  disabled={prefsSaving}
                  onClick={() => void savePrefs()}
                  className="w-full rounded-xl bg-gradient-to-r from-[--accent-warm] to-[--accent-warm]/80 py-3 text-sm font-medium text-[--bg-deep] disabled:opacity-60"
                >
                  {prefsSaving ? "保存中..." : "保存匹配偏好"}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Billing sheet */}
      {showPlans && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/55 backdrop-blur-sm">
          <div className="max-h-[80vh] w-full max-w-md overflow-y-auto rounded-t-3xl border-t border-white/10 bg-[--bg-deep] p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-serif text-xl text-[--text-main]">合拍套餐</h2>
              <button
                type="button"
                className="text-sm text-[--accent-warm]"
                onClick={() => !paying && setShowPlans(false)}
              >
                关闭
              </button>
            </div>
            <p className="mb-4 text-xs leading-relaxed text-[--text-muted]">
              A 三年保障包含退款承诺；C 永久会员无退款；B 按次 ¥{price.toFixed(0)}。全部为
              {billing?.paymentLabel || "演示支付"}，非真实微信支付。
            </p>
            {billing?.hasActiveCoverage ? (
              <p className="mb-3 text-sm text-[--accent-warm]">
                {billing.activePlanTitle || "会员"}已生效
              </p>
            ) : null}
            {payError ? <p className="mb-3 text-sm text-red-300">{payError}</p> : null}
            <div className="space-y-3">
              {plans
                .filter((p) => p.code !== "per_action")
                .map((p) => (
                  <button
                    key={p.code}
                    type="button"
                    disabled={paying}
                    onClick={() => void buyPlan(p.code)}
                    className="w-full rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-left"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-[--text-main]">{p.title}</span>
                      <span className="text-[--accent-warm]">¥{p.priceYuan}</span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-[--text-muted]">{p.subtitle}</p>
                    <p className="mt-1 text-[10px] text-[--text-muted]">
                      {p.refundPromise
                        ? "含三年未婚退款承诺（演示/待人工）"
                        : "无退款承诺"}
                    </p>
                  </button>
                ))}
              <button
                type="button"
                disabled={paying || Boolean(billing?.hasActiveCoverage)}
                onClick={() => void addSlot()}
                className="w-full rounded-xl border border-white/15 py-3 text-sm text-[--text-main] disabled:opacity-50"
              >
                增加合拍对象 · ¥{price.toFixed(0)}（演示支付）
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Metric({ title, value }: { title: string; value: number }) {
  return (
    <div className="rounded-full bg-white/[0.05] px-3 py-1.5">
      <span className="text-sm font-semibold text-[--text-main]">{value}</span>{" "}
      <span className="text-[10px] text-[--text-muted]">{title}</span>
    </div>
  );
}

function Empty({
  title,
  message,
  actionLabel,
  onAction,
}: {
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="rounded-2xl border border-white/5 bg-white/[0.02] px-5 py-10 text-center">
      <p className="font-medium text-[--text-main]">{title}</p>
      <p className="mt-2 text-sm text-[--text-muted]">{message}</p>
      {actionLabel && onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 rounded-xl border border-white/15 px-4 py-2 text-sm text-[--accent-warm]"
        >
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-[--text-main]">{label}</span>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={2}
        className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-[--text-main] outline-none placeholder:text-[--text-muted]"
      />
      <span className="mt-1 block text-[10px] text-[--text-muted]">用逗号或顿号分隔</span>
    </label>
  );
}

function PreferenceChips({
  matched,
  risks,
}: {
  matched?: string[];
  risks?: string[];
}) {
  if ((!matched || !matched.length) && (!risks || !risks.length)) return null;
  return (
    <div className="mt-3 flex flex-wrap gap-1.5">
      {(matched || []).map((t) => (
        <span
          key={`m-${t}`}
          className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] text-emerald-300"
        >
          {t}
        </span>
      ))}
      {(risks || []).map((t) => (
        <span
          key={`r-${t}`}
          className="rounded-full bg-red-500/15 px-2.5 py-0.5 text-[11px] text-red-300"
        >
          {t}
        </span>
      ))}
    </div>
  );
}

function ScoreStrip({ breakdown }: { breakdown?: Record<string, number> }) {
  if (!breakdown) return null;
  const top = Object.entries(breakdown)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3);
  if (!top.length) return null;
  return (
    <div className="mt-3 flex gap-2 overflow-x-auto">
      {top.map(([k, v]) => (
        <div
          key={k}
          className="shrink-0 rounded-full bg-white/[0.05] px-3 py-2 text-[10px]"
        >
          <div className="text-[--text-muted]">{scoreKeyLabel(k)}</div>
          <div className="font-semibold text-[--text-main]">{Math.round(v * 100)}%</div>
        </div>
      ))}
    </div>
  );
}

function CandidateCard({
  row,
  index,
  price,
  covered,
  unlockedIds,
  confirming,
  unlockBusy,
  onConfirm,
  onUnlock,
  onChat,
  onFeedback,
}: {
  row: MatchRow;
  index: number;
  price: number;
  covered: boolean;
  unlockedIds: string[];
  confirming: boolean;
  unlockBusy: boolean;
  onConfirm: () => void;
  onUnlock: () => void;
  onChat: () => void;
  onFeedback: () => void;
}) {
  const candId = String(row.candidate_id || row.candidate_user_id);
  const unlocked = Boolean(
    row.photo_unlocked || covered || unlockedIds.includes(candId),
  );
  const name = row.profile?.nickname || "候选人";
  const photo = unlocked ? row.profile?.photo_url || null : null;
  const deadline = deadlineLine(row.wait_deadline);
  return (
    <div className="mb-4 rounded-2xl border border-white/5 bg-white/[0.03] p-5">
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
          <div className="flex items-center gap-2">
            <h3 className="truncate font-serif text-lg text-[--text-main]">{name}</h3>
            <span className="ml-auto shrink-0 rounded-full bg-white/5 px-2 py-0.5 text-[10px] text-[--text-muted]">
              {statusLabel(row.status)}
            </span>
          </div>
          {metaLine(row.profile) ? (
            <p className="mt-0.5 text-xs text-[--text-muted]">{metaLine(row.profile)}</p>
          ) : null}
          {row.profile?.photo_presentation_label ? (
            <p className="mt-0.5 text-[10px] text-[#C4B5A0]">{row.profile.photo_presentation_label}</p>
          ) : null}
          <p className="mt-1 text-sm font-semibold text-[--accent-warm]">
            匹配 {scoreText(row.score)}
            <span className="ml-1 text-xs font-normal text-[--text-muted]">
              · 意向顺位 #{index + 1}
            </span>
          </p>
        </div>
      </div>

      {row.ai_reason_text ? (
        <p className="mt-3 line-clamp-3 text-sm text-[--text-muted]">{row.ai_reason_text}</p>
      ) : null}

      <PreferenceChips
        matched={row.profile?.matched_preferences}
        risks={row.profile?.risk_flags}
      />
      <ScoreStrip breakdown={row.score_breakdown} />

      {deadline ? (
        <p
          className={cn(
            "mt-3 text-xs font-semibold",
            deadline.urgent ? "text-red-300" : "text-[--text-muted]",
          )}
        >
          {deadline.text}
        </p>
      ) : null}

      <div className="mt-4 space-y-2 border-t border-white/5 pt-4">
        {!unlocked && (
          <button
            type="button"
            disabled={unlockBusy}
            onClick={onUnlock}
            className="w-full rounded-xl border border-[--accent-warm]/40 py-2.5 text-sm text-[--accent-warm] disabled:opacity-60"
          >
            申请看照片 · ¥{price.toFixed(0)}（演示支付）
          </button>
        )}
        <button
          type="button"
          onClick={onChat}
          className="w-full rounded-xl border border-white/15 py-2.5 text-sm text-[--text-main]"
        >
          申请聊天
        </button>
        <button
          type="button"
          disabled={confirming}
          onClick={onConfirm}
          className="w-full rounded-xl bg-gradient-to-r from-[--accent-warm] to-[--accent-warm]/80 py-2.5 text-sm font-medium text-[--bg-deep] disabled:opacity-60"
        >
          {confirming ? "处理中..." : "确认感兴趣"}
        </button>
        <button
          type="button"
          onClick={onFeedback}
          className="w-full rounded-xl border border-white/10 py-2.5 text-xs text-[--text-muted]"
        >
          不合适 / 告诉助手
        </button>
      </div>
    </div>
  );
}

function ExpressedCard({
  name,
  meta,
  score,
  reason,
  rejectionReason,
  stateLabel,
  seen,
  deadline,
  prefs,
  onDecision,
}: {
  name: string;
  meta: string;
  score: number | null;
  reason: string | null;
  rejectionReason: string | null;
  stateLabel: string;
  seen: boolean;
  deadline: { text: string; urgent: boolean } | null;
  prefs: string[];
  onDecision: () => void;
}) {
  return (
    <div className="mb-4 rounded-2xl border border-white/5 bg-white/[0.03] p-5">
      <div className="flex items-center gap-2">
        <h3 className="font-serif text-lg text-[--text-main]">{name}</h3>
        <span className="ml-auto rounded-full bg-white/5 px-2 py-0.5 text-[10px] text-[--accent-warm]">
          {stateLabel}
        </span>
      </div>
      {meta ? <p className="mt-0.5 text-xs text-[--text-muted]">{meta}</p> : null}
      <p className="mt-1 text-sm text-[--accent-warm]">
        {score != null ? `匹配 ${scoreText(score)} · ` : ""}
        {seen ? "对方已查看" : "等待对方查看"}
      </p>
      {rejectionReason ? (
        <p className="mt-2 text-sm text-[--text-main]">对方婉拒时说：{rejectionReason}</p>
      ) : null}
      {reason ? <p className="mt-2 line-clamp-3 text-sm text-[--text-muted]">{reason}</p> : null}
      <PreferenceChips matched={prefs} />
      {deadline ? (
        <p
          className={cn(
            "mt-2 text-xs font-semibold",
            deadline.urgent ? "text-red-300" : "text-[--text-muted]",
          )}
        >
          {deadline.text}
        </p>
      ) : null}
      <button
        type="button"
        onClick={onDecision}
        className="mt-4 w-full rounded-xl bg-gradient-to-r from-[--accent-warm] to-[--accent-warm]/80 py-2.5 text-sm font-medium text-[--bg-deep]"
      >
        查看决策
      </button>
    </div>
  );
}

function ReceivedCard({
  item,
  declining,
  onDecision,
  onDecline,
}: {
  item: ReceivedRow;
  declining: boolean;
  onDecision: () => void;
  onDecline: () => void;
}) {
  const deadline = deadlineLine(item.wait_deadline);
  return (
    <div className="mb-4 rounded-2xl border border-white/5 bg-white/[0.03] p-5">
      <div className="flex items-center gap-2">
        <h3 className="font-serif text-lg text-[--text-main]">{item.profile.nickname}</h3>
        <span className="ml-auto rounded-full bg-white/5 px-2 py-0.5 text-[10px] text-[--text-muted]">
          {statusLabel(item.status)}
        </span>
      </div>
      {metaLine(item.profile) ? (
        <p className="mt-0.5 text-xs text-[--text-muted]">{metaLine(item.profile)}</p>
      ) : null}
      <p className="mt-1 text-sm font-semibold text-[--accent-warm]">
        匹配 {scoreText(item.score)}
      </p>
      {item.ai_reason_text ? (
        <p className="mt-2 line-clamp-3 text-sm text-[--text-muted]">{item.ai_reason_text}</p>
      ) : null}
      <PreferenceChips
        matched={item.profile.matched_preferences}
        risks={item.profile.risk_flags}
      />
      {deadline ? (
        <p
          className={cn(
            "mt-2 text-xs font-semibold",
            deadline.urgent ? "text-red-300" : "text-[--text-muted]",
          )}
        >
          {deadline.text}
        </p>
      ) : null}
      <button
        type="button"
        onClick={onDecision}
        className="mt-4 w-full rounded-xl bg-gradient-to-r from-[--accent-warm] to-[--accent-warm]/80 py-2.5 text-sm font-medium text-[--bg-deep]"
      >
        查看决策
      </button>
      <button
        type="button"
        disabled={declining}
        onClick={onDecline}
        className="mt-2 w-full rounded-xl border border-white/10 py-2.5 text-xs text-[--text-muted] disabled:opacity-60"
      >
        {declining ? "处理中..." : "婉拒"}
      </button>
    </div>
  );
}
