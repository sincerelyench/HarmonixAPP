"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PrivacyBadge } from "@/components/privacy-badge";
import { PersonalAgentPanel } from "@/components/personal-agent-panel";
import { ConnectorPanel } from "@/components/connector-panel";
import {
  emptyPersonalAgentState,
  readPersonalAgentState,
  type PersonalAgentState,
} from "@/lib/personal-agent";

export default function SettingsPage() {
  const router = useRouter();
  const [showConfirm, setShowConfirm] = useState<string | null>(null);
  const [pa, setPa] = useState<PersonalAgentState>(emptyPersonalAgentState());

  useEffect(() => {
    setPa(readPersonalAgentState());
  }, []);

  const handleClearData = () => {
    localStorage.removeItem("onboarding-profile");
    localStorage.removeItem("onboarding-messages");
    localStorage.removeItem("onboarding-cards");
    localStorage.removeItem("onboarding-step");
    localStorage.removeItem("onboarding-session-id");
    setShowConfirm(null);
    router.push("/");
  };

  const handleDeleteAccount = () => {
    // In real app, this would call API to delete account
    localStorage.clear();
    setShowConfirm(null);
    router.push("/");
  };

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-b from-[#080b16] to-[#0d1020]">
      {/* Header */}
      <header className="sticky top-0 z-40 flex items-center gap-3 border-b border-white/5 bg-[#080b16]/80 px-4 py-3 backdrop-blur-xl">
        <button
          onClick={() => router.back()}
          className="rounded-lg p-2 text-[#a5adc2] hover:text-[#F5F7FF]"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
            <path d="M19 12H5M12 19l-7-7 7-7" />
          </svg>
        </button>
        <h1 className="text-lg font-medium text-[#F5F7FF]">设置</h1>
      </header>

      <main className="flex-1 px-4 py-6">
        <section className="mb-8">
          <button
            type="button"
            onClick={() => router.push("/me")}
            className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[#B5A8F7]/25 bg-gradient-to-br from-[#B5A8F7]/10 to-[#B5A8F7]/10 p-4 text-left transition-colors hover:border-[#B5A8F7]/40"
          >
            <div className="min-w-0">
              <h3 className="text-sm font-medium text-[#F5F7FF]">我的画像</h3>
              <p className="mt-1 text-xs text-[#a5adc2]">
                查看、补充或修改 VIA 对你的了解
              </p>
            </div>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4 shrink-0 text-[#a5adc2]">
              <path d="M9 18l6-6-6-6" />
            </svg>
          </button>
        </section>

        <section className="mb-8">
          <details className="group rounded-2xl border border-white/5 bg-white/[0.03] px-4 py-3" open>
            <summary className="cursor-pointer list-none text-sm font-medium text-[#F5F7FF]">
              <span className="flex items-center justify-between gap-2">
                连接器与记忆
                <span className="text-xs text-[#a5adc2] group-open:hidden">
                  展开
                </span>
              </span>
            </summary>
            <div className="mt-4">
              <ConnectorPanel />
            </div>
          </details>
        </section>

        <section className="mb-8">
          <details className="group rounded-2xl border border-white/5 bg-white/[0.03] px-4 py-3">
            <summary className="cursor-pointer list-none text-sm font-medium text-[#F5F7FF]">
              <span className="flex items-center justify-between gap-2">
                助手委托与自动化
                <span className="text-xs text-[#a5adc2] group-open:hidden">
                  展开
                </span>
              </span>
            </summary>
            <div className="mt-4">
              <PersonalAgentPanel state={pa} onChange={setPa} />
            </div>
          </details>
        </section>

        {/* Privacy Section */}
        <section className="mb-6">
          <h2 className="mb-3 px-1 text-sm font-medium text-[#a5adc2]">
            隐私与安全
          </h2>
          <div className="space-y-2">
            <div className="rounded-2xl border border-white/5 bg-white/[0.03] p-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-medium text-[#F5F7FF]">
                    匿名化模式
                  </h3>
                  <p className="mt-1 text-xs text-[#a5adc2]">
                    自动隐藏姓名、地点
                  </p>
                </div>
                <button className="h-6 w-11 rounded-full bg-white/10 p-0.5">
                  <div className="h-5 w-5 rounded-full bg-[#a5adc2] transition-transform" />
                </button>
              </div>
            </div>
            <div className="rounded-2xl border border-white/5 bg-white/[0.03] p-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-medium text-[#F5F7FF]">
                    对话仅你与助手 可见
                  </h3>
                  <p className="mt-1 text-xs text-[#a5adc2]">
                    仅你与助手可见
                  </p>
                </div>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5 text-[#7DD3C0]">
                  <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
            </div>
          </div>
        </section>

        {/* Data Section */}
        <section className="mb-6">
          <h2 className="mb-3 px-1 text-sm font-medium text-[#a5adc2]">
            数据管理
          </h2>
          <div className="space-y-2">
            <button className="flex w-full items-center justify-between rounded-2xl border border-white/5 bg-white/[0.03] p-4 text-left">
              <div>
                <h3 className="text-sm font-medium text-[#F5F7FF]">
                  导出全部数据
                </h3>
                <p className="mt-1 text-xs text-[#a5adc2]">
                  下载对话与档案
                </p>
              </div>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5 text-[#a5adc2]">
                <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3" />
              </svg>
            </button>
            <button
              onClick={() => setShowConfirm("clear")}
              className="flex w-full items-center justify-between rounded-2xl border border-white/5 bg-white/[0.03] p-4 text-left"
            >
              <div>
                <h3 className="text-sm font-medium text-[#F5F7FF]">
                  一键清空数据
                </h3>
                <p className="mt-1 text-xs text-[#a5adc2]">
                  清除本地数据
                </p>
              </div>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5 text-[#f0a8a8]">
                <path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
              </svg>
            </button>
          </div>
        </section>

        {/* Account Section */}
        <section className="mb-6">
          <h2 className="mb-3 px-1 text-sm font-medium text-[#a5adc2]">
            账户
          </h2>
          <button
            onClick={() => setShowConfirm("delete")}
            className="flex w-full items-center justify-between rounded-2xl border border-red-500/20 bg-red-500/5 p-4 text-left"
          >
            <div>
              <h3 className="text-sm font-medium text-red-400">
                删除账户
              </h3>
              <p className="mt-1 text-xs text-red-400/60">
                永久删除账户和数据
              </p>
            </div>
          </button>
        </section>

        {/* Version */}
        <div className="text-center">
          <p className="text-xs text-[#a5adc2]">VIA v1.0.0</p>
        </div>
      </main>

      {/* Confirm Dialog */}
      {showConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#0d1020] p-6">
            <h3 className="text-lg font-medium text-[#F5F7FF]">
              {showConfirm === "clear" ? "确认清空数据？" : "确认删除账户？"}
            </h3>
            <p className="mt-2 text-sm text-[#a5adc2]">
              {showConfirm === "clear"
                ? "将清除本地对话和档案，不可撤销。"
                : "将永久删除账户和全部数据，不可撤销。"}
            </p>
            <div className="mt-6 flex gap-3">
              <button
                onClick={() => setShowConfirm(null)}
                className="flex-1 rounded-xl border border-white/10 bg-white/5 py-3 text-sm font-medium text-[#F5F7FF] transition-colors hover:bg-white/10"
              >
                取消
              </button>
              <button
                onClick={showConfirm === "clear" ? handleClearData : handleDeleteAccount}
                className="flex-1 rounded-xl bg-red-500/20 py-3 text-sm font-medium text-red-400 transition-colors hover:bg-red-500/30"
              >
                确认
              </button>
            </div>
          </div>
        </div>
      )}

      <PrivacyBadge />
    </div>
  );
}
