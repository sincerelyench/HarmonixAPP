import { useEffect, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { Navigate, NavLink, Route, Routes } from "react-router-dom";

import { wxLogin } from "./api/auth";
import { getMatches } from "./api/match";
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

// ── IntroGate — redirect first-time users to /intro ──────────────────────────
function IntroGate() {
  const seen = localStorage.getItem(INTRO_STORAGE_KEY);
  if (!seen) {
    return <Navigate to="/intro" replace />;
  }
  return <DiscoverPage />;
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

export function App() {
  const userId = useAppStore((s) => s.currentUserId);
  const hasHeartbeat = useAppStore((s) => s.hasHeartbeat);
  const setHasHeartbeat = useAppStore((s) => s.setHasHeartbeat);
  const setCurrentUserId = useAppStore((s) => s.setCurrentUserId);
  const setToken = useAppStore((s) => s.setToken);
  const setSelectedMatchId = useAppStore((s) => s.setSelectedMatchId);

  const loginAsUser = useCallback(
    async (id: number) => {
      try {
        const resp = await wxLogin(String(id));
        setCurrentUserId(resp.user_id);
        setToken(resp.access_token);
        setSelectedMatchId(null);
      } catch (err) {
        console.warn("wx_login failed, falling back to unauthenticated mode", err);
        setCurrentUserId(id);
        setToken(null);
        setSelectedMatchId(null);
      }
    },
    [setCurrentUserId, setToken, setSelectedMatchId]
  );

  useEffect(() => {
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

  const tabs = hasHeartbeat
    ? [
        { to: "/",        label: "探索", Icon: IconAI       },
        { to: "/chat",    label: "消息", Icon: IconHeartbeat },
        { to: "/profile", label: "我的",  Icon: IconMatches   },
      ]
    : [
        { to: "/",        label: "探索", Icon: IconAI      },
        { to: "/matches", label: "发现",  Icon: IconMatches  },
        { to: "/profile", label: "我的",  Icon: IconMatches },
      ];

  return (
    <div
      className="min-h-screen flex items-start justify-center"
      style={{ background: "var(--color-bg-muted)" }}
    >
      <ToastHost />
      <div
        className="mx-auto flex flex-col overflow-hidden"
        style={{
          width: "390px",
          height: "min(820px, 92vh)",
          background: "var(--color-bg-page)",
          borderRadius: "var(--radius-xl)",
          boxShadow: "var(--shadow-lg)",
        }}
      >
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
            Harmony
          </p>
          <button type="button" className="p-1 rounded-full transition hover:bg-gray-100">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--color-text-secondary)" strokeWidth="1.8">
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
              <path d="M13.73 21a2 2 0 0 1-3.46 0" />
            </svg>
          </button>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto">
          <Routes>
            <Route path="/"          element={<IntroGate />} />
            <Route path="/intro"     element={<IntroPage />} />
            <Route path="/welcome"   element={<Navigate to="/intro" replace />} />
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
                    className="text-[10px] font-medium"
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
