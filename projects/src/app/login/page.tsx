"use client";

import { useState, useEffect } from "react";
import type { FormEvent } from "react";
import { Eye, EyeOff, User, Lock, Loader2 } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { apiPath, withBasePath } from "@/lib/base-path";
import { getPostLoginRoute } from "@/lib/onboarding-status";
import { normalizeCityName } from "@/lib/city";
import { CityField } from "@/components/city-field";
import { BrandMark } from "@/components/brand-mark";
import { WelcomeOrbitFlow } from "@/components/welcome-orbit";
import {
  useVisualViewportLock,
  visualViewportShellStyle,
} from "@/hooks/use-visual-viewport-lock";
import Link from "next/link";

const HA2_LOGIN_WELCOME_KEY = "ha2_login_welcome_seen";

export default function LoginPage() {
  const { isAuthenticated, refreshSession, user } = useAuth();
  const viewport = useVisualViewportLock();

  const [gate, setGate] = useState<"loading" | "welcome" | "form">("loading");
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [city, setCity] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (isAuthenticated) {
      // Hard navigation avoids client router + middleware fighting under /ha2.
      window.location.replace(withBasePath(getPostLoginRoute(user)));
    }
  }, [isAuthenticated, user]);

  useEffect(() => {
    try {
      setGate(
        window.localStorage.getItem(HA2_LOGIN_WELCOME_KEY) === "1"
          ? "form"
          : "welcome",
      );
    } catch {
      setGate("welcome");
    }
  }, []);

  function openForm() {
    try {
      window.localStorage.setItem(HA2_LOGIN_WELCOME_KEY, "1");
    } catch {
      /* ignore */
    }
    setGate("form");
  }

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError("");

    const cityName = normalizeCityName(city);
    if (!login.trim() || !password) {
      setError("请填写登录名和密码");
      return;
    }
    if (!cityName) {
      setError("请选择常住城市");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(apiPath("/api/auth/login"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          login: login.trim(),
          password,
          city: cityName,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        session?: { user?: typeof user };
      };
      if (!res.ok) {
        setError(data.error ?? "登录失败，请稍后重试");
        return;
      }

      if (data.session) {
        await refreshSession();
        const next = getPostLoginRoute(data.session.user ?? user);
        window.location.replace(withBasePath(next));
        return;
      }
    } catch (err) {
      setError("登录失败，请稍后重试");
      console.error("Login error:", err);
    } finally {
      setLoading(false);
    }
  };

  if (gate === "loading") {
    return (
      <div
        className="flex min-h-screen items-center justify-center bg-[#080b16] text-sm text-[#a5adc2]"
        style={visualViewportShellStyle(viewport)}
      >
        加载中…
      </div>
    );
  }

  if (gate === "welcome") {
    // Full-bleed: welcome uses @container split; max-w-lg forced narrow-column
    // styles even on wide monitors and clipped the hero.
    return (
      <main className="h-full min-h-0" style={visualViewportShellStyle(viewport)}>
        <WelcomeOrbitFlow onComplete={openForm} onLogin={openForm} />
      </main>
    );
  }

  return (
    <div
      className="flex min-h-screen flex-col items-center justify-center bg-[#080b16] px-6"
      style={visualViewportShellStyle(viewport)}
    >
      <div className="w-full max-w-sm">
        <div className="mb-8 flex justify-center">
          <BrandMark />
        </div>

        <h1 className="mb-2 text-center font-serif text-2xl font-medium tracking-wide text-[#F5F7FF]">
          欢迎回来
        </h1>
        <p className="mb-10 text-center text-sm text-[#a5adc2]">
          你的 personal 社交 agent，按需求帮你找到合适的人
        </p>

        <form onSubmit={handleLogin} className="space-y-5">
          <div>
            <label className="mb-2 block text-xs text-[#a5adc2]">登录名</label>
            <div className="relative">
              <User className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#a5adc2]" />
              <input
                type="text"
                value={login}
                onChange={(e) => setLogin(e.target.value)}
                placeholder="输入登录名"
                className="w-full rounded-xl border border-white/10 bg-white/5 py-3.5 pl-11 pr-4 text-sm text-[#F5F7FF] placeholder-[#a5adc2]/50 outline-none transition-colors focus:border-[#B5A8F7]/50"
                autoComplete="username"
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
                placeholder="输入密码"
                className="w-full rounded-xl border border-white/10 bg-white/5 py-3.5 pl-11 pr-11 text-sm text-[#F5F7FF] placeholder-[#a5adc2]/50 outline-none transition-colors focus:border-[#B5A8F7]/50"
                autoComplete="current-password"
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

          <CityField value={city} onChange={setCity} />

          {error && (
            <p className="rounded-lg bg-red-500/10 px-3 py-2 text-xs text-red-400">{error}</p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-[#B5A8F7] py-3.5 text-sm font-medium text-[#080b16] transition-all hover:shadow-[0_4px_20px_rgba(181,168,247,0.35)] disabled:opacity-50"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "登录"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-[#a5adc2]">
          还没有账号？{" "}
          <Link href="/register" className="text-[#B5A8F7] hover:underline">
            去注册
          </Link>
        </p>
      </div>
    </div>
  );
}
