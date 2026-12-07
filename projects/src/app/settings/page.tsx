"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PrivacyBadge } from "@/components/privacy-badge";
import { PersonalAgentPanel } from "@/components/personal-agent-panel";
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
    <div className="flex min-h-screen flex-col bg-gradient-to-b from-[#0E0B1A] to-[#1A1430]">
      {/* Header */}
      <header className="sticky top-0 z-40 flex items-center gap-3 border-b border-white/5 bg-[#0E0B1A]/80 px-4 py-3 backdrop-blur-xl">
        <button
          onClick={() => router.back()}
          className="rounded-lg p-2 text-[#9C95A8] hover:text-[#F2EDE5]"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
            <path d="M19 12H5M12 19l-7-7 7-7" />
          </svg>
        </button>
        <h1 className="text-lg font-medium text-[#F2EDE5]">设置</h1>
      </header>

      <main className="flex-1 px-4 py-6">
        <section className="mb-8">
          <h2 className="mb-2 px-1 text-sm font-medium text-[#9C95A8]">
            Always-on · Personal Agent
          </h2>
          <p className="mb-3 px-1 text-xs leading-relaxed text-[#9C95A8]">
            本端仅输入/展示/收审批；权威状态在服务端。记忆与知识材料只影响方案，不产生授权。
          </p>
          <PersonalAgentPanel state={pa} onChange={setPa} />
        </section>

        {/* Privacy Section */}
        <section className="mb-6">
          <h2 className="mb-3 px-1 text-sm font-medium text-[#9C95A8]">
            隐私与安全
          </h2>
          <div className="space-y-2">
            <div className="rounded-2xl border border-white/5 bg-white/[0.03] p-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-medium text-[#F2EDE5]">
                    匿名化模式
                  </h3>
                  <p className="mt-1 text-xs text-[#9C95A8]">
                    自动将姓名、地点替换为代称
                  </p>
                </div>
                <button className="h-6 w-11 rounded-full bg-white/10 p-0.5">
                  <div className="h-5 w-5 rounded-full bg-[#9C95A8] transition-transform" />
                </button>
              </div>
            </div>
            <div className="rounded-2xl border border-white/5 bg-white/[0.03] p-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-medium text-[#F2EDE5]">
                    对话仅你与助手 可见
                  </h3>
                  <p className="mt-1 text-xs text-[#9C95A8]">
                    所有对话数据加密存储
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
          <h2 className="mb-3 px-1 text-sm font-medium text-[#9C95A8]">
            数据管理
          </h2>
          <div className="space-y-2">
            <button className="flex w-full items-center justify-between rounded-2xl border border-white/5 bg-white/[0.03] p-4 text-left">
              <div>
                <h3 className="text-sm font-medium text-[#F2EDE5]">
                  导出全部数据
                </h3>
                <p className="mt-1 text-xs text-[#9C95A8]">
                  下载你的所有对话和档案数据
                </p>
              </div>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5 text-[#9C95A8]">
                <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3" />
              </svg>
            </button>
            <button
              onClick={() => setShowConfirm("clear")}
              className="flex w-full items-center justify-between rounded-2xl border border-white/5 bg-white/[0.03] p-4 text-left"
            >
              <div>
                <h3 className="text-sm font-medium text-[#F2EDE5]">
                  一键清空数据
                </h3>
                <p className="mt-1 text-xs text-[#9C95A8]">
                  清除所有本地存储的数据
                </p>
              </div>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5 text-[#E8B57F]">
                <path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
              </svg>
            </button>
          </div>
        </section>

        {/* Account Section */}
        <section className="mb-6">
          <h2 className="mb-3 px-1 text-sm font-medium text-[#9C95A8]">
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
                永久删除你的账户和所有数据
              </p>
            </div>
          </button>
        </section>

        {/* Version */}
        <div className="text-center">
          <p className="text-xs text-[#9C95A8]">合拍AI v1.0.0</p>
        </div>
      </main>

      {/* Confirm Dialog */}
      {showConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#1A1430] p-6">
            <h3 className="text-lg font-medium text-[#F2EDE5]">
              {showConfirm === "clear" ? "确认清空数据？" : "确认删除账户？"}
            </h3>
            <p className="mt-2 text-sm text-[#9C95A8]">
              {showConfirm === "clear"
                ? "这将清除所有本地存储的数据，包括对话历史和个人档案。此操作不可撤销。"
                : "这将永久删除你的账户和所有数据，包括匹配记录和心动对话。此操作不可撤销。"}
            </p>
            <div className="mt-6 flex gap-3">
              <button
                onClick={() => setShowConfirm(null)}
                className="flex-1 rounded-xl border border-white/10 bg-white/5 py-3 text-sm font-medium text-[#F2EDE5] transition-colors hover:bg-white/10"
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
