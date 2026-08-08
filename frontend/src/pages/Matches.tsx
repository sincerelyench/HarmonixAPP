import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";

import { confirmMatch, getMatches, getReceivedInterests } from "../api/match";
import type { MatchItem } from "../api/match";
import { MatchCard } from "../components/MatchCard";
import { ReceivedInterestsPage } from "./ReceivedInterests";
import { useAppStore } from "../store/app";
import { useToastStore } from "../store/toast";

function SkeletonMatchCard() {
  return (
    <div className="animate-pulse px-4">
      <div 
        className="w-full bg-gray-200" 
        style={{ height: "400px", borderRadius: "var(--radius-xl)" }} 
      />
      <div className="flex justify-center gap-6 mt-4">
        <div className="w-16 h-16 rounded-full bg-gray-200" />
        <div className="w-14 h-14 rounded-full bg-gray-200" />
        <div className="w-12 h-12 rounded-full bg-gray-200" />
      </div>
    </div>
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

  const [subTab, setSubTab] = useState<"candidates" | "received">("candidates");

  const rawMatches: MatchItem[] = result.data?.matches ?? [];

  const receivedQuery = useQuery({
    queryKey: ["received-interests", userId],
    queryFn: () => getReceivedInterests(),
  });
  const receivedCount = receivedQuery.data?.received.length ?? 0;

  return (
    <div className="py-4">
      <div 
        className="flex rounded-full overflow-hidden mb-4 mx-4"
        style={{ background: "var(--color-bg-muted)" }}
      >
        <button
          type="button"
          onClick={() => setSubTab("candidates")}
          className="flex-1 py-2.5 text-xs font-semibold transition-all"
          style={{
            background: subTab === "candidates" ? "white" : "transparent",
            color: subTab === "candidates" ? "var(--color-text-primary)" : "var(--color-text-secondary)",
            boxShadow: subTab === "candidates" ? "var(--shadow-sm)" : "none",
          }}
        >
          合拍
        </button>
        <button
          type="button"
          onClick={() => setSubTab("received")}
          className="flex-1 py-2.5 text-xs font-semibold transition-all flex items-center justify-center gap-1"
          style={{
            background: subTab === "received" ? "white" : "transparent",
            color: subTab === "received" ? "var(--color-text-primary)" : "var(--color-text-secondary)",
            boxShadow: subTab === "received" ? "var(--shadow-sm)" : "none",
          }}
        >
          心动的
          {receivedCount > 0 && (
            <span
              className="inline-flex items-center justify-center rounded-full text-white"
              style={{
                background: "var(--color-primary)",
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

      {subTab === "received" && <ReceivedInterestsPage embedded />}

      {subTab === "candidates" && (
        <>
          <div className="mb-4 mx-4">
            <h1 className="text-xl font-bold" style={{ color: "var(--color-text-primary)" }}>合拍</h1>
          </div>

          {result.isLoading && <SkeletonMatchCard />}

          {result.isError && (
            <div 
              className="mx-4 p-4 text-sm rounded-lg"
              style={{ background: "var(--color-error)", color: "white" }}
            >
              {(result.error as Error).message}
            </div>
          )}

          {!result.isLoading && !result.isError && rawMatches.length === 0 && (
            <div 
              className="mx-4 p-8 text-center rounded-xl" 
              style={{ background: "var(--color-bg-elevated)" }}
            >
              <p className="text-sm" style={{ color: "var(--color-text-secondary)" }}>
                暂无匹配。请先完成 AI 档案建立。
              </p>
            </div>
          )}

          <div className="space-y-6 pb-8">
            {rawMatches.map((item) => (
              <div key={item.id} className="px-4">
                <MatchCard
                  item={item}
                  onConfirm={() => confirmMutation.mutate(item.id)}
                  confirmPending={confirmMutation.isPending}
                  onSelect={() => {
                    setSelectedMatch(item.id);
                    navigate("/decision");
                  }}
                  onLike={() => confirmMutation.mutate(item.id)}
                  onPass={() => {}}
                />
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
