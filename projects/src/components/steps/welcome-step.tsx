"use client";

import { useState } from "react";
import { ArrowRight, ShieldCheck, Heart, Sparkles } from "lucide-react";
import { AIAura } from "@/components/aura";
import { PrivacyBadge } from "@/components/privacy-badge";
import { ARCHIVE_DIMENSIONS } from "@/lib/ai-tab";

interface WelcomeStepProps {
  onNext: () => void;
}

export function WelcomeStep({ onNext }: WelcomeStepProps) {
  const [hovering, setHovering] = useState(false);
  return (
    <div className="hp-fade-in flex h-full min-h-0 flex-col">
      {/* Scrollable intro — outer shell is overflow-hidden + fixed vv height */}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pt-8 pb-4 hp-scroll-touch hp-no-scrollbar">
        <div className="flex flex-col items-center gap-6">
          <AIAura size={160} state={hovering ? "speaking" : "idle"} />
          <div className="text-center">
            <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">
              合拍实验室
            </p>
            <h1 className="mt-3 px-2 font-serif text-[24px] leading-tight text-foreground">
              我是你的 <span className="hp-text-gradient">婚恋咨询师</span>
            </h1>
            <p className="mt-4 max-w-sm text-[14px] leading-[1.85] text-muted-foreground">
              接下来，我想先认真听你讲讲。
              <br />
              <span className="text-foreground/85">
                你的故事 · 你的需求 · 你想找什么样的人
              </span>
              <br />
              然后，我们一起梳理清楚再出发。
            </p>
          </div>
        </div>

        <div className="mx-auto mt-6 w-full max-w-sm rounded-2xl border border-white/5 bg-white/[0.02] p-5">
          <p className="text-[12px] font-medium text-foreground/90">我们会了解这六个方面</p>
          <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
            用来帮你看清真实需求，让后续匹配更贴近你；不会催促、不会打分排名。
          </p>
          <ul className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5">
            {ARCHIVE_DIMENSIONS.map((d) => (
              <li key={d.key} className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <span className="text-muted-foreground/50">○</span>
                {d.label}
              </li>
            ))}
          </ul>
        </div>

        <div className="mx-auto mt-3.5 flex w-full max-w-sm flex-col gap-3.5 rounded-2xl border border-white/5 bg-white/[0.02] p-5">
          <p className="text-[11px] uppercase tracking-[0.25em] text-muted-foreground/80">
            我会陪你做的事
          </p>
          <ValueItem
            icon={<Sparkles className="h-3.5 w-3.5" />}
            text="梳理婚恋需求，帮你看清自己真正想要什么"
          />
          <ValueItem
            icon={<Heart className="h-3.5 w-3.5" />}
            text="提升在亲密关系中的吸引力与表达能力"
          />
          <p className="mt-1 text-[11px] uppercase tracking-[0.25em] text-muted-foreground/80">
            我不会做的事
          </p>
          <ValueItem
            icon={<ShieldCheck className="h-3.5 w-3.5" />}
            text="不会用刺激的话术催你，也不会泄露你的任何信息"
          />
        </div>
      </div>

      {/* Sticky CTA — always above the fold; never rely on page scroll past overflow-hidden */}
      <div
        className="shrink-0 border-t border-white/5 bg-[#0E0B1A]/95 px-6 pt-3 backdrop-blur-sm"
        style={{
          paddingBottom: "calc(0.75rem + env(safe-area-inset-bottom, 0px))",
        }}
      >
        <button
          type="button"
          onClick={onNext}
          onMouseEnter={() => setHovering(true)}
          onMouseLeave={() => setHovering(false)}
          className="group inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-primary font-medium text-primary-foreground shadow-[0_4px_24px_rgba(245,201,168,0.25)] transition-all duration-300 hover:shadow-[0_8px_32px_rgba(245,201,168,0.4)]"
        >
          开始了解我
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
        </button>
        <div className="mt-2.5 flex justify-center">
          <PrivacyBadge variant="inline" />
        </div>
      </div>
    </div>
  );
}

function ValueItem({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <div className="flex items-start gap-2.5 text-left text-xs text-muted-foreground">
      <div className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
        {icon}
      </div>
      <span className="leading-relaxed">{text}</span>
    </div>
  );
}
