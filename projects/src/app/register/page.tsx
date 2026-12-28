"use client";

import { useState, useEffect } from "react";
import type { FormEvent } from "react";
import { Eye, EyeOff, Mail, Lock, Loader2 } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { migrateGuestLocalState } from "@/lib/guest-client";
import { apiPath, withBasePath } from "@/lib/base-path";
import { getOnboardingContinueRoute, getPostLoginRoute } from "@/lib/onboarding-status";
import { normalizeCityName } from "@/lib/city";
import { CityField } from "@/components/city-field";
import { BrandMark } from "@/components/brand-mark";
import {
  useVisualViewportLock,
  visualViewportShellStyle,
} from "@/hooks/use-visual-viewport-lock";
import Link from "next/link";

export default function RegisterPage() {
  const { isAuthenticated, refreshSession, user } = useAuth();
  const viewport = useVisualViewportLock();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [city, setCity] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (isAuthenticated && !user?.isGuest) {
      // Hard navigation matches login: avoids client router + middleware fighting under /ha2.
      window.location.replace(withBasePath(getPostLoginRoute(user)));
    }
  }, [isAuthenticated, user]);

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setError("");

    const cityName = normalizeCityName(city);
    if (!email.trim() || !password || !confirmPassword) {
      setError("请填写所有字段");
      return;
    }
    if (!cityName) {
      setError("请选择常住城市");
      return;
    }

    if (password.length < 6) {
      setError("密码至少需要 6 个字符");
      return;
    }

    if (password !== confirmPassword) {
      setError("两次输入的密码不一致");
      return;
    }

    setLoading(true);
    const guestId = user?.isGuest ? user.id : null;
    try {
      const res = await fetch(apiPath("/api/auth/register"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          email: email.trim(),
          password,
          city: cityName,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        session?: { user?: typeof user };
      };
      if (!res.ok) {
        setError(data.error ?? "注册失败，请稍后重试");
        return;
      }

      if (data.session) {
        migrateGuestLocalState(guestId, data.session.user?.id);
        await refreshSession();
        const next = guestId
          ? getOnboardingContinueRoute(data.session.user ?? user)
          : getPostLoginRoute(data.session.user ?? user);
        window.location.replace(withBasePath(next));
      }
    } catch (err) {
      setError("注册失败，请稍后重试");
      console.error("Register error:", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="flex min-h-screen flex-col items-center justify-center bg-[#080b16] px-6"
      style={visualViewportShellStyle(viewport)}
    >
      <div className="w-full max-w-sm">
        <div className="mb-8 flex justify-center">
          <BrandMark />
        </div>

        <h1 className="mb-8 text-center font-serif text-2xl font-medium tracking-wide text-[#F5F7FF]">
          创建账号
        </h1>

        {user?.isGuest ? (
          <p className="mb-5 rounded-xl border border-[#B5A8F7]/25 bg-[#B5A8F7]/10 px-3 py-2 text-center text-xs leading-5 text-[#d7d2ee]">
            当前体验记录会在注册后保存到新账号。
          </p>
        ) : null}

        <form onSubmit={handleRegister} className="space-y-5">
          <div>
            <label className="mb-2 block text-xs text-[#a5adc2]">邮箱</label>
            <div className="relative">
              <Mail className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#a5adc2]" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="your@email.com"
                className="w-full rounded-xl border border-white/10 bg-white/5 py-3.5 pl-11 pr-4 text-sm text-[#F5F7FF] placeholder-[#a5adc2]/50 outline-none transition-colors focus:border-[#B5A8F7]/50"
                autoComplete="email"
              />
            </div>
          </div>

          <div>
            <label className="mb-2 block text-xs text-[#a5adc2]">密码</label>
            <div className="relative">
              <Lock className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#a5adc2]" />
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="至少 6 个字符"
                className="w-full rounded-xl border border-white/10 bg-white/5 py-3.5 pl-11 pr-11 text-sm text-[#F5F7FF] placeholder-[#a5adc2]/50 outline-none transition-colors focus:border-[#B5A8F7]/50"
                autoComplete="new-password"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-[#a5adc2] hover:text-[#F5F7FF]"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="mb-2 block text-xs text-[#a5adc2]">确认密码</label>
            <div className="relative">
              <Lock className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#a5adc2]" />
              <input
                type={showPassword ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="再次输入密码"
                className="w-full rounded-xl border border-white/10 bg-white/5 py-3.5 pl-11 pr-4 text-sm text-[#F5F7FF] placeholder-[#a5adc2]/50 outline-none transition-colors focus:border-[#B5A8F7]/50"
                autoComplete="new-password"
              />
            </div>
          </div>

          <CityField value={city} onChange={setCity} />

          {error && (
            <p className="rounded-lg bg-red-500/10 px-3 py-2 text-xs text-red-400">{error}</p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-[#B5A8F7] py-3.5 text-sm font-medium text-[#080b16] transition-all hover:shadow-[0_4px_20px_rgba(181,168,247,0.35)] disabled:opacity-50"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "注册"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-[#a5adc2]">
          已有账号？{" "}
          <Link href="/login" className="text-[#B5A8F7] hover:underline">
            去登录
          </Link>
        </p>
      </div>
    </div>
  );
}
