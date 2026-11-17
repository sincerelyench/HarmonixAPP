"use client";

import { useEffect, useRef, useState } from "react";
import {
  Loader2,
  Volume2,
  Check,
  RefreshCw,
  Heart,
  Sparkles,
  Compass,
  PencilLine,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { apiPath } from "@/lib/base-path";
import { playHa2Tts, stopBrowserSpeech } from "@/lib/browser-tts";
import { speakerForUserGender } from "@/lib/tts-speaker";
import { AIAura } from "@/components/aura";
import { PrivacyBadge } from "@/components/privacy-badge";
import type { UserProfile } from "@/hooks/use-onboarding-state";

export interface SummaryProfile {
  self: {
    relationship: string;
    personality: string[];
    coreIssue: string;
    growthPoints: string[];
  };
  ideal: {
    archetype: string;
    description: string;
    appearance: string;
    education?: string;
    region?: string;
    income: string;
    personality: string;
    values: string;
  };
  /** 婚恋优先级排序（档案三支柱之一） */
  priorities?: string[];
  plan: Array<{
    title: string;
    priority: "P1" | "P2" | "P3";
    detail: string;
    source?: string;
  }>;
}

interface SummaryStepProps {
  profile: UserProfile;
  summary: SummaryProfile;
  onRestart: () => void;
  onConfirm?: () => void;
}

export function SummaryStep({ profile, summary, onRestart, onConfirm }: SummaryStepProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playingSection, setPlayingSection] = useState<"self" | "plan" | null>(null);
  const [feedback, setFeedback] = useState<"none" | "edit" | "ok">("none");
  const [editingIdeal, setEditingIdeal] = useState(false);
  const [idealOverride, setIdealOverride] = useState<{
    archetype: string;
    description: string;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      stopBrowserSpeech();
    };
  }, []);

  const playText = async (text: string, section: "self" | "plan") => {
    setPlayingSection(null);
    await playHa2Tts(text, {
      apiPath,
      audioRef,
      voice: speakerForUserGender(profile.gender),
      onPlay: () => setPlayingSection(section),
      onEnd: () => setPlayingSection(null),
      onError: () => setPlayingSection(null),
    });
  };

  const handlePlaySelf = () => {
    const t = [
      `${profile.nickname}，这是我听你讲完之后，对你的理解。`,
      `婚恋状态：${summary.self.relationship}。`,
      `性格上：${summary.self.personality.join("、")}。`,
      `核心议题是：${summary.self.coreIssue}。`,
      `可以提升的方向：${summary.self.growthPoints.join("；")}。`,
    ].join(" ");
    void playText(t, "self");
  };

  const handlePlayPlan = () => {
    const t = `给你的吸引力提升建议，按优先级排序。${summary.plan
      .map(
        (p, i) =>
          `第 ${i + 1} 项，${p.priority} 优先级：${p.title}。具体做法：${p.detail}。`
      )
      .join(" ")}`;
    void playText(t, "plan");
  };

  const finalIdeal = idealOverride
    ? { ...summary.ideal, ...idealOverride }
    : summary.ideal;

  return (
    <div className="hp-fade-in flex h-full flex-col overflow-hidden">
      {/* Header */}
      <header className="flex flex-col items-center gap-3 px-6 pt-8 pb-4 text-center">
        <AIAura size={104} state={playingSection ? "speaking" : "idle"} />
        <p className="text-[11px] uppercase tracking-[0.3em] text-muted-foreground">
          你的专属画像
        </p>
        <h2 className="font-serif text-2xl leading-tight text-foreground">
          {profile.nickname}，这是 助手眼中的你
        </h2>
      </header>

      <div className="flex-1 min-h-0 space-y-5 overflow-y-auto px-5 py-4 hp-no-scrollbar">
        {/* 我理解的你 */}
        <section className="hp-glass rounded-2xl border border-border bg-card/40 p-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <SectionIcon color="primary">
                <Heart className="h-3.5 w-3.5" />
              </SectionIcon>
              <p className="font-serif text-base text-foreground">我理解的你</p>
            </div>
            <button
              type="button"
              onClick={handlePlaySelf}
              disabled={playingSection === "self"}
              className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/10 px-2.5 py-1 text-[11px] text-primary transition-colors hover:bg-primary/15 disabled:opacity-60"
            >
              {playingSection === "self" ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Volume2 className="h-3 w-3" />
              )}
              播放描述
            </button>
          </div>
          <div className="space-y-4">
            <DataRow label="婚恋状态" value={summary.self.relationship} />
            <DataRow
              label="性格特质"
              valueNode={
                <div className="flex flex-wrap gap-1.5">
                  {summary.self.personality.map((t, i) => (
                    <span
                      key={i}
                      className="rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 text-xs text-foreground/90"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              }
            />
            <DataRow
              label="核心问题"
              valueNode={
                <p className="text-sm leading-relaxed text-foreground/90">
                  {summary.self.coreIssue}
                </p>
              }
            />
            <DataRow
              label="可提升点"
              valueNode={
                <ul className="space-y-1.5">
                  {summary.self.growthPoints.map((g, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-2 text-sm text-foreground/90"
                    >
                      <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-primary" />
                      <span>{g}</span>
                    </li>
                  ))}
                </ul>
              }
            />
          </div>
          {/* 反馈按钮 */}
          <div className="mt-4 flex gap-2 border-t border-white/5 pt-3">
            <button
              type="button"
              onClick={() => setFeedback(feedback === "edit" ? "none" : "edit")}
              className={cn(
                "inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full border text-xs transition-all",
                feedback === "edit"
                  ? "border-primary/60 bg-primary/15 text-foreground"
                  : "border-border text-muted-foreground hover:border-primary/30 hover:text-foreground"
              )}
            >
              <PencilLine className="h-3 w-3" />
              我要修改
            </button>
            <button
              type="button"
              onClick={() => {
                setFeedback(feedback === "ok" ? "none" : "ok");
                if (feedback !== "ok" && onConfirm) {
                  onConfirm();
                }
              }}
              className={cn(
                "inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full border text-xs transition-all",
                feedback === "ok"
                  ? "border-secondary/60 bg-secondary/20 text-foreground"
                  : "border-border text-muted-foreground hover:border-secondary/40 hover:text-foreground"
              )}
            >
              <Check className="h-3 w-3" />
              基本准确
            </button>
          </div>
          {feedback === "edit" && (
            <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
              提示：在后续对话里直接告诉助手「其实我不是…」「我更像是…」，
              助手会重新整理你的画像。
            </p>
          )}
          {feedback === "ok" && (
            <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
              收到，已记录为「准确」。这份画像会成为后续匹配的基础。
            </p>
          )}
        </section>

        {/* 理想画像 */}
        <section className="hp-glass rounded-2xl border border-border bg-card/40 p-5">
          <div className="mb-4 flex items-center gap-2">
            <SectionIcon color="secondary">
              <Sparkles className="h-3.5 w-3.5" />
            </SectionIcon>
            <p className="font-serif text-base text-foreground">理想画像</p>
          </div>
          {editingIdeal ? (
            <div className="space-y-2.5">
              <input
                type="text"
                value={finalIdeal.archetype}
                onChange={(e) =>
                  setIdealOverride((s) => ({
                    archetype: e.target.value,
                    description: s?.description ?? finalIdeal.description,
                  }))
                }
                placeholder="原型名称，如：温暖知心型"
                className="w-full rounded-xl border border-border bg-transparent px-3 py-2 text-sm text-foreground outline-none focus:border-primary/60"
                maxLength={20}
              />
              <textarea
                value={finalIdeal.description}
                onChange={(e) =>
                  setIdealOverride((s) => ({
                    archetype: s?.archetype ?? finalIdeal.archetype,
                    description: e.target.value,
                  }))
                }
                placeholder="整体描述"
                className="min-h-20 w-full rounded-xl border border-border bg-transparent px-3 py-2 text-sm leading-relaxed text-foreground outline-none focus:border-primary/60"
                rows={3}
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setEditingIdeal(false)}
                  className="inline-flex h-8 items-center gap-1 rounded-full bg-primary/80 px-3 text-xs text-primary-foreground"
                >
                  <Check className="h-3 w-3" />
                  保存
                </button>
              </div>
            </div>
          ) : (
            <>
              <p className="font-serif text-lg text-primary">
                {finalIdeal.archetype}
              </p>
              <p className="mt-2 text-sm leading-relaxed text-foreground/85">
                {finalIdeal.description}
              </p>
              <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                <AspectRow label="外貌" value={finalIdeal.appearance} />
                <AspectRow label="收入" value={finalIdeal.income} />
                <AspectRow label="学历" value={finalIdeal.education || "未提及"} />
                <AspectRow label="地域" value={finalIdeal.region || "未提及"} />
                <AspectRow label="性格" value={finalIdeal.personality} />
                <AspectRow label="价值观" value={finalIdeal.values} />
              </div>
              <button
                type="button"
                onClick={() => setEditingIdeal(true)}
                className="mt-4 inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground"
              >
                <PencilLine className="h-3 w-3" />
                调整我的理想对象
              </button>
            </>
          )}
        </section>

        {/* 婚恋优先级 */}
        {(summary.priorities?.length ?? 0) > 0 && (
          <section className="hp-glass rounded-2xl border border-border bg-card/40 p-5">
            <div className="mb-4 flex items-center gap-2">
              <SectionIcon color="primary">
                <Heart className="h-3.5 w-3.5" />
              </SectionIcon>
              <p className="font-serif text-base text-foreground">婚恋优先级</p>
            </div>
            <ol className="space-y-2">
              {(summary.priorities || []).map((item, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2.5 text-sm text-foreground/90"
                >
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/15 text-[11px] text-primary">
                    {i + 1}
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ol>
          </section>
        )}

        {/* 提升计划 */}
        <section className="hp-glass rounded-2xl border border-border bg-card/40 p-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <SectionIcon color="accent">
                <Compass className="h-3.5 w-3.5" />
              </SectionIcon>
              <p className="font-serif text-base text-foreground">吸引力提升计划</p>
            </div>
            <button
              type="button"
              onClick={handlePlayPlan}
              disabled={playingSection === "plan"}
              className="inline-flex items-center gap-1 rounded-full border border-accent/30 bg-accent/10 px-2.5 py-1 text-[11px] text-accent transition-colors hover:bg-accent/15 disabled:opacity-60"
            >
              {playingSection === "plan" ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Volume2 className="h-3 w-3" />
              )}
              语音播报
            </button>
          </div>
          <p className="mb-3 text-[11px] text-muted-foreground">
            来自自我短板与吸引理想对象所需特质；按优先级排序，先做优先项
          </p>
          <div className="space-y-3">
            {summary.plan.map((p, i) => (
              <div
                key={i}
                className="rounded-xl border border-white/5 bg-white/[0.02] p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5">
                    <PriorityDot p={p.priority} />
                    <div>
                      <p className="text-sm font-medium text-foreground">
                        {p.title}
                      </p>
                      <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                        {p.detail}
                      </p>
                    </div>
                  </div>
                  <PriorityChip p={p.priority} />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Footer */}
      <div className="border-t border-white/5 bg-background/80 px-5 py-4 backdrop-blur-xl">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onRestart}
            className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-full border border-border text-sm text-muted-foreground transition-colors hover:border-primary/30 hover:text-foreground"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            重新梳理
          </button>
          <button
            type="button"
            className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-full bg-primary text-sm font-medium text-primary-foreground shadow-[0_4px_24px_rgba(245,201,168,0.25)] transition-all hover:shadow-[0_8px_32px_rgba(245,201,168,0.4)]"
            onClick={() => {
              if (audioRef.current) {
                audioRef.current.pause();
                audioRef.current = null;
              }
              stopBrowserSpeech();
              setPlayingSection(null);
              alert("已保存到你的档案 ✨");
            }}
          >
            <Check className="h-3.5 w-3.5" />
            保存到我的档案
          </button>
        </div>
        <div className="mt-3 flex justify-center">
          <PrivacyBadge variant="inline" />
        </div>
      </div>
    </div>
  );
}

function SectionIcon({
  color,
  children,
}: {
  color: "primary" | "secondary" | "accent";
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex h-7 w-7 items-center justify-center rounded-full",
        color === "primary" && "bg-primary/15 text-primary",
        color === "secondary" && "bg-secondary/20 text-secondary",
        color === "accent" && "bg-accent/20 text-accent"
      )}
    >
      {children}
    </div>
  );
}

function DataRow({
  label,
  value,
  valueNode,
}: {
  label: string;
  value?: string;
  valueNode?: React.ReactNode;
}) {
  return (
    <div>
      <p className="mb-1.5 text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
        {label}
      </p>
      {valueNode ?? (
        <p className="text-sm leading-relaxed text-foreground/90">{value}</p>
      )}
    </div>
  );
}

function AspectRow({ label, value }: { label: string; value: string }) {
  const trimmed = (value || "").trim();
  if (!trimmed || ["未提及", "暂无", "无", "未知", "-", "—"].includes(trimmed)) {
    return null;
  }
  return (
    <div className="rounded-xl border border-white/5 bg-white/[0.02] p-2.5">
      <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 text-[13px] leading-relaxed text-foreground/90">
        {trimmed}
      </p>
    </div>
  );
}

function PriorityChip({ p }: { p: "P1" | "P2" | "P3" }) {
  const label = p === "P1" ? "优先" : p === "P2" ? "重要" : "参考";
  return (
    <span
      className={cn(
        "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium",
        p === "P1" && "bg-primary/20 text-primary",
        p === "P2" && "bg-secondary/30 text-secondary-foreground",
        p === "P3" && "bg-muted text-muted-foreground"
      )}
    >
      {label}
    </span>
  );
}

function PriorityDot({ p }: { p: "P1" | "P2" | "P3" }) {
  const color =
    p === "P1"
      ? "bg-primary"
      : p === "P2"
        ? "bg-secondary"
        : "bg-muted-foreground";
  return <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", color)} />;
}
