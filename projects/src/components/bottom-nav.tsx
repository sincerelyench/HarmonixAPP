"use client";

import { useRouter, usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { apiPath } from "@/lib/base-path";

interface TabItem {
  key: string;
  label: string;
  icon: React.ReactNode;
  path: string;
}

const ICON_AI = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-6 w-6">
    <path d="M12 2a4 4 0 014 4v1a4 4 0 01-8 0V6a4 4 0 014-4z" />
    <path d="M6 11a6 6 0 0112 0v5a6 6 0 01-12 0v-5z" />
    <path d="M9 22h6M12 18v4" strokeLinecap="round" />
  </svg>
);

const ICON_MATCH = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-6 w-6">
    <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75" />
  </svg>
);

const ICON_CRUSH = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-6 w-6">
    <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
  </svg>
);

const ICON_PROFILE = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-6 w-6">
    <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
    <circle cx="12" cy="7" r="4" />
  </svg>
);

/** Temporary dual middle tabs: always 专属AI | 合拍 | 心动 | 我的 */
const TABS: TabItem[] = [
  { key: "ai", label: "专属AI", path: "/ai", icon: ICON_AI },
  { key: "match", label: "合拍", path: "/match", icon: ICON_MATCH },
  { key: "crush", label: "心动", path: "/crush", icon: ICON_CRUSH },
  { key: "profile", label: "我的", path: "/profile", icon: ICON_PROFILE },
];

/** Fetch whether user has any mutual crush (ha2 local crush status). */
export async function fetchHasMutualContact(userId: string): Promise<boolean> {
  try {
    const res = await fetch(apiPath(`/api/crush?userId=${userId}`));
    if (!res.ok) return false;
    const data = (await res.json()) as { crushes?: Array<{ status?: string }> };
    return (data.crushes || []).some((c) => c.status === "mutual");
  } catch {
    return false;
  }
}

export function BottomNav() {
  const router = useRouter();
  const pathname = usePathname();

  const isActive = (path: string) => {
    if (path === "/ai") return pathname === "/" || pathname === "/ai";
    if (path === "/match") return pathname.startsWith("/match");
    if (path === "/crush") return pathname.startsWith("/crush");
    return pathname.startsWith(path);
  };

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-white/5 bg-[#0E0B1A]/95 pb-[env(safe-area-inset-bottom,0px)] backdrop-blur-xl">
      <div className="mx-auto flex max-w-md items-center justify-around px-4 py-2">
        {TABS.map((tab) => {
          const active = isActive(tab.path);
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => router.push(tab.path)}
              className={cn(
                "flex min-w-0 flex-1 flex-col items-center gap-1 rounded-xl px-2 py-2 transition-all duration-200",
                active ? "text-[#F5C9A8]" : "text-[#9C95A8] hover:text-[#F2EDE5]",
              )}
            >
              <div className={cn("transition-transform duration-200", active && "scale-110")}>
                {tab.icon}
              </div>
              <span className="max-w-full truncate whitespace-nowrap text-[11px] font-medium tracking-tight">
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
