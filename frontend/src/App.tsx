import { useEffect, useCallback, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Navigate, NavLink, Route, Routes } from "react-router-dom";

import { wxLogin } from "./api/auth";
import { getMatches } from "./api/match";
import { getUser } from "./api/user";
import { ToastHost } from "./components/ToastHost";
import { ChatPage } from "./pages/Chat";
import { DecisionPage } from "./pages/Decision";
import { DiscoverPage } from "./pages/Discover";
import { IntroPage, INTRO_STORAGE_KEY } from "./pages/Intro";
import { MatchesPage } from "./pages/Matches";
import { OnboardingReviewPage } from "./pages/OnboardingReview";
import { OnboardingPage } from "./pages/Onboarding";
import { ProfilePage } from "./pages/Profile";
import { ReceivedInterestsPage } from "./pages/ReceivedInterests";
import { VerifyPage } from "./pages/Verify";
import { useAppStore } from "./store/app";

function onboardingStageIndicatesTraitsExtracted(stage: string | null | undefined) {
  const normalized = (stage ?? "").trim().toLowerCase();
  return ["traits_extracted", "active", "completed", "confirmed"].includes(normalized);
}

function RouteGate({
  children,
  authResolved,
  hasAuthToken,
  requireOnboardingComplete = true,
}: {
  children: ReactNode;
  authResolved: boolean;
  hasAuthToken: boolean;
  requireOnboardingComplete?: boolean;
}) {
  const seen = localStorage.getItem(INTRO_STORAGE_KEY);

  const profileQuery = useQuery({
    queryKey: ["root-gate-user", hasAuthToken],
    queryFn: () => getUser(),
    enabled: Boolean(seen && authResolved && hasAuthToken),
    staleTime: 30_000,
  });

  if (!seen) {
    return <Navigate to="/intro" replace />;
  }

  if (!authResolved || (hasAuthToken && profileQuery.isLoading)) {
    return (
      <div className="h-full flex items-center justify-center text-sm text-slate-500">
        正在准备你的档案...
      </div>
    );
  }

  if (
    requireOnboardingComplete &&
    profileQuery.data &&
    !onboardingStageIndicatesTraitsExtracted(profileQuery.data.onboarding_stage)
  ) {
    return <Navigate to="/onboarding" replace />;
  }

  return <>{children}</>;
}

// ── Inline SVG icons ─────────────────────────────────────────────────────────
function IconAI({ active }: { active: boolean }) {
  const c = active ? "var(--color-primary)" : "var(--color-text-secondary)";
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <path d="M8 14s1.5 2 4 2 4-2 4-2" />
      <line x1="9" y1="9" x2="9.01" y2="9" />
      <line x1="15" y1="9" x2="15.01" y2="9" />
    </svg>
  );
}

function IconMatches({ active }: { active: boolean }) {
  const c = active ? "var(--color-primary)" : "var(--color-text-secondary)";
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill={active ? "var(--color-primary)" : "none"} stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
    </svg>
  );
}

function IconHeartbeat({ active }: { active: boolean }) {
  const c = active ? "var(--color-primary)" : "var(--color-text-secondary)";
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
    </svg>
  );
}

function IconProfile({ active }: { active: boolean }) {
  const c = active ? "var(--color-primary)" : "var(--color-text-secondary)";
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  );
}

export function App() {
  const userId = useAppStore((s) => s.currentUserId);
  const token = useAppStore((s) => s.token);
  const setHasHeartbeat = useAppStore((s) => s.setHasHeartbeat);
  const setCurrentUserId = useAppStore((s) => s.setCurrentUserId);
  const setToken = useAppStore((s) => s.setToken);
  const setSelectedMatchId = useAppStore((s) => s.setSelectedMatchId);
  const [authResolved, setAuthResolved] = useState(false);

  const loginAsUser = useCallback(
    async (id: number) => {
      try {
        const resp = await wxLogin(String(id));
        setToken(resp.access_token);
        setCurrentUserId(resp.user_id);
        setSelectedMatchId(null);
      } catch (err) {
        console.warn("wx_login failed, falling back to unauthenticated mode", err);
        setCurrentUserId(id);
        setToken(null);
        setSelectedMatchId(null);
      } finally {
        setAuthResolved(true);
      }
    },
    [setCurrentUserId, setToken, setSelectedMatchId]
  );

  useEffect(() => {
    setAuthResolved(false);
    loginAsUser(userId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const matchQuery = useQuery({ queryKey: ["matches", userId], queryFn: () => getMatches() });

  useEffect(() => {
    const matches = matchQuery.data?.matches ?? [];
    const hb = matches.some((m: { status: string }) => m.status === "heartbeat");
    setHasHeartbeat(hb);
  }, [matchQuery.data, setHasHeartbeat]);

  const matchCount = matchQuery.data?.matches.length ?? 0;

  // Temporary dual middle tabs: always show 合拍 + 心动 (not rename-flip).
  const tabs = [
    { to: "/",        label: "专属AI", Icon: IconAI },
    { to: "/matches", label: "合拍",   Icon: IconMatches },
    { to: "/chat",    label: "心动",   Icon: IconHeartbeat },
    { to: "/profile", label: "我的",   Icon: IconProfile },
  ];

  return (
    <div
      className="min-h-screen flex items-start justify-center"
      style={{ background: "var(--color-bg-muted)" }}
    >
      <div
        className="relative mx-auto flex flex-col overflow-hidden"
        style={{
          width: "390px",
          height: "min(820px, 92vh)",
          background: "var(--color-bg-page)",
          borderRadius: "var(--radius-xl)",
          boxShadow: "var(--shadow-lg)",
        }}
      >
        <ToastHost />
        {/* Header - Minimal */}
        <header
          className="flex items-center justify-between px-4 py-3 shrink-0"
          style={{ background: "var(--color-bg-page)" }}
        >
          <div
            className="h-8 w-8 rounded-full flex items-center justify-center text-sm font-semibold text-white"
            style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-dark))" }}
          >
            U
          </div>
          <p className="text-base font-bold" style={{ color: "var(--color-text-primary)" }}>
            合拍
          </p>
          <div className="flex items-center gap-1">
            {[101, 102, 103, 104, 105].map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setAuthResolved(false);
                  void loginAsUser(id);
                }}
                className="rounded-full px-1.5 py-0.5 text-[10px] font-semibold transition"
                style={{
                  background: userId === id ? "var(--color-primary)" : "var(--color-bg-muted)",
                  color: userId === id ? "#fff" : "var(--color-text-secondary)",
                }}
                title={`切换到 demo 用户 ${id}`}
              >
                {id}
              </button>
            ))}
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 min-h-0 overflow-y-auto">
          <Routes>
            {/* AI Tab：档案未完成也可进入，默认「完善档案」；合拍等仍要求档案完成 */}
            <Route path="/"          element={<RouteGate authResolved={authResolved} hasAuthToken={Boolean(token)} requireOnboardingComplete={false}><DiscoverPage /></RouteGate>} />
            <Route path="/intro"     element={<IntroPage />} />
            <Route path="/welcome"   element={<Navigate to="/intro" replace />} />
            <Route path="/onboarding" element={<OnboardingPage />} />
            <Route path="/review"    element={<OnboardingReviewPage />} />
            <Route path="/matches"   element={<RouteGate authResolved={authResolved} hasAuthToken={Boolean(token)}><MatchesPage /></RouteGate>} />
            <Route path="/received"  element={<RouteGate authResolved={authResolved} hasAuthToken={Boolean(token)}><ReceivedInterestsPage /></RouteGate>} />
            <Route path="/chat"      element={<RouteGate authResolved={authResolved} hasAuthToken={Boolean(token)}><ChatPage /></RouteGate>} />
            <Route path="/decision"  element={<RouteGate authResolved={authResolved} hasAuthToken={Boolean(token)}><DecisionPage /></RouteGate>} />
            <Route path="/verify"    element={<RouteGate authResolved={authResolved} hasAuthToken={Boolean(token)}><VerifyPage /></RouteGate>} />
            <Route path="/profile"   element={<RouteGate authResolved={authResolved} hasAuthToken={Boolean(token)}><ProfilePage /></RouteGate>} />
          </Routes>
        </main>

        {/* Bottom Tab Bar */}
        <nav
          className="grid shrink-0"
          style={{
            gridTemplateColumns: `repeat(${tabs.length}, 1fr)`,
            background: "var(--color-bg-page)",
            borderTop: "1px solid var(--color-border-light)",
          }}
        >
          {tabs.map((tab) => (
            <NavLink key={tab.to} to={tab.to} end={tab.to === "/"}>
              {({ isActive }) => (
                <div
                  className="flex flex-col items-center gap-1 py-3 transition-colors"
                >
                  <tab.Icon active={isActive} />
                  <span
                    className="max-w-full truncate whitespace-nowrap px-0.5 text-center text-[10px] font-medium tracking-tight"
                    style={{ color: isActive ? "var(--color-primary)" : "var(--color-text-secondary)" }}
                  >
                    {tab.to === "/matches" && matchCount > 0 ? (
                      <span className="inline-flex items-center gap-1">
                        {tab.label}
                        <span
                          className="inline-flex items-center justify-center rounded-full text-white"
                          style={{ background: "var(--color-primary)", fontSize: "8px", width: "14px", height: "14px" }}
                        >
                          {matchCount}
                        </span>
                      </span>
                    ) : tab.label}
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
