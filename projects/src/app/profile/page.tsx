"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { BottomNav } from "@/components/bottom-nav";
import { PrivacyBadge } from "@/components/privacy-badge";
import { useAuth, type AppUser } from "@/lib/auth-context";
import { apiPath } from "@/lib/base-path";
import { cn } from "@/lib/utils";

interface UserProfile {
  nickname: string;
  age: number;
  gender: string;
  city?: string;
  occupation?: string;
  avatarColor: string;
}

function cardFromAccount(account: AppUser | null | undefined): UserProfile | null {
  if (!account) return null;
  const extra =
    account.profile && typeof account.profile === "object" ? account.profile : {};
  const gender = account.gender || "unknown";
  const city = typeof extra.city === "string" ? extra.city : undefined;
  const occupation = typeof extra.occupation === "string" ? extra.occupation : undefined;
  return {
    nickname: account.nickname || "用户",
    age: account.age || 0,
    gender,
    city,
    occupation,
    avatarColor:
      gender === "female"
        ? "from-[#F5C9A8] to-[#9B7FE8]"
        : "from-[#7DD3C0] to-[#9B7FE8]",
  };
}

export default function ProfilePage() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  // Auth user is already loaded on the AI tab. Paint it immediately; refresh from the DB after.
  const [profile, setProfile] = useState<UserProfile | null>(() => cardFromAccount(user));
  const [sessionCount, setSessionCount] = useState(0);
  const [showSignOutConfirm, setShowSignOutConfirm] = useState(false);
  const [showRestartConfirm, setShowRestartConfirm] = useState(false);

  useEffect(() => {
    const seeded = cardFromAccount(user);
    if (seeded) setProfile((current) => current ?? seeded);
  }, [user]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const profileRes = await fetch(apiPath("/api/profile"), {
          credentials: "include",
          cache: "no-store",
        });
        if (cancelled || !profileRes.ok) return;
        const data = (await profileRes.json()) as { user?: AppUser };
        const card = cardFromAccount(data.user);
        if (card) setProfile(card);
      } catch {
        // 账号资料以数据库为准；读失败就保留已有会话里的档案，不再改读本地缓存
      }
    })();
    void (async () => {
      try {
        const sessionRes = await fetch(apiPath("/api/onboarding/save?count=1"), {
          credentials: "include",
          cache: "no-store",
        });
        if (cancelled || !sessionRes.ok) return;
        const data = (await sessionRes.json()) as { count?: number };
        setSessionCount(typeof data.count === "number" ? data.count : 0);
      } catch {
        // 会话数读失败时保持 0，不挡住档案卡
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const menuItems = [
    {
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
          <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
          <circle cx="12" cy="7" r="4" />
        </svg>
      ),
      label: "编辑档案",
      desc: "修改个人信息和偏好设置",
      onClick: () => router.push("/profile/edit"),
    },
    {
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
          <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
      label: "真实性认证",
      desc: "上传证件提升匹配准确度",
      onClick: () => router.push("/profile/verification"),
    },
    {
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
          <path d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
      label: "会话历史",
      desc: `共 ${sessionCount} 个会话`,
      onClick: () => router.push("/profile/history"),
    },
    {
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
          <path d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
        </svg>
      ),
      label: "重新体验引导",
      desc: "重新进行引导流程",
      onClick: () => setShowRestartConfirm(true),
    },
    {
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
          <path d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      ),
      label: "设置",
      desc: "隐私、数据、账户管理",
      onClick: () => router.push("/settings"),
    },
    {
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
          <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" />
          <polyline points="16,17 21,12 16,7" />
          <line x1="21" y1="12" x2="9" y2="12" />
        </svg>
      ),
      label: "退出登录",
      desc: user?.email || "",
      onClick: () => setShowSignOutConfirm(true),
    },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-b from-[#0E0B1A] to-[#1A1430] pb-20">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-white/5 bg-[#0E0B1A]/80 px-4 py-3 backdrop-blur-xl">
        <h1 className="text-lg font-medium text-[#F2EDE5]">我的</h1>
      </header>

      <main className="flex-1 px-4 py-6">
        {/* Profile Card */}
        <div className="mb-6 overflow-hidden rounded-2xl border border-white/5 bg-white/[0.03]">
          <div className="flex items-center gap-4 p-5">
            {profile ? (
              <>
                <div className={cn(
                  "flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br text-xl font-medium text-white",
                  profile.avatarColor
                )}>
                  {profile.nickname[0]}
                </div>
                <div>
                  <h2 className="text-lg font-medium text-[#F2EDE5]">
                    {profile.nickname}
                  </h2>
                  <p className="mt-1 text-sm text-[#9C95A8]">
                    {profile.age}岁 · {profile.city || "未设置城市"}
                  </p>
                </div>
              </>
            ) : (
              <>
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-white/10 text-xl text-[#9C95A8]">
                  ?
                </div>
                <div>
                  <h2 className="text-lg font-medium text-[#F2EDE5]">
                    尚未建立档案
                  </h2>
                  <p className="mt-1 text-sm text-[#9C95A8]">
                    完成引导后展示你的信息
                  </p>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Stats */}
        {profile && (
          <div className="mb-6 grid grid-cols-3 gap-3">
            <div className="rounded-xl border border-white/5 bg-white/[0.03] p-4 text-center">
              <div className="text-2xl font-bold text-[#7DD3C0]">
                {sessionCount}
              </div>
              <p className="mt-1 text-xs text-[#9C95A8]">会话</p>
            </div>
            <div className="rounded-xl border border-white/5 bg-white/[0.03] p-4 text-center">
              <div className="text-2xl font-bold text-[#9B7FE8]">
                0
              </div>
              <p className="mt-1 text-xs text-[#9C95A8]">认证</p>
            </div>
            <div className="rounded-xl border border-white/5 bg-white/[0.03] p-4 text-center">
              <div className="text-2xl font-bold text-[#F5C9A8]">
                0
              </div>
              <p className="mt-1 text-xs text-[#9C95A8]">心动</p>
            </div>
          </div>
        )}

        {/* Personality Portrait */}
        <div className="mb-6 overflow-hidden rounded-2xl border border-white/5 bg-white/[0.03]">
          <div className="flex items-center justify-between p-4">
            <h3 className="text-sm font-medium text-[#F2EDE5]">人格画像</h3>
            <span className="text-xs text-[#9C95A8]">完成档案建立后会展示</span>
          </div>
          <div className="border-t border-white/5 px-4 py-3">
            <p className="text-sm text-[#9C95A8]">
              {profile ? "完成更多对话后，将为你生成专属画像标签" : "完成引导后展示你的画像标签"}
            </p>
          </div>
        </div>

        {/* Verification Status */}
        <div className="mb-6 overflow-hidden rounded-2xl border border-white/5 bg-white/[0.03]">
          <div className="flex items-center justify-between p-4">
            <h3 className="text-sm font-medium text-[#F2EDE5]">真实性资料</h3>
            <button
              onClick={() => router.push("/profile/verification")}
              className="text-xs text-[#F5C9A8] hover:underline"
            >
              管理
            </button>
          </div>
          <div className="border-t border-white/5 px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="text-sm text-[#9C95A8]">已通过</span>
              <span className="text-sm font-medium text-[#7DD3C0]">0</span>
              <span className="text-sm text-[#9C95A8]">项</span>
              <span className="text-sm text-[#9C95A8]">审核中</span>
              <span className="text-sm font-medium text-[#9B7FE8]">0</span>
              <span className="text-sm text-[#9C95A8]">项</span>
            </div>
          </div>
        </div>

        {/* Menu */}
        <div className="space-y-2">
          {menuItems.map((item) => (
            <button
              key={item.label}
              onClick={item.onClick}
              className="flex w-full items-center gap-4 rounded-2xl border border-white/5 bg-white/[0.03] p-4 text-left transition-all hover:border-[#F5C9A8]/20 hover:bg-white/[0.05]"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/5 text-[#F5C9A8]">
                {item.icon}
              </div>
              <div className="flex-1">
                <h3 className="text-sm font-medium text-[#F2EDE5]">
                  {item.label}
                </h3>
                <p className="mt-0.5 text-xs text-[#9C95A8]">{item.desc}</p>
              </div>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4 text-[#9C95A8]">
                <path d="M9 18l6-6-6-6" />
              </svg>
            </button>
          ))}
        </div>
      </main>

      <BottomNav />
      <PrivacyBadge />

      {/* Sign Out Confirmation */}
      {showSignOutConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="mx-4 w-full max-w-sm rounded-2xl border border-white/10 bg-[#1A1430] p-6">
            <h3 className="text-lg font-medium text-[#F2EDE5]">确认退出</h3>
            <p className="mt-2 text-sm text-[#9C95A8]">
              退出登录后需要重新登录才能使用所有功能。
            </p>
            <div className="mt-6 flex gap-3">
              <button
                onClick={() => setShowSignOutConfirm(false)}
                className="flex-1 rounded-xl border border-white/10 py-3 text-sm text-[#F2EDE5] hover:bg-white/5"
              >
                取消
              </button>
              <button
                onClick={async () => {
                  await signOut();
                  router.push("/login");
                }}
                className="flex-1 rounded-xl bg-[#F5C9A8] py-3 text-sm font-medium text-[#0E0B1A] hover:bg-[#F5C9A8]/90"
              >
                确认退出
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Restart 引导 Confirmation */}
      {showRestartConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="mx-4 w-full max-w-sm rounded-2xl border border-white/10 bg-[#1A1430] p-6">
            <h3 className="text-lg font-medium text-[#F2EDE5]">重新体验引导</h3>
            <p className="mt-2 text-sm text-[#9C95A8]">
              重新进行引导流程将覆盖你之前的个人画像和偏好设置。确定要继续吗？
            </p>
            <div className="mt-6 flex gap-3">
              <button
                onClick={() => setShowRestartConfirm(false)}
                className="flex-1 rounded-xl border border-white/10 py-3 text-sm text-[#F2EDE5] hover:bg-white/5"
              >
                取消
              </button>
              <button
                onClick={() => {
                  // 清除当前用户的 onboarding 状态
                  if (user?.id) {
                    localStorage.removeItem(`hp:onboarding-state-v1:${user.id}`);
                  }
                  setShowRestartConfirm(false);
                  router.push("/?redo=1");
                }}
                className="flex-1 rounded-xl bg-[#F5C9A8] py-3 text-sm font-medium text-[#0E0B1A] hover:bg-[#F5C9A8]/90"
              >
                确认重新开始
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
