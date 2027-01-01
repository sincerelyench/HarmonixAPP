"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { BackToHome } from "@/components/back-to-home";
import { PrivacyBadge } from "@/components/privacy-badge";
import { useAuth, type AppUser } from "@/lib/auth-context";
import { useEnsureGuestSession } from "@/lib/guest-client";
import { apiPath } from "@/lib/base-path";
import { cn } from "@/lib/utils";
import { normalizeCityName } from "@/lib/city";
import { CityField } from "@/components/city-field";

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
  useEnsureGuestSession();
  // Auth user is already loaded on the AI tab. Paint it immediately; refresh from the DB after.
  const [profile, setProfile] = useState<UserProfile | null>(() => cardFromAccount(user));
  const [portrait, setPortrait] = useState("");
  const [cityChoice, setCityChoice] = useState("");
  const [cityMessage, setCityMessage] = useState("");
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
        const extra = data.user?.profile;
        const savedCity = extra && typeof extra.city === "string" ? extra.city : "";
        const savedPortrait = extra && typeof extra.personalityPortrait === "string" ? extra.personalityPortrait : "";
        if (!cancelled) {
          setPortrait(savedPortrait);
          const known = normalizeCityName(savedCity);
          if (known) setCityChoice(known);
        }
      } catch {
        // 账号资料以数据库为准；读失败就保留已有会话里的档案，不再改读本地缓存
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function saveCity() {
    const city = normalizeCityName(cityChoice);
    if (!city) {
      setCityMessage("请选择常住城市");
      return;
    }
    setCityMessage("");
    try {
      const response = await fetch(apiPath("/api/profile"), {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile: { city } }),
      });
      const data = (await response.json()) as { error?: string; user?: AppUser };
      if (!response.ok) {
        setCityMessage(data.error || "城市没有保存");
        return;
      }
      const card = cardFromAccount(data.user);
      if (card) setProfile(card);
      setCityMessage("常住城市已保存");
    } catch {
      setCityMessage("城市没有保存");
    }
  }

  const menuItems = [
    {
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
          <path d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
        </svg>
      ),
      label: "重新体验引导",
      desc: "重新走一遍引导",
      onClick: () => setShowRestartConfirm(true),
    },
    {
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
          <path d="M4 6h16M4 12h16M4 18h10" />
        </svg>
      ),
      label: "画像覆盖 V1.1 体验",
      desc: "开发体验页",
      onClick: () => router.push("/profile-fields"),
    },
    {
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
          <path d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      ),
      label: "设置",
      desc: "隐私、数据、账户",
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
      label: user?.isGuest ? "注册 / 登录保存" : "退出登录",
      desc: user?.isGuest ? "注册后保留当前体验记录" : user?.email || "",
      onClick: () =>
        user?.isGuest ? router.push("/register") : setShowSignOutConfirm(true),
    },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-b from-[#0E0B1A] to-[#1A1430] pb-8">
      {/* Header — 档案建设（含原「我的」全部内容与真实性验证） */}
      <header className="sticky top-0 z-40 border-b border-white/5 bg-[#0E0B1A]/80 px-4 py-3 backdrop-blur-xl">
        <div className="flex items-center gap-3">
          <BackToHome />
          <h1 className="text-lg font-medium text-[#F2EDE5]">档案建设</h1>
        </div>
      </header>

      <main className="flex-1 px-4 py-6">
        {user?.isGuest ? (
          <div className="mb-4 flex items-center justify-between gap-2 rounded-2xl border border-[#F5C9A8]/25 bg-[#F5C9A8]/10 px-4 py-3">
            <span className="text-xs leading-5 text-[#E4DFD6]">
              当前为体验模式，注册后保存你的记录
            </span>
            <button
              type="button"
              onClick={() => router.push("/register")}
              className="shrink-0 rounded-full bg-[#F5C9A8] px-3 py-1.5 text-xs font-medium text-[#0E0B1A]"
            >
              注册保存
            </button>
          </div>
        ) : null}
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

        <button
          type="button"
          onClick={() => router.push("/me")}
          className="mb-6 flex w-full items-center justify-between gap-3 rounded-2xl border border-[#F5C9A8]/25 bg-gradient-to-br from-[#F5C9A8]/10 to-[#9B7FE8]/10 p-4 text-left transition-all hover:border-[#F5C9A8]/40"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F5C9A8]/15 text-[#F5C9A8]">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
                <path d="M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M22 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75" />
              </svg>
            </span>
            <div className="min-w-0">
              <h3 className="text-sm font-medium text-[#F2EDE5]">我的画像</h3>
              <p className="mt-0.5 text-xs text-[#9C95A8]">
                查看、补充或修改 VIA 了解到的你
              </p>
            </div>
          </div>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4 shrink-0 text-[#9C95A8]">
            <path d="M9 18l6-6-6-6" />
          </svg>
        </button>

        <div className="mb-6 rounded-2xl border border-white/5 bg-white/[0.03] p-4">
          <CityField value={cityChoice} onChange={setCityChoice} />
          <button
            type="button"
            onClick={() => void saveCity()}
            className="mt-3 rounded-xl bg-[#F5C9A8] px-4 py-2 text-sm text-[#0E0B1A]"
          >
            保存城市
          </button>
          {cityMessage && <p className="mt-2 text-xs text-[#9C95A8]">{cityMessage}</p>}
        </div>

        <div className="mb-6 overflow-hidden rounded-2xl border border-white/5 bg-white/[0.03]">
          <div className="p-4">
            <h3 className="text-sm font-medium text-[#F2EDE5]">人格画像</h3>
          </div>
          <div className="border-t border-white/5 px-4 py-3">
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#F2EDE5]">
              {portrait || "还没有足够的原话。多聊聊，这里会写出你的人格画像。"}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => router.push("/profile/verification")}
          className="mb-6 flex w-full items-center justify-between rounded-2xl border border-white/5 bg-white/[0.03] p-4 text-left transition-all hover:border-[#F5C9A8]/20 hover:bg-white/[0.05]"
        >
          <div>
            <h3 className="text-sm font-medium text-[#F2EDE5]">真实性资料</h3>
            <p className="mt-0.5 text-xs text-[#9C95A8]">提交材料，等待人工审核</p>
          </div>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4 text-[#9C95A8]">
            <path d="M9 18l6-6-6-6" />
          </svg>
        </button>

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

      <PrivacyBadge />

      {/* Sign Out Confirmation */}
      {showSignOutConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="mx-4 w-full max-w-sm rounded-2xl border border-white/10 bg-[#1A1430] p-6">
            <h3 className="text-lg font-medium text-[#F2EDE5]">确认退出</h3>
            <p className="mt-2 text-sm text-[#9C95A8]">
              退出后需重新登录。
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
              将重新进入引导流程，已有的画像和偏好会保留。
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
                  setShowRestartConfirm(false);
                  router.push("/onboarding?redo=1");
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
