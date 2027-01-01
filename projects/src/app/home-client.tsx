"use client";

import Link from "next/link";
import { AuthProvider, useAuth, type AppUser } from "@/lib/auth-context";
import { OnboardingFlow } from "@/components/onboarding-flow";
import { withBasePath } from "@/lib/base-path";
import {
  useVisualViewportLock,
  visualViewportShellStyle,
} from "@/hooks/use-visual-viewport-lock";
import { Loader2, LogIn } from "lucide-react";

function HomeInner() {
  const { user, isLoading, signOut, refreshSession } = useAuth();
  const viewport = useVisualViewportLock();

  if (isLoading && !user) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#080b16]">
        <Loader2 className="h-6 w-6 animate-spin text-[#B5A8F7]" />
        <p className="text-sm text-[#a5adc2]">正在进入 VIA…</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-[#080b16] px-6">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-[#B5A8F7]/20 to-[#B5A8F7]/20">
          <img src={withBasePath("/via/via-dark-small.png")} alt="" aria-hidden className="h-9 w-auto select-none" style={{ mixBlendMode: "lighten" }} />
        </div>
        <div className="text-center">
          <h1 className="mb-2 font-serif text-2xl font-medium text-[#F5F7FF]">VIA</h1>
          <p className="text-sm text-[#a5adc2]">登录状态未同步，请重试或重新登录</p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              void refreshSession();
            }}
            className="inline-flex h-11 items-center justify-center rounded-xl border border-white/10 bg-white/5 px-6 text-sm text-[#F5F7FF] transition hover:bg-white/10"
          >
            重试
          </button>
          <Link
            href="/login"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#B5A8F7] px-6 text-sm font-medium text-[#080b16] transition hover:shadow-[0_4px_20px_rgba(181,168,247,0.3)]"
          >
            <LogIn className="h-4 w-4" />
            去登录
          </Link>
          <button
            type="button"
            onClick={async () => {
              try {
                await signOut();
              } catch {
                /* ignore */
              }
              window.location.replace(withBasePath("/login"));
            }}
            className="inline-flex h-11 items-center justify-center rounded-xl border border-white/10 bg-white/5 px-6 text-sm text-[#a5adc2] transition hover:text-[#F5F7FF]"
          >
            重置会话
          </button>
        </div>
      </div>
    );
  }

  return (
    <main
      className="mx-auto flex h-full min-h-0 w-full max-w-md flex-col overflow-hidden overscroll-none bg-[#080b16]"
      style={{
        ...visualViewportShellStyle(viewport),
        ["--ha2-safe-top" as string]: `${viewport.safeTop}px`,
        ["--ha2-safe-bottom" as string]: `${viewport.safeBottom}px`,
        ["--ha2-keyboard-inset" as string]: `${viewport.keyboardInset}px`,
      }}
      data-ha2-keyboard={viewport.keyboardOpen ? "open" : "closed"}
    >
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <OnboardingFlow />
      </div>
    </main>
  );
}

export default function HomeClient({
  initialUser = null,
}: {
  initialUser?: AppUser | null;
}) {
  // Nested provider seeds the server-resolved user so onboarding is not stuck
  // behind a client session fetch (critical when /_next assets fail to hydrate).
  return (
    <AuthProvider initialUser={initialUser}>
      <HomeInner />
    </AuthProvider>
  );
}
