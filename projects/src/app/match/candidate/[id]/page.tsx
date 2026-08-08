"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { apiPath } from "@/lib/base-path";

interface Candidate {
  id: string;
  nickname: string;
  age: number;
  gender: string;
  bio: string;
  profile: {
    appearance?: string;
    income?: string;
    personality?: string;
    values?: string;
    interests?: string[];
  };
}

export default function CandidateDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { user } = useAuth();
  const [candidate, setCandidate] = useState<Candidate | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(apiPath("/api/match/candidates"))
      .then((res) => res.json())
      .then((data) => {
        const found = (data.candidates || []).find(
          (c: Candidate) => c.id === params.id
        );
        setCandidate(found || null);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [params.id]);

  const handleInterested = async () => {
    if (!candidate || !user) return;
    await fetch(apiPath("/api/crush"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId: user.id,
        candidateId: candidate.id,
        action: "interested",
      }),
    });
    router.push("/match");
  };

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center bg-[--bg-deep]">
        <div className="text-[--text-muted]">加载中...</div>
      </div>
    );
  }

  if (!candidate) {
    return (
      <div className="flex h-full items-center justify-center bg-[--bg-deep]">
        <div className="text-[--text-muted]">候选人不存在</div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col bg-[--bg-deep]">
      {/* Header */}
      <header className="flex items-center gap-3 px-6 pt-12 pb-4">
        <button
          onClick={() => router.back()}
          className="flex h-8 w-8 items-center justify-center rounded-full bg-white/5 text-[--text-main] transition-all hover:bg-white/10"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <h1 className="font-serif text-xl font-medium text-[--text-main]">
          {candidate.nickname}
        </h1>
      </header>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-6 pb-24">
        {/* Avatar & Basic Info */}
        <div className="mb-6 flex items-center gap-4">
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-[--accent-warm]/20 to-[--accent-purple]/20 text-2xl font-medium text-[--accent-warm]">
            {candidate.nickname.charAt(0)}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-serif text-2xl text-[--text-main]">
                {candidate.nickname}
              </h2>
              <span className="text-[--text-muted]">{candidate.age}岁</span>
            </div>
            <p className="mt-1 text-sm text-[--text-muted]">{candidate.bio}</p>
          </div>
        </div>

        {/* Profile Sections */}
        <div className="space-y-4">
          {candidate.profile.appearance && (
            <div className="rounded-2xl border border-white/5 bg-white/[0.02] p-4">
              <h3 className="mb-2 text-sm font-medium text-[--accent-warm]">
                外在印象
              </h3>
              <p className="text-sm leading-relaxed text-[--text-main]">
                {candidate.profile.appearance}
              </p>
            </div>
          )}

          {candidate.profile.personality && (
            <div className="rounded-2xl border border-white/5 bg-white/[0.02] p-4">
              <h3 className="mb-2 text-sm font-medium text-[--accent-warm]">
                性格特质
              </h3>
              <p className="text-sm leading-relaxed text-[--text-main]">
                {candidate.profile.personality}
              </p>
            </div>
          )}

          {candidate.profile.income && (
            <div className="rounded-2xl border border-white/5 bg-white/[0.02] p-4">
              <h3 className="mb-2 text-sm font-medium text-[--accent-warm]">
                职业收入
              </h3>
              <p className="text-sm leading-relaxed text-[--text-main]">
                {candidate.profile.income}
              </p>
            </div>
          )}

          {candidate.profile.values && (
            <div className="rounded-2xl border border-white/5 bg-white/[0.02] p-4">
              <h3 className="mb-2 text-sm font-medium text-[--accent-warm]">
                价值观
              </h3>
              <p className="text-sm leading-relaxed text-[--text-main]">
                {candidate.profile.values}
              </p>
            </div>
          )}

          {candidate.profile.interests && candidate.profile.interests.length > 0 && (
            <div className="rounded-2xl border border-white/5 bg-white/[0.02] p-4">
              <h3 className="mb-2 text-sm font-medium text-[--accent-warm]">
                兴趣爱好
              </h3>
              <div className="flex flex-wrap gap-2">
                {candidate.profile.interests.map((interest) => (
                  <span
                    key={interest}
                    className="rounded-full bg-white/5 px-3 py-1 text-sm text-[--text-main]"
                  >
                    {interest}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Action Bar */}
      <div className="fixed bottom-0 left-0 right-0 border-t border-white/5 bg-[--bg-deep]/80 px-6 py-4 backdrop-blur-xl">
        <div className="flex gap-3">
          <button
            onClick={() => router.back()}
            className="flex-1 rounded-xl border border-white/10 py-3 text-[--text-main] transition-all hover:border-white/20 hover:bg-white/5"
          >
            再看看
          </button>
          <button
            onClick={handleInterested}
            className="flex-1 rounded-xl bg-gradient-to-r from-[--accent-warm] to-[--accent-warm]/80 py-3 font-medium text-[--bg-deep] transition-all hover:opacity-90"
          >
            表达心动
          </button>
        </div>
      </div>
    </div>
  );
}
