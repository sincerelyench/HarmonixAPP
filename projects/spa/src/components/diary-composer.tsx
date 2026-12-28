"use client";

import { useState } from "react";
import { DIARY_MOODS, type DiaryMood } from "@/lib/diary-format";

export type DiaryComposerSubmit = {
  text: string;
  mood: DiaryMood;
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
    onSubmit({ text, mood });
    setDraft("");
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="shrink-0 space-y-2 border-t border-[var(--border)] bg-black/25 px-3 pt-2"
    >
      <p className="text-xs text-[var(--muted-foreground)]">随手记一下今天</p>
      <div className="flex flex-wrap gap-2">
        {DIARY_MOODS.map((item) => (
          <button
            key={item.id}
            type="button"
            disabled={disabled}
            onClick={() => setMood(item.id)}
            className={`rounded-full px-3 py-1 text-xs transition-colors disabled:opacity-40 ${
              mood === item.id
                ? "bg-[var(--accent)]/15 text-[var(--accent)]"
                : "bg-white/[0.06] text-[var(--muted-foreground)] hover:bg-white/[0.1]"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>
      <textarea
        className="h-20 w-full resize-none rounded-xl border border-[var(--border)] bg-black/30 px-3 py-2 text-sm outline-none focus:border-[var(--ring)]"
        placeholder={current.placeholder}
        value={draft}
        maxLength={2000}
        onChange={(e) => setDraft(e.target.value)}
        disabled={disabled}
      />
      <div
        className="pb-2"
        style={{ paddingBottom: "calc(0.5rem + env(safe-area-inset-bottom))" }}
      >
        <button
          type="submit"
          disabled={disabled || !draft.trim()}
          className="w-full rounded-xl bg-[var(--accent)] py-2.5 text-sm font-medium text-[var(--accent-foreground)] disabled:opacity-45"
        >
          记下来
        </button>
      </div>
    </form>
  );
}
