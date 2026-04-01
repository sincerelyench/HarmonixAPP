import { useEffect, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { NavLink, Route, Routes } from "react-router-dom";

import { wxLogin } from "./api/auth";
import { getMatches } from "./api/match";
import { getLlmHealth } from "./api/system";
import { ToastHost } from "./components/ToastHost";
import { ChatPage } from "./pages/Chat";
import { DecisionPage } from "./pages/Decision";
import { DiscoverPage } from "./pages/Discover";
import { MatchesPage } from "./pages/Matches";
import { OnboardingReviewPage } from "./pages/OnboardingReview";
import { WelcomePage } from "./pages/Welcome";
import { OnboardingPage } from "./pages/Onboarding";
import { ProfilePage } from "./pages/Profile";
import { ReceivedInterestsPage } from "./pages/ReceivedInterests";
import { VerifyPage } from "./pages/Verify";
import { useAppStore } from "./store/app";

// ── Inline SVG icons ─────────────────────────────────────────────────────────
function IconAI({ active }: { active: boolean }) {
  const c = active ? "#8B3A3A" : "#94a3b8";
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2z" />
      <path d="M8 14s1.5 2 4 2 4-2 4-2" />
      <line x1="9" y1="9" x2="9.01" y2="9" strokeWidth="2.5" />
      <line x1="15" y1="9" x2="15.01" y2="9" strokeWidth="2.5" />
    </svg>
  );
}

function IconMatches({ active }: { active: boolean }) {
  const c = active ? "#8B3A3A" : "#94a3b8";
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill={active ? "#8B3A3A" : "none"} stroke={c} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
    </svg>
  );
}

function IconHeartbeat({ active }: { active: boolean }) {
  const c = active ? "#8B3A3A" : "#94a3b8";
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
    </svg>
  );
}

function IconBell() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
      <path d="M13.73 21a2 2 0 0 1-3.46 0" />
    </svg>
  );
}

export function App() {
  const userId = useAppStore((s) => s.currentUserId);
  const hasHeartbeat = useAppStore((s) => s.hasHeartbeat);
  const setHasHeartbeat = useAppStore((s) => s.setHasHeartbeat);
  const customUserInput = useAppStore((s) => s.customUserInput);
  const setCurrentUserId = useAppStore((s) => s.setCurrentUserId);
  const setToken = useAppStore((s) => s.setToken);
  const setCustomUserInput = useAppStore((s) => s.setCustomUserInput);
  const setSelectedMatchId = useAppStore((s) => s.setSelectedMatchId);

  /**
   * Dev-mode login: POST /auth/wx_login with the numeric id as the "code".
   * The backend treats this as a raw openid in dev mode (no WECHAT_APP_ID set).
   * The returned JWT is stored in the Zustand store and injected into all
   * subsequent API requests via client.ts.
   */
  const loginAsUser = useCallback(
    async (id: number) => {
      try {
        const resp = await wxLogin(String(id));
        setCurrentUserId(resp.user_id);
        setToken(resp.access_token);
        setSelectedMatchId(null);
      } catch (err) {
        // Fallback: set user_id without token so the UI still navigates.
        // This can happen if the backend is not running yet.
        console.warn("wx_login failed, falling back to unauthenticated mode", err);
        setCurrentUserId(id);
        setToken(null);
        setSelectedMatchId(null);
      }
    },
    [setCurrentUserId, setToken, setSelectedMatchId]
  );

  // Auto-login as the default user on mount
  useEffect(() => {
    loginAsUser(userId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const matchQuery = useQuery({ queryKey: ["matches", userId], queryFn: () => getMatches() });
  const llmHealthQuery = useQuery({
    queryKey: ["llm-health"],
    queryFn: getLlmHealth,
    refetchInterval: 30_000,
    retry: 1,
  });

  // Derive hasHeartbeat from match data
  useEffect(() => {
    const matches = matchQuery.data?.matches ?? [];
    const hb = matches.some((m: { status: string }) => m.status === "heartbeat");
    setHasHeartbeat(hb);
  }, [matchQuery.data, setHasHeartbeat]);

  const matchCount = matchQuery.data?.matches.length ?? 0;
  const llmHealth = llmHealthQuery.data;
  const llmStatusLabel = !llmHealth
    ? "AI检查中"
    : llmHealth.responses_api.ok
      ? "AI可用"
      : llmHealth.chat_completions.ok
        ? "AI兼容模式"
        : "AI不可用";
  const llmStatusColor = !llmHealth
    ? "#94a3b8"
    : llmHealth.responses_api.ok
      ? "#16a34a"
      : llmHealth.chat_completions.ok
        ? "#f59e0b"
        : "#ef4444";
  const llmStatusHint = !llmHealth
    ? "等待健康检查返回"
    : llmHealth.responses_api.ok
      ? `Responses API 正常 (${llmHealth.model})`
      : llmHealth.chat_completions.ok
        ? `仅 Chat Completions 可用 (${llmHealth.model})`
        : `模型不可用: ${llmHealth.model}`;

  const quickUsers = [101, 102, 103, 104, 105];
  const quickUserLabels: Record<number, string> = {
    101: "苏菲亚",
    102: "詹姆斯",
    103: "艾米丽",
    104: "凯文",
    105: "莉莉",
  };

  // Tab definitions — 合拍 and 心动 are mutually exclusive:
  // - When hasHeartbeat is false → show AI + 合拍 + 我的 (3 tabs)
  // - When hasHeartbeat is true  → show AI + 心动 + 我的 (3 tabs, 合拍 hidden)
  const baseTabs = [
    { to: "/",        label: "AI",   Icon: IconAI      },
    { to: "/profile", label: "我的", Icon: IconMatches  },
  ];

  const tabs = hasHeartbeat
    ? [
        { to: "/",        label: "AI",   Icon: IconAI       },
        { to: "/chat",    label: "心动", Icon: IconHeartbeat },
        { to: "/profile", label: "我的", Icon: IconMatches   },
      ]
    : [
        { to: "/",        label: "AI",   Icon: IconAI      },
        { to: "/matches", label: "合拍", Icon: IconMatches  },
        { to: "/profile", label: "我的", Icon: IconMatches  },
      ];

  // suppress unused variable warning
  void baseTabs;

  return (
    <div
      className="min-h-screen flex items-start justify-center px-3 py-6"
      style={{ background: "radial-gradient(ellipse at top, #eeddd8, #f4f7fb 50%, #eef0f5 100%)" }}
    >
      <ToastHost />
      <div
        className="mx-auto flex flex-col overflow-hidden"
        style={{
          width: "390px",
          height: "min(820px, 92vh)",
          background: "#F4F6FA",
          borderRadius: "34px",
          border: "1px solid rgba(255,255,255,0.7)",
          boxShadow: "0 24px 70px rgba(15,23,42,0.18)",
        }}
      >
        {/* Header */}
        <header
          className="flex items-center justify-between px-5 py-3.5 shrink-0"
          style={{
            background: "rgba(255,255,255,0.88)",
            backdropFilter: "blur(12px)",
            borderBottom: "1px solid rgba(0,0,0,0.05)",
          }}
        >
          <div
            className="h-9 w-9 rounded-full flex items-center justify-center text-sm font-semibold text-white shrink-0"
            style={{ background: "linear-gradient(135deg, #C4786B, #8B3A3A)" }}
          >
            U
          </div>
          <p className="text-base font-semibold tracking-wide" style={{ color: "#C4786B" }}>
            合拍实验室
          </p>
          <button type="button" className="p-1 rounded-full transition hover:bg-slate-100 shrink-0">
            <IconBell />
          </button>
        </header>

        {/* Dev toolbar */}
        <div className="px-4 pt-3 pb-2 space-y-2">
          <div
            className="flex items-center justify-between rounded-2xl border px-3 py-2"
            style={{ borderColor: "#e2e8f0", background: "rgba(255,255,255,0.86)" }}
            title={llmStatusHint}
          >
            <p className="text-[11px] uppercase tracking-[0.18em] text-slate-400">AI 状态</p>
            <span
              className="inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold"
              style={{ borderColor: "#e2e8f0", color: "#475569", background: "#fff" }}
            >
              <span
                aria-hidden
                className="h-1.5 w-1.5 rounded-full"
                style={{ background: llmStatusColor, boxShadow: `0 0 0 3px ${llmStatusColor}22` }}
              />
              {llmStatusLabel}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <p className="text-[11px] uppercase tracking-[0.18em] text-slate-400">测试用户</p>
            <div className="flex items-center gap-2.5">
              {quickUsers.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    loginAsUser(id);
                  }}
                  className="rounded-full px-3 py-1 text-xs font-semibold transition"
                  style={{
                    background: userId === id ? "#8B3A3A" : "#ffffff",
                    color: userId === id ? "#ffffff" : "#64748b",
                    border: userId === id ? "1px solid #8B3A3A" : "1px solid #e2e8f0",
                  }}
                >
                  {quickUserLabels[id] ?? id}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="number"
              min={1}
              placeholder="自定义用户 ID"
              value={customUserInput}
              onChange={(e) => setCustomUserInput(e.target.value)}
              className="h-8 flex-1 rounded-full border border-slate-200 bg-white px-3 text-xs text-slate-700"
            />
            <button
              type="button"
              onClick={() => {
                const parsed = Number.parseInt(customUserInput, 10);
                if (!Number.isFinite(parsed) || parsed <= 0) return;
                loginAsUser(parsed);
                setCustomUserInput("");
              }}
              className="h-8 rounded-full bg-slate-900 px-3 text-xs font-semibold text-white disabled:opacity-50"
              disabled={!customUserInput.trim()}
            >
              切换
            </button>
          </div>
        </div>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto">
          <Routes>
            <Route path="/"          element={<DiscoverPage />} />
            <Route path="/welcome"   element={<WelcomePage />} />
            <Route path="/onboarding" element={<OnboardingPage />} />
            <Route path="/review"    element={<OnboardingReviewPage />} />
            <Route path="/matches"   element={<MatchesPage />} />
            <Route path="/received"  element={<ReceivedInterestsPage />} />
            <Route path="/chat"      element={<ChatPage />} />
            <Route path="/decision"  element={<DecisionPage />} />
            <Route path="/verify"    element={<VerifyPage />} />
            <Route path="/profile"   element={<ProfilePage />} />
          </Routes>
        </main>

        {/* Bottom Tab Bar — 3-tab mutually exclusive: AI / (合拍 | 心动) / 我的 */}
        <nav
          className="grid shrink-0 bg-white"
          style={{
            gridTemplateColumns: `repeat(${tabs.length}, 1fr)`,
            borderTop: "1px solid rgba(0,0,0,0.06)",
          }}
        >
          {tabs.map((tab) => (
            <NavLink key={tab.to} to={tab.to} end={tab.to === "/"}>
              {({ isActive }) => (
                <div
                  className="flex flex-col items-center gap-0.5 py-2.5 transition-colors"
                  style={{ borderTop: isActive ? "2px solid #8B3A3A" : "2px solid transparent" }}
                >
                  <tab.Icon active={isActive} />
                  <span
                    className="text-[10px] font-medium tracking-wide"
                    style={{ color: isActive ? "#8B3A3A" : "#94a3b8" }}
                  >
                    {tab.to === "/matches" && matchCount > 0 ? (
                      <span className="inline-flex items-center gap-0.5">
                        {tab.label}
                        <span
                          className="inline-flex items-center justify-center rounded-full text-white"
                          style={{ background: "#8B3A3A", fontSize: "9px", width: "14px", height: "14px" }}
                        >
                          {matchCount}
                        </span>
                      </span>
                    ) : (
                      tab.label
                    )}
                  </span>
                </div>
              )}
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  );
}
