import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";

import { confirmMatch, getMatches, getReceivedInterests, updateMatchPriority } from "../api/match";
import type { MatchItem } from "../api/match";
import { MatchCard } from "../components/MatchCard";
import { SectionLabel } from "../components/SectionLabel";
import { ReceivedInterestsPage } from "./ReceivedInterests";
import { useAppStore } from "../store/app";
import { useToastStore } from "../store/toast";

function SkeletonMatchCard() {
  return (
    <div className="space-y-3 animate-pulse">
      <div className="w-full rounded-[20px] bg-slate-200" style={{ height: "340px" }} />
      <div className="bg-white rounded-[20px] p-4" style={{ boxShadow: "0 2px 12px rgba(15,23,42,0.07)" }}>
        <div className="flex gap-3 mb-3">
          <div className="w-10 h-10 rounded-full bg-slate-200 shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="h-3 bg-slate-200 rounded w-32" />
            <div className="h-3 bg-slate-200 rounded w-20" />
          </div>
        </div>
        <div className="space-y-2">
          <div className="h-3 bg-slate-100 rounded w-full" />
          <div className="h-3 bg-slate-100 rounded w-4/5" />
        </div>
      </div>
    </div>
  );
}

// ── Priority queue chip ────────────────────────────────────────────────────────
// Shows the current priority rank for a match and allows drag-style reordering
function PriorityBadge({
  rank,
  total,
  onMoveUp,
  onMoveDown,
}: {
  rank: number;
  total: number;
  onMoveUp: () => void;
  onMoveDown: () => void;
}) {
  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        disabled={rank === 1}
        onClick={(e) => { e.stopPropagation(); onMoveUp(); }}
        className="h-5 w-5 rounded-full flex items-center justify-center text-[10px] disabled:opacity-30 transition active:scale-90"
        style={{ background: rank === 1 ? "#f1f5f9" : "#fff5f5", color: "#8B3A3A" }}
        title="提高优先级"
      >
        ▲
      </button>
      <span
        className="text-[10px] font-bold px-2 py-0.5 rounded-full"
        style={{ background: "#8B3A3A", color: "white" }}
      >
        #{rank}
      </span>
      <button
        type="button"
        disabled={rank === total}
        onClick={(e) => { e.stopPropagation(); onMoveDown(); }}
        className="h-5 w-5 rounded-full flex items-center justify-center text-[10px] disabled:opacity-30 transition active:scale-90"
        style={{ background: rank === total ? "#f1f5f9" : "#fff5f5", color: "#8B3A3A" }}
        title="降低优先级"
      >
        ▼
      </button>
    </div>
  );
}

// ── Wait deadline countdown ────────────────────────────────────────────────────
// Shows days remaining from the real wait_deadline value returned by the backend.
function WaitDeadlinePill({ waitDeadline }: { waitDeadline?: string | null }) {
  if (!waitDeadline) return null;
  const ms = new Date(waitDeadline).getTime() - Date.now();
  const daysRemaining = Math.ceil(ms / (1000 * 60 * 60 * 24));
  const urgent = daysRemaining <= 2;
  return (
    <span
      className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full"
      style={{
        background: urgent ? "#fef2f2" : "#f0fdf4",
        color: urgent ? "#dc2626" : "#16a34a",
        border: `1px solid ${urgent ? "#fca5a5" : "#bbf7d0"}`,
      }}
    >
      ⏱ {daysRemaining > 0 ? `${daysRemaining}天后截止` : "今天截止"}
    </span>
  );
}

export function MatchesPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pushToast = useToastStore((s) => s.push);
  const userId = useAppStore((s) => s.currentUserId);
  const setSelectedMatch = useAppStore((s) => s.setSelectedMatchId);
  const result = useQuery({ queryKey: ["matches", userId], queryFn: () => getMatches() });
  const confirmMutation = useMutation({
    mutationFn: (matchId: number) => confirmMatch(matchId),
    onSuccess: async () => {
      pushToast("success", "已确认感兴趣");
      await queryClient.invalidateQueries({ queryKey: ["matches", userId] });
    },
    onError: (error) => pushToast("error", (error as Error).message),
  });

  // Sub-tab: "合拍" (candidates) vs "收到的心动" (received interests)
  const [subTab, setSubTab] = useState<"candidates" | "received">("candidates");

  const rawMatches: MatchItem[] = result.data?.matches ?? [];

  // Local priority order: array of match IDs in priority sequence
  const [priorityOrder, setPriorityOrder] = useState<number[]>([]);

  // Initialise priority order once data loads
  const initOrder = rawMatches.map((m) => m.id);
  const effectiveOrder =
    priorityOrder.length === rawMatches.length &&
    priorityOrder.every((id) => initOrder.includes(id))
      ? priorityOrder
      : initOrder;

  const orderedMatches = [...rawMatches].sort(
    (a, b) => effectiveOrder.indexOf(a.id) - effectiveOrder.indexOf(b.id)
  );

  const moveUp = (matchId: number) => {
    const arr = [...effectiveOrder];
    const idx = arr.indexOf(matchId);
    if (idx <= 0) return;
    [arr[idx - 1], arr[idx]] = [arr[idx], arr[idx - 1]];
    setPriorityOrder(arr);
    // Persist new rank (1-based) for the moved match.
    updateMatchPriority(matchId, idx).catch(() => {/* fire-and-forget; cache already invalidated on next GET */});
  };

  const moveDown = (matchId: number) => {
    const arr = [...effectiveOrder];
    const idx = arr.indexOf(matchId);
    if (idx < 0 || idx >= arr.length - 1) return;
    [arr[idx], arr[idx + 1]] = [arr[idx + 1], arr[idx]];
    setPriorityOrder(arr);
    // Persist new rank (1-based) for the moved match.
    updateMatchPriority(matchId, idx + 2).catch(() => {/* fire-and-forget */});
  };

  // Count received interests for badge — use dedicated query
  const receivedQuery = useQuery({
    queryKey: ["received-interests", userId],
    queryFn: () => getReceivedInterests(),
  });
  const receivedCount = receivedQuery.data?.received.length ?? 0;

  return (
    <div className="px-4 pt-5 pb-6 space-y-5">
      {/* Sub-tab switcher */}
      <div
        className="flex rounded-2xl overflow-hidden"
        style={{ border: "1px solid #e2e8f0", background: "white" }}
      >
        <button
          type="button"
          onClick={() => setSubTab("candidates")}
          className="flex-1 py-2.5 text-xs font-semibold transition-colors"
          style={{
            background: subTab === "candidates" ? "#8B3A3A" : "transparent",
            color: subTab === "candidates" ? "white" : "#64748b",
          }}
        >
          合拍候选
        </button>
        <button
          type="button"
          onClick={() => setSubTab("received")}
          className="flex-1 py-2.5 text-xs font-semibold transition-colors flex items-center justify-center gap-1"
          style={{
            background: subTab === "received" ? "#8B3A3A" : "transparent",
            color: subTab === "received" ? "white" : "#64748b",
          }}
        >
          收到的心动
          {receivedCount > 0 && (
            <span
              className="inline-flex items-center justify-center rounded-full text-white"
              style={{
                background: subTab === "received" ? "rgba(255,255,255,0.4)" : "#8B3A3A",
                fontSize: "9px",
                width: "15px",
                height: "15px",
              }}
            >
              {receivedCount}
            </span>
          )}
        </button>
      </div>

      {/* "收到的心动" sub-tab — render ReceivedInterestsPage inline */}
      {subTab === "received" && <ReceivedInterestsPage embedded />}

      {/* "合拍候选" sub-tab content */}
      {subTab === "candidates" && (
        <>
      {/* Page header */}
      <div>
        <SectionLabel>每日精选</SectionLabel>
        <h1 className="text-2xl font-bold text-slate-900 mt-1">合拍候选人</h1>
        {rawMatches.length > 1 && (
          <p className="text-xs text-slate-400 mt-1">
            拖动 ▲▼ 调整心动顺序 · 排在前面的会优先展示给对方
          </p>
        )}
      </div>

      {result.isLoading && <SkeletonMatchCard />}

      {result.isError && (
        <div className="p-4 text-sm text-red-600 rounded-2xl bg-red-50">
          {(result.error as Error).message}
        </div>
      )}

      {!result.isLoading && !result.isError && rawMatches.length === 0 && (
        <div
          className="p-6 text-center rounded-2xl bg-white"
          style={{ boxShadow: "0 2px 12px rgba(15,23,42,0.07)" }}
        >
          <p className="text-slate-400 text-sm">暂无匹配。请先完成 AI 档案建立。</p>
        </div>
      )}

      <div className="space-y-6">
        {orderedMatches.map((item, idx) => (
          <div key={item.id} className="space-y-2">
            {/* Priority + deadline row */}
            {rawMatches.length > 0 && (
              <div className="flex items-center justify-between px-1">
                <PriorityBadge
                  rank={idx + 1}
                  total={orderedMatches.length}
                  onMoveUp={() => moveUp(item.id)}
                  onMoveDown={() => moveDown(item.id)}
                />
                <WaitDeadlinePill waitDeadline={item.wait_deadline} />
              </div>
            )}
            <MatchCard
              item={item}
              onConfirm={() => confirmMutation.mutate(item.id)}
              confirmPending={confirmMutation.isPending}
              onSelect={() => {
                setSelectedMatch(item.id);
                navigate("/decision");
              }}
            />
          </div>
        ))}
      </div>
        </>
      )}
    </div>
  );
}
