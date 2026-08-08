"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { BottomNav } from "@/components/bottom-nav";
import { PrivacyBadge } from "@/components/privacy-badge";
import { useAuth } from "@/lib/auth-context";
import { apiPath } from "@/lib/base-path";

interface CrushItem {
  id: string;
  match_id: string;
  status: string;
  candidate?: {
    id: string;
    nickname: string;
    age: number;
    bio: string;
  };
  created_at: string;
}

// AI Tools as per PRD
const AI_TOOLS = [
  {
    id: "love-butler",
    name: "恋爱全案管家",
    desc: "约会方案策划",
    icon: "💼",
    color: "from-[--accent-warm]/20 to-[--accent-warm]/5",
  },
  {
    id: "emotional-safe",
    name: "情感资产保险箱",
    desc: "TA的偏好记忆库",
    icon: "💝",
    color: "from-[--accent-purple]/20 to-[--accent-purple]/5",
  },
  {
    id: "tactical-first-aid",
    name: "战术急救包",
    desc: "化解尴尬时刻",
    icon: "🚑",
    color: "from-[--accent-cyan]/20 to-[--accent-cyan]/5",
  },
];

export default function CrushPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [crushes, setCrushes] = useState<CrushItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusMood, setStatusMood] = useState("Feeling hopeful");

  useEffect(() => {
    if (!user) return;
    fetch(apiPath(`/api/crush?userId=${user.id}`))
      .then((res) => res.json())
      .then((data) => {
        setCrushes(data.crushes || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [user]);

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center bg-[--bg-deep]">
        <div className="text-[--text-muted]">加载中...</div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col bg-[--bg-deep]">
      {/* Header */}
      <header className="px-6 pt-12 pb-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-serif text-2xl font-medium text-[--text-main]">
              心动
            </h1>
            <p className="mt-1 text-sm text-[--text-muted]">
              双方确认后的私人空间
            </p>
          </div>
          <button
            onClick={() => router.push("/crush/settings")}
            className="rounded-full bg-white/5 p-2 text-[--text-muted] hover:bg-white/10"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </button>
        </div>
      </header>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-6 pb-24">
        {/* Status Update Card */}
        <div className="mb-6 rounded-2xl border border-white/5 bg-white/[0.02] p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[--text-muted]">Today&apos;s Vibe</span>
            <button className="text-xs text-[--accent-warm] hover:underline">
              Edit
            </button>
          </div>
          <p className="mt-2 font-serif text-base text-[--text-main]">
            {statusMood}
          </p>
        </div>

        {/* Crush List */}
        {crushes.length === 0 ? (
          <div className="flex h-40 flex-col items-center justify-center text-[--text-muted]">
            <p>还没有心动的人</p>
            <button
              onClick={() => router.push("/match")}
              className="mt-3 text-sm text-[--accent-warm] hover:underline"
            >
              去合拍看看
            </button>
          </div>
        ) : (
          <>
            <h2 className="mb-3 text-sm font-medium text-[--text-muted]">
              心动列表
            </h2>
            <div className="space-y-3">
              {crushes.map((crush) => (
                <div
                  key={crush.id}
                  onClick={() => router.push(`/crush/${crush.id}`)}
                  className="group flex cursor-pointer items-center gap-4 rounded-2xl border border-white/5 bg-white/[0.02] p-4 transition-all hover:border-white/10 hover:bg-white/[0.04]"
                >
                  {/* Avatar */}
                  <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[--accent-warm]/20 to-[--accent-purple]/20 text-lg font-medium text-[--accent-warm]">
                    {crush.candidate?.nickname?.charAt(0) || "?"}
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="font-serif text-base text-[--text-main]">
                        {crush.candidate?.nickname || "未知"}
                      </h3>
                      <span className="text-xs text-[--text-muted]">
                        {crush.candidate?.age}岁
                      </span>
                    </div>
                    <p className="mt-0.5 text-sm text-[--text-muted] truncate">
                      {crush.status === "mutual" ? "双向心动" : "等待回应"}
                    </p>
                  </div>

                  {/* Arrow */}
                  <div className="text-[--text-muted]">→</div>
                </div>
              ))}
            </div>

            {/* AI Tools Dock */}
            <h2 className="mt-8 mb-3 text-sm font-medium text-[--text-muted]">
              AI 工具箱
            </h2>
            <div className="space-y-3">
              {AI_TOOLS.map((tool) => (
                <div
                  key={tool.id}
                  onClick={() => router.push(`/crush/tools/${tool.id}`)}
                  className={`group flex cursor-pointer items-center gap-4 rounded-2xl border border-white/5 bg-gradient-to-r ${tool.color} p-4 transition-all hover:border-white/10`}
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-xl">
                    {tool.icon}
                  </div>
                  <div className="flex-1">
                    <h3 className="font-serif text-base text-[--text-main]">
                      {tool.name}
                    </h3>
                    <p className="text-xs text-[--text-muted]">{tool.desc}</p>
                  </div>
                  <div className="text-[--text-muted]">→</div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      <PrivacyBadge />
      <BottomNav />
    </div>
  );
}
