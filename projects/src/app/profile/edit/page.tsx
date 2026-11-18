"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import { apiPath } from "@/lib/base-path";

interface UserProfile {
  nickname: string;
  age: number;
  gender: string;
  city?: string;
  occupation?: string;
  bio?: string;
  interests?: string[];
}

export default function ProfileEditPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile>({
    nickname: "",
    age: 0,
    gender: "unknown",
    city: "",
    occupation: "",
    bio: "",
    interests: [],
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(apiPath("/api/profile"), {
          credentials: "include",
          cache: "no-store",
        });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as {
          user?: {
            nickname?: string | null;
            age?: number | null;
            gender?: string | null;
            profile?: {
              city?: string;
              occupation?: string;
              bio?: string;
              interests?: string[];
            } | null;
          };
        };
        const account = data.user;
        if (!account || cancelled) return;
        const extra = account.profile && typeof account.profile === "object" ? account.profile : {};
        setProfile({
          nickname: account.nickname || "",
          age: account.age || 0,
          gender: account.gender || "unknown",
          city: extra.city || "",
          occupation: extra.occupation || "",
          bio: extra.bio || "",
          interests: Array.isArray(extra.interests) ? extra.interests : [],
        });
      } catch {
        if (!cancelled) setError("没有读到账号资料");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setError("");
    try {
      const res = await fetch(apiPath("/api/profile"), {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nickname: profile.nickname,
          age: profile.age || null,
          gender: profile.gender,
          profile: {
            city: profile.city || "",
            occupation: profile.occupation || "",
            bio: profile.bio || "",
            interests: profile.interests || [],
          },
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        setError(data?.error || "保存失败");
        return;
      }
      router.push("/profile");
    } catch {
      setError("保存失败");
    } finally {
      setSaving(false);
    }
  };

  const updateField = (field: keyof UserProfile, value: unknown) => {
    setProfile((prev) => ({ ...prev, [field]: value }));
  };

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-b from-[#0E0B1A] to-[#1A1430]">
      {/* Header */}
      <header className="sticky top-0 z-40 flex items-center gap-3 border-b border-white/5 bg-[#0E0B1A]/80 px-4 py-3 backdrop-blur-xl">
        <button
          onClick={() => router.back()}
          className="flex h-8 w-8 items-center justify-center rounded-full bg-white/5 text-[#F2EDE5] transition-all hover:bg-white/10"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <h1 className="text-lg font-medium text-[#F2EDE5]">编辑档案</h1>
        {error ? <p className="ml-auto text-xs text-[#f0b27a]">{error}</p> : null}
      </header>

      <main className="flex-1 px-4 py-6">
        <div className="space-y-6">
          {/* Basic Info */}
          <section className="rounded-2xl border border-white/5 bg-white/[0.03] p-5">
            <h2 className="mb-4 text-sm font-medium text-[#9C95A8]">基本信息</h2>
            
            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-sm text-[#F2EDE5]">昵称</label>
                <input
                  type="text"
                  value={profile.nickname}
                  onChange={(e) => updateField("nickname", e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-[#F2EDE5] placeholder:text-[#9C95A8] focus:border-[#F5C9A8]/50 focus:outline-none"
                  placeholder="请输入昵称"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm text-[#F2EDE5]">年龄</label>
                <input
                  type="number"
                  value={profile.age || ""}
                  onChange={(e) => updateField("age", parseInt(e.target.value) || 0)}
                  className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-[#F2EDE5] placeholder:text-[#9C95A8] focus:border-[#F5C9A8]/50 focus:outline-none"
                  placeholder="请输入年龄"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm text-[#F2EDE5]">性别</label>
                <div className="flex gap-3">
                  {[
                    { value: "male", label: "男" },
                    { value: "female", label: "女" },
                    { value: "other", label: "其他" },
                  ].map((option) => (
                    <button
                      key={option.value}
                      onClick={() => updateField("gender", option.value)}
                      className={cn(
                        "flex-1 rounded-xl border py-2.5 text-sm transition-all",
                        profile.gender === option.value
                          ? "border-[#F5C9A8]/50 bg-[#F5C9A8]/10 text-[#F5C9A8]"
                          : "border-white/10 bg-white/5 text-[#9C95A8] hover:border-white/20"
                      )}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* Location & Occupation */}
          <section className="rounded-2xl border border-white/5 bg-white/[0.03] p-5">
            <h2 className="mb-4 text-sm font-medium text-[#9C95A8]">位置与职业</h2>
            
            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-sm text-[#F2EDE5]">城市</label>
                <input
                  type="text"
                  value={profile.city}
                  onChange={(e) => updateField("city", e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-[#F2EDE5] placeholder:text-[#9C95A8] focus:border-[#F5C9A8]/50 focus:outline-none"
                  placeholder="如：北京"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm text-[#F2EDE5]">职业</label>
                <input
                  type="text"
                  value={profile.occupation}
                  onChange={(e) => updateField("occupation", e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-[#F2EDE5] placeholder:text-[#9C95A8] focus:border-[#F5C9A8]/50 focus:outline-none"
                  placeholder="如：产品经理"
                />
              </div>
            </div>
          </section>

          {/* Bio */}
          <section className="rounded-2xl border border-white/5 bg-white/[0.03] p-5">
            <h2 className="mb-4 text-sm font-medium text-[#9C95A8]">自我介绍</h2>
            <textarea
              value={profile.bio}
              onChange={(e) => updateField("bio", e.target.value)}
              rows={4}
              className="w-full resize-none rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-[#F2EDE5] placeholder:text-[#9C95A8] focus:border-[#F5C9A8]/50 focus:outline-none"
              placeholder="简单介绍一下自己..."
            />
          </section>
        </div>
      </main>

      {/* Save Button */}
      <div className="sticky bottom-0 border-t border-white/5 bg-[#0E0B1A]/80 px-4 py-4 backdrop-blur-xl">
        <button
          onClick={handleSave}
          disabled={saving}
          className={cn(
            "w-full rounded-xl py-3 font-medium transition-all",
            saving
              ? "bg-white/10 text-[#9C95A8]"
              : "bg-gradient-to-r from-[#F5C9A8] to-[#F5C9A8]/80 text-[#0E0B1A] hover:opacity-90"
          )}
        >
          {saving ? "保存中..." : "保存"}
        </button>
      </div>
    </div>
  );
}
