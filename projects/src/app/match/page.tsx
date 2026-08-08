"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { BottomNav } from "@/components/bottom-nav";
import { PrivacyBadge } from "@/components/privacy-badge";
import { useAuth } from "@/lib/auth-context";
import { apiPath } from "@/lib/base-path";
import { cn } from "@/lib/utils";
import { SlidersHorizontal, Grid3X3, List, X } from "lucide-react";

interface MatchCandidate {
  id: string;
  nickname: string;
  age: number;
  gender: string;
  bio: string;
  occupation?: string;
  city?: string;
  distance?: string;
  matchScore: number;
  compatibility: {
    attachment: number;
    extroversion: number;
    communication: number;
  };
  profile: {
    appearance?: string;
    income?: string;
    personality?: string;
    values?: string;
    interests?: string[];
  };
}

interface MatchFilters {
  ageRange: [number, number];
  heightRange: [number, number];
  education: string[];
  incomeRange: [number, number];
  distance: number; // km, 0 = unlimited
  maritalStatus: string[];
  hasChildren: boolean | null;
}

const DEFAULT_FILTERS: MatchFilters = {
  ageRange: [22, 45],
  heightRange: [150, 200],
  education: [],
  incomeRange: [0, 100],
  distance: 0,
  maritalStatus: [],
  hasChildren: null,
};

export default function MatchPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [candidates, setCandidates] = useState<MatchCandidate[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"list" | "card">("list");
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState<MatchFilters>(DEFAULT_FILTERS);

  useEffect(() => {
    fetch(apiPath("/api/match/candidates"))
      .then((res) => res.json())
      .then((data) => {
        // Add mock compatibility scores
        const withScores = (data.candidates || []).map((c: MatchCandidate) => ({
          ...c,
          matchScore: Math.floor(Math.random() * 30) + 70, // 70-99
          compatibility: {
            attachment: Math.random() * 0.5 + 0.5,
            extroversion: Math.random() * 0.5 + 0.5,
            communication: Math.random() * 0.5 + 0.5,
          },
        }));
        setCandidates(withScores);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const handleInterested = async (candidateId: string) => {
    if (!user) return;
    await fetch(apiPath("/api/crush"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: user.id, candidateId, action: "interested" }),
    });
  };

  const filteredCandidates = candidates.filter((c) => {
    if (c.age < filters.ageRange[0] || c.age > filters.ageRange[1]) return false;
    return true;
  });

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
              合拍
            </h1>
            <p className="mt-1 text-sm text-[--text-muted]">
              基于你的认知画像，为你精选
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setViewMode(viewMode === "list" ? "card" : "list")}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/5 text-[--text-muted] transition-all hover:bg-white/10 hover:text-[--text-main]"
            >
              {viewMode === "list" ? <Grid3X3 className="h-4 w-4" /> : <List className="h-4 w-4" />}
            </button>
            <button
              onClick={() => setShowFilters(true)}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/5 text-[--text-muted] transition-all hover:bg-white/10 hover:text-[--text-main]"
            >
              <SlidersHorizontal className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Candidate List */}
      <div className="flex-1 overflow-y-auto px-6 pb-24">
        {viewMode === "list" ? (
          <div className="space-y-4">
            {filteredCandidates.map((candidate) => (
              <ListCard
                key={candidate.id}
                candidate={candidate}
                onViewDetail={() => router.push(`/match/candidate/${candidate.id}`)}
                onInterested={() => handleInterested(candidate.id)}
              />
            ))}
          </div>
        ) : (
          <div className="space-y-4">
            {filteredCandidates.map((candidate) => (
              <CardView
                key={candidate.id}
                candidate={candidate}
                onViewDetail={() => router.push(`/match/candidate/${candidate.id}`)}
                onInterested={() => handleInterested(candidate.id)}
              />
            ))}
          </div>
        )}

        {filteredCandidates.length === 0 && (
          <div className="flex h-40 items-center justify-center text-[--text-muted]">
            暂无符合条件的推荐
          </div>
        )}
      </div>

      {/* Privacy Badge */}
      <div className="fixed bottom-20 left-0 right-0 flex justify-center pointer-events-none">
        <PrivacyBadge />
      </div>

      {/* Bottom Nav */}
      <BottomNav />

      {/* Filters Panel */}
      {showFilters && (
        <FiltersPanel
          filters={filters}
          onFiltersChange={setFilters}
          onClose={() => setShowFilters(false)}
        />
      )}
    </div>
  );
}

function ListCard({
  candidate,
  onViewDetail,
  onInterested,
}: {
  candidate: MatchCandidate;
  onViewDetail: () => void;
  onInterested: () => void;
}) {
  return (
    <div className="group relative overflow-hidden rounded-2xl border border-white/5 bg-white/[0.02] p-5 backdrop-blur-sm transition-all hover:border-white/10 hover:bg-white/[0.04]">
      <div className="flex items-start gap-4">
        {/* Avatar with Match Score */}
        <div className="relative flex-shrink-0">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-[--accent-warm]/20 to-[--accent-purple]/20 text-lg font-medium text-[--accent-warm]">
            {candidate.nickname.charAt(0)}
          </div>
          <div className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-[--accent-green] text-[10px] font-bold text-[--bg-deep]">
            {candidate.matchScore}
          </div>
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="font-serif text-lg text-[--text-main]">
              {candidate.nickname}
            </h3>
            <span className="text-sm text-[--text-muted]">
              {candidate.age}岁
            </span>
          </div>
          <p className="mt-1 text-sm text-[--text-muted] line-clamp-2">
            {candidate.bio}
          </p>

          {/* Compatibility */}
          <div className="mt-2 flex items-center gap-3 text-[10px] text-[--text-muted]">
            <span>依恋 {(candidate.compatibility.attachment * 100).toFixed(0)}%</span>
            <span>外向 {(candidate.compatibility.extroversion * 100).toFixed(0)}%</span>
            <span>沟通 {(candidate.compatibility.communication * 100).toFixed(0)}%</span>
          </div>

          {/* Interests */}
          {candidate.profile.interests && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {candidate.profile.interests.slice(0, 4).map((interest) => (
                <span
                  key={interest}
                  className="rounded-full bg-white/5 px-2.5 py-0.5 text-xs text-[--text-muted]"
                >
                  {interest}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="mt-4 flex items-center gap-3">
        <button
          onClick={onViewDetail}
          className="flex-1 rounded-xl border border-white/10 py-2.5 text-sm text-[--text-main] transition-all hover:border-white/20 hover:bg-white/5"
        >
          查看详情
        </button>
        <button
          onClick={onInterested}
          className="flex-1 rounded-xl bg-gradient-to-r from-[--accent-warm] to-[--accent-warm]/80 py-2.5 text-sm font-medium text-[--bg-deep] transition-all hover:opacity-90"
        >
          心动
        </button>
      </div>
    </div>
  );
}

function CardView({
  candidate,
  onViewDetail,
  onInterested,
}: {
  candidate: MatchCandidate;
  onViewDetail: () => void;
  onInterested: () => void;
}) {
  return (
    <div className="group relative overflow-hidden rounded-2xl border border-white/5 bg-gradient-to-br from-white/[0.03] to-white/[0.01] p-6 backdrop-blur-sm transition-all hover:border-white/10">
      {/* Match Score Badge */}
      <div className="absolute right-4 top-4 flex items-center gap-1 rounded-full bg-[--accent-green]/20 px-2.5 py-1 text-xs font-medium text-[--accent-green]">
        <span>{candidate.matchScore}%</span>
        <span className="text-[10px]">Match</span>
      </div>

      {/* Avatar */}
      <div className="mb-4 flex justify-center">
        <div className="flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-[--accent-warm]/30 to-[--accent-purple]/30 text-2xl font-medium text-[--accent-warm]">
          {candidate.nickname.charAt(0)}
        </div>
      </div>

      {/* Info */}
      <div className="text-center">
        <h3 className="font-serif text-xl text-[--text-main]">
          {candidate.nickname}
        </h3>
        <p className="mt-1 text-sm text-[--text-muted]">
          {candidate.age}岁
        </p>
        <p className="mt-3 text-sm leading-relaxed text-[--text-muted] line-clamp-3">
          {candidate.bio}
        </p>
      </div>

      {/* Compatibility Bars */}
      <div className="mt-4 space-y-2">
        <CompatibilityBar label="依恋" value={candidate.compatibility.attachment} />
        <CompatibilityBar label="外向" value={candidate.compatibility.extroversion} />
        <CompatibilityBar label="沟通" value={candidate.compatibility.communication} />
      </div>

      {/* Interests */}
      {candidate.profile.interests && (
        <div className="mt-4 flex flex-wrap justify-center gap-1.5">
          {candidate.profile.interests.slice(0, 3).map((interest) => (
            <span
              key={interest}
              className="rounded-full bg-white/5 px-2.5 py-0.5 text-xs text-[--text-muted]"
            >
              {interest}
            </span>
          ))}
        </div>
      )}

      {/* Actions */}
      <div className="mt-5 flex items-center gap-3">
        <button
          onClick={onViewDetail}
          className="flex-1 rounded-xl border border-white/10 py-2.5 text-sm text-[--text-main] transition-all hover:border-white/20 hover:bg-white/5"
        >
          查看详情
        </button>
        <button
          onClick={onInterested}
          className="flex-1 rounded-xl bg-gradient-to-r from-[--accent-warm] to-[--accent-warm]/80 py-2.5 text-sm font-medium text-[--bg-deep] transition-all hover:opacity-90"
        >
          心动
        </button>
      </div>
    </div>
  );
}

function CompatibilityBar({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-8 text-[10px] text-[--text-muted]">{label}</span>
      <div className="flex-1 h-1.5 overflow-hidden rounded-full bg-white/5">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[--accent-warm] to-[--accent-purple] transition-all duration-500"
          style={{ width: `${value * 100}%` }}
        />
      </div>
      <span className="w-8 text-right text-[10px] text-[--text-muted]">
        {(value * 100).toFixed(0)}%
      </span>
    </div>
  );
}

function FiltersPanel({
  filters,
  onFiltersChange,
  onClose,
}: {
  filters: MatchFilters;
  onFiltersChange: (filters: MatchFilters) => void;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-t-3xl border-t border-white/10 bg-[--bg-deep] p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-medium text-[--text-main]">匹配偏好</h2>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/5 text-[--text-muted] hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[60vh] space-y-5 overflow-y-auto">
          {/* Age Range */}
          <div>
            <label className="mb-2 block text-sm text-[--text-main]">年龄范围</label>
            <div className="flex items-center gap-3">
              <input
                type="number"
                value={filters.ageRange[0]}
                onChange={(e) =>
                  onFiltersChange({
                    ...filters,
                    ageRange: [parseInt(e.target.value) || 18, filters.ageRange[1]],
                  })
                }
                className="w-20 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-[--text-main]"
              />
              <span className="text-[--text-muted]">-</span>
              <input
                type="number"
                value={filters.ageRange[1]}
                onChange={(e) =>
                  onFiltersChange({
                    ...filters,
                    ageRange: [filters.ageRange[0], parseInt(e.target.value) || 50],
                  })
                }
                className="w-20 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-[--text-main]"
              />
            </div>
          </div>

          {/* Distance */}
          <div>
            <label className="mb-2 block text-sm text-[--text-main]">距离</label>
            <select
              value={filters.distance}
              onChange={(e) =>
                onFiltersChange({ ...filters, distance: parseInt(e.target.value) })
              }
              className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-[--text-main]"
            >
              <option value={0}>不限</option>
              <option value={5}>5km内</option>
              <option value={10}>10km内</option>
              <option value={30}>30km内</option>
              <option value={50}>50km内</option>
            </select>
          </div>

          {/* Marital Status */}
          <div>
            <label className="mb-2 block text-sm text-[--text-main]">婚姻状况</label>
            <div className="flex flex-wrap gap-2">
              {["未婚", "离异", "不限"].map((status) => (
                <button
                  key={status}
                  onClick={() => {
                    const newStatus = status === "不限" ? [] : [status];
                    onFiltersChange({ ...filters, maritalStatus: newStatus });
                  }}
                  className={cn(
                    "rounded-full px-3 py-1.5 text-sm transition-all",
                    filters.maritalStatus.includes(status) || (status === "不限" && filters.maritalStatus.length === 0)
                      ? "bg-[--accent-warm] text-[--bg-deep]"
                      : "bg-white/5 text-[--text-muted] hover:bg-white/10"
                  )}
                >
                  {status}
                </button>
              ))}
            </div>
          </div>

          {/* Has Children */}
          <div>
            <label className="mb-2 block text-sm text-[--text-main]">是否有孩子</label>
            <div className="flex flex-wrap gap-2">
              {[
                { label: "不限", value: null },
                { label: "无孩子", value: false },
                { label: "有孩子", value: true },
              ].map((option) => (
                <button
                  key={option.label}
                  onClick={() => onFiltersChange({ ...filters, hasChildren: option.value })}
                  className={cn(
                    "rounded-full px-3 py-1.5 text-sm transition-all",
                    filters.hasChildren === option.value
                      ? "bg-[--accent-warm] text-[--bg-deep]"
                      : "bg-white/5 text-[--text-muted] hover:bg-white/10"
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <button
          onClick={onClose}
          className="mt-5 w-full rounded-xl bg-gradient-to-r from-[--accent-warm] to-[--accent-warm]/80 py-3 text-sm font-medium text-[--bg-deep] transition-all hover:opacity-90"
        >
          完成
        </button>
      </div>
    </div>
  );
}
