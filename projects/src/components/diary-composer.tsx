"use client";

import { useState } from "react";
import { DIARY_MOODS, type DiaryMood } from "@/lib/diary-format";

export type DiaryComposerSubmit = {
  text: string;
};

type Props = {
  onSubmit: (entry: DiaryComposerSubmit) => void;
  disabled?: boolean;
};

/** 随手记今天：一个输入框，开心或不开心都可以写一点。 */
export function DiaryComposer({ onSubmit, disabled }: Props) {
  const [mood, setMood] = useState<DiaryMood>("casual");
  const [draft, setDraft] = useState("");
  const current = DIARY_MOODS.find((item) => item.id === mood) ?? DIARY_MOODS[2];

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    onSubmit({ text });
    setDraft("");
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-2">
      <p className="text-[11px] text-[#a5adc2]">随手记一下今天</p>
      <div className="flex flex-wrap gap-2">
        {DIARY_MOODS.map((item) => (
          <button
            key={item.id}
            type="button"
            disabled={disabled}
            onClick={() => setMood(item.id)}
            className={`rounded-full px-3 py-1 text-[12px] transition-colors disabled:opacity-40 ${
              mood === item.id
                ? "bg-[#B5A8F7]/15 text-[#B5A8F7]"
                : "bg-white/[0.06] text-[#a5adc2] hover:bg-white/[0.1]"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>
      <textarea
        className="h-20 w-full resize-none rounded-xl bg-white/[0.06] px-3 py-2 text-sm text-[#F5F7FF] outline-none placeholder:text-[#6B6578] focus:ring-1 focus:ring-[#B5A8F7]/50"
        placeholder={current.placeholder}
        value={draft}
        maxLength={2000}
        onChange={(e) => setDraft(e.target.value)}
        disabled={disabled}
      />
      <button
        type="submit"
        disabled={disabled || !draft.trim()}
        className="w-full rounded-full bg-[#B5A8F7] py-2.5 text-sm font-medium text-[#080b16] disabled:opacity-40"
      >
        记下来
      </button>
    </form>
  );
}
