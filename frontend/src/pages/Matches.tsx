import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";

import {
  confirmMatch,
  getBillingCatalog,
  getBillingStatus,
  getExpressedInterests,
  getMatches,
  getReceivedInterests,
  purchaseBillingAction,
  purchaseBillingPlan,
} from "../api/match";
import type { MatchItem } from "../api/match";
import { MatchCard } from "../components/MatchCard";
import { ReceivedInterestsPage } from "./ReceivedInterests";
import { useAppStore } from "../store/app";
import { useToastStore } from "../store/toast";

type SubTab = "candidates" | "expressed" | "received";

function SkeletonMatchCard() {
  return (
    <div className="animate-pulse px-4 mb-4">
      <div className="w-full h-40 bg-gray-200" style={{ borderRadius: "var(--radius-xl)" }} />
    </div>
  );
}

export function MatchesPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pushToast = useToastStore((s) => s.push);
  const userId = useAppStore((s) => s.currentUserId);
  const setSelectedMatch = useAppStore((s) => s.setSelectedMatchId);
  const [subTab, setSubTab] = useState<SubTab>("candidates");
  const [showPlans, setShowPlans] = useState(false);

  const result = useQuery({ queryKey: ["matches", userId], queryFn: () => getMatches() });
  const expressedQuery = useQuery({
    queryKey: ["expressed-interests", userId],
    queryFn: () => getExpressedInterests(),
  });
  const receivedQuery = useQuery({
    queryKey: ["received-interests", userId],
    queryFn: () => getReceivedInterests(),
  });
  const billingQuery = useQuery({
    queryKey: ["match-billing", userId],
    queryFn: () => getBillingStatus(),
  });
  const catalogQuery = useQuery({
    queryKey: ["match-billing-catalog", userId],
    queryFn: () => getBillingCatalog(),
  });

  const confirmMutation = useMutation({
    mutationFn: (matchId: number) => confirmMatch(matchId),
    onSuccess: async () => {
      pushToast("success", "已确认感兴趣");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["matches", userId] }),
        queryClient.invalidateQueries({ queryKey: ["expressed-interests", userId] }),
      ]);
    },
    onError: (error) => pushToast("error", (error as Error).message),
  });

  const unlockMutation = useMutation({
    mutationFn: (candidateUserId: number) =>
      purchaseBillingAction("unlock_photo", candidateUserId),
    onSuccess: async (res) => {
      pushToast("success", res.notice || "已解锁照片");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["matches", userId] }),
        queryClient.invalidateQueries({ queryKey: ["match-billing", userId] }),
      ]);
    },
    onError: (error) => pushToast("error", (error as Error).message),
  });

  const planMutation = useMutation({
    mutationFn: (code: "guarantee_3y" | "lifetime") => purchaseBillingPlan(code),
    onSuccess: async (res) => {
      pushToast("success", res.notice);
      setShowPlans(false);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["matches", userId] }),
        queryClient.invalidateQueries({ queryKey: ["match-billing", userId] }),
      ]);
    },
    onError: (error) => pushToast("error", (error as Error).message),
  });

  const addSlotMutation = useMutation({
    mutationFn: () => purchaseBillingAction("add_match_slot"),
    onSuccess: async (res) => {
      pushToast("success", res.notice);
      await queryClient.invalidateQueries({ queryKey: ["match-billing", userId] });
    },
    onError: (error) => pushToast("error", (error as Error).message),
  });

  const rawMatches = useMemo<MatchItem[]>(
    () => result.data?.matches ?? [],
    [result.data?.matches],
  );
  const fresh = useMemo(
    () => rawMatches.filter((m) => !m.confirmed_by_me && !m.declined_by_me),
    [rawMatches],
  );
  const expressedCount =
    (expressedQuery.data?.expressed.length ?? 0) ||
    rawMatches.filter((m) => m.confirmed_by_me).length;
  const receivedCount = receivedQuery.data?.received.length ?? 0;
  const billing = billingQuery.data;
  const price = billing?.per_action_price_yuan ?? 10;
  const covered = Boolean(billing?.has_active_coverage);

  return (
    <div className="py-4 pb-24">
      <div className="px-4 mb-3">
        <h1 className="text-xl font-semibold" style={{ color: "var(--color-text-primary)" }}>
          合拍
        </h1>
        <p className="text-sm mt-1" style={{ color: "var(--color-text-secondary)" }}>
          结构化画像 + 确定性匹配，不是随机刷卡。
        </p>
      </div>

      <div
        className="flex rounded-full overflow-hidden mb-3 mx-4"
        style={{ background: "var(--color-bg-muted)" }}
      >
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
            onClick={() => setSubTab(key)}
            className="flex-1 py-2.5 text-xs font-semibold transition-all"
            style={{
              background: subTab === key ? "white" : "transparent",
              color:
                subTab === key ? "var(--color-text-primary)" : "var(--color-text-secondary)",
              boxShadow: subTab === key ? "var(--shadow-sm)" : "none",
            }}
          >
            {label}
          </button>
        ))}
      </div>

      <div
        className="mx-4 mb-4 p-4 rounded-2xl flex items-center gap-4"
        style={{ background: "var(--color-bg-card)", boxShadow: "var(--shadow-sm)" }}
      >
        <Stat label="候选" value={fresh.length} />
        <Stat label="已表达" value={expressedCount} />
        <Stat label="收到的心动" value={receivedCount} />
        <button
          type="button"
          className="ml-auto text-xs font-semibold px-3 py-1.5 rounded-full"
          style={{ border: "1px solid var(--color-border)", color: "var(--color-text-primary)" }}
          onClick={() => setShowPlans(true)}
        >
          套餐
        </button>
      </div>

      {covered ? (
        <p className="mx-4 mb-3 text-xs" style={{ color: "var(--color-primary)" }}>
          {billing?.active_plan_title}已生效
          {billing?.refund_promise ? " · 含三年未婚退款承诺（演示/待人工）" : " · 无退款承诺"}
        </p>
      ) : (
        <p className="mx-4 mb-3 text-xs" style={{ color: "var(--color-text-tertiary)" }}>
          按次 ¥{price}：看照片 / 增加对象（演示支付）
        </p>
      )}

      {subTab === "received" && <ReceivedInterestsPage />}

      {subTab === "expressed" && (
        <div className="px-4">
          {(expressedQuery.data?.expressed ?? []).length === 0 &&
          rawMatches.filter((m) => m.confirmed_by_me).length === 0 ? (
            <Empty title="还没有表达过兴趣" message="点击候选里的确认感兴趣后，会在这里追踪对方回应。" />
          ) : (expressedQuery.data?.expressed ?? []).length > 0 ? (
            (expressedQuery.data?.expressed ?? []).map((item) => (
              <div
                key={item.match_id}
                className="mb-3 p-4 rounded-2xl cursor-pointer"
                style={{ background: "var(--color-bg-card)", boxShadow: "var(--shadow-sm)" }}
                onClick={() => {
                  setSelectedMatch(item.match_id);
                  navigate(`/decision/${item.match_id}`);
                }}
              >
                <div className="font-semibold">{item.profile?.nickname || `用户 ${item.target_user_id}`}</div>
                <div className="text-xs mt-1" style={{ color: "var(--color-text-tertiary)" }}>
                  {item.other_confirmed ? "双向确认" : item.other_declined ? "对方已婉拒" : "等待回应"}
                  {item.seen_by_other ? " · 对方已查看" : " · 等待对方查看"}
                </div>
                {item.ai_reason_text ? (
                  <p className="text-sm mt-2" style={{ color: "var(--color-text-secondary)" }}>
                    {item.ai_reason_text}
                  </p>
                ) : null}
              </div>
            ))
          ) : (
            rawMatches
              .filter((m) => m.confirmed_by_me)
              .map((item) => (
                <div
                  key={item.id}
                  className="mb-3 p-4 rounded-2xl cursor-pointer"
                  style={{ background: "var(--color-bg-card)", boxShadow: "var(--shadow-sm)" }}
                  onClick={() => {
                    setSelectedMatch(item.id);
                    navigate(`/decision/${item.id}`);
                  }}
                >
                  <div className="font-semibold">
                    {item.profile?.nickname || `用户 ${item.candidate_user_id}`}
                  </div>
                  <div className="text-xs mt-1" style={{ color: "var(--color-text-tertiary)" }}>
                    等待回应 · 等待对方查看
                  </div>
                  {item.ai_reason_text ? (
                    <p className="text-sm mt-2" style={{ color: "var(--color-text-secondary)" }}>
                      {item.ai_reason_text}
                    </p>
                  ) : null}
                </div>
              ))
          )}
        </div>
      )}

      {subTab === "candidates" && (
        <>
          {result.isLoading && <SkeletonMatchCard />}
          {!result.isLoading && fresh.length === 0 && (
            <div className="px-4">
              <Empty
                title="暂时没有新候选"
                message="已表达兴趣的人会移到「已表达」。完成更多表达后会出现新的匹配候选。"
              />
            </div>
          )}
          {fresh.map((item, index) => (
            <MatchCard
              key={item.id}
              item={item}
              index={index}
              perActionPrice={price}
              hasCoverage={covered}
              confirmPending={confirmMutation.isPending}
              onSelect={() => {
                setSelectedMatch(item.id);
                navigate(`/decision/${item.id}`);
              }}
              onConfirm={() => confirmMutation.mutate(item.id)}
              onUnlockPhoto={() => unlockMutation.mutate(item.candidate_user_id)}
              onPass={() => undefined}
            />
          ))}
          {!covered && (
            <div className="px-4 mt-2">
              <button
                type="button"
                className="w-full py-3 text-sm rounded-xl"
                style={{ border: "1px dashed var(--color-border)", color: "var(--color-primary)" }}
                onClick={() => addSlotMutation.mutate()}
              >
                增加合拍对象 · ¥{price}（演示支付）
              </button>
            </div>
          )}
        </>
      )}

      {showPlans && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/40" onClick={() => setShowPlans(false)}>
          <div
            className="w-full max-w-lg mx-auto rounded-t-3xl p-5 bg-white"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-semibold mb-2">合拍套餐</h2>
            <p className="text-xs mb-4" style={{ color: "var(--color-text-tertiary)" }}>
              A 三年保障包有退款承诺；C 永久会员无退款；B 按次 ¥{price}。均为演示支付。
            </p>
            <div className="space-y-3">
              {(catalogQuery.data?.plans || [])
                .filter((p) => p.code !== "per_action")
                .map((p) => (
                  <button
                    key={p.code}
                    type="button"
                    className="w-full text-left p-4 rounded-2xl border"
                    onClick={() =>
                      planMutation.mutate(p.code as "guarantee_3y" | "lifetime")
                    }
                  >
                    <div className="flex justify-between font-medium">
                      <span>{p.title}</span>
                      <span>¥{p.price_yuan}</span>
                    </div>
                    <p className="text-xs mt-2" style={{ color: "var(--color-text-secondary)" }}>
                      {p.subtitle}
                    </p>
                  </button>
                ))}
            </div>
            <button type="button" className="w-full mt-4 py-3 text-sm" onClick={() => setShowPlans(false)}>
              关闭
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <div className="text-lg font-semibold">{value}</div>
      <div className="text-[10px]" style={{ color: "var(--color-text-tertiary)" }}>{label}</div>
    </div>
  );
}

function Empty({ title, message }: { title: string; message: string }) {
  return (
    <div className="p-8 text-center rounded-2xl" style={{ background: "var(--color-bg-muted)" }}>
      <div className="font-medium">{title}</div>
      <p className="text-sm mt-2" style={{ color: "var(--color-text-secondary)" }}>{message}</p>
    </div>
  );
}
