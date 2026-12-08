"use client";

import { useState } from "react";
import {
  DIARY_STRUCTURED_FIELDS,
  type DiaryFieldId,
  type DiaryFields,
} from "@/lib/diary-format";

export type DiaryComposerSubmit = {
  fields: DiaryFields;
};

type Props = {
  onSubmit: (entry: DiaryComposerSubmit) => void;
  disabled?: boolean;
};

export function DiaryComposer({ onSubmit, disabled }: Props) {
  const [step, setStep] = useState(0);
  const [fields, setFields] = useState<DiaryFields>({});
  const [draft, setDraft] = useState("");

  const total = DIARY_STRUCTURED_FIELDS.length;
  const current = DIARY_STRUCTURED_FIELDS[step];
  const isLast = step >= total - 1;

  function commitAnswer(value: string, advance: boolean) {
    if (!current) return;
    const trimmed = value.trim();
    const nextFields: DiaryFields = { ...fields };
    if (trimmed) nextFields[current.id as DiaryFieldId] = trimmed;
    else delete nextFields[current.id as DiaryFieldId];
    setFields(nextFields);
    setDraft("");

    if (!advance) return;

    if (isLast) {
      const hasAny = Object.values(nextFields).some((v) => (v || "").trim());
      if (!hasAny) return;
      onSubmit({ fields: nextFields });
      setStep(0);
      setFields({});
      return;
    }
    setStep((s) => s + 1);
  }

  function handleNext(e: React.FormEvent) {
    e.preventDefault();
    commitAnswer(draft, true);
  }

  function handleSkip() {
    commitAnswer("", true);
  }

  return (
    <form
      onSubmit={handleNext}
      className="shrink-0 border-t border-[var(--border)] bg-black/25 px-3 pt-2"
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-xs text-[var(--muted-foreground)]">
          记录一天 · 结构化 {step + 1}/{total}
        </p>
        <button
          type="button"
          className="text-xs text-[var(--muted-foreground)] disabled:opacity-40"
          disabled={disabled || isLast}
          onClick={handleSkip}
        >
          跳过此题
        </button>
      </div>
      <p className="mb-1.5 text-sm font-medium text-[var(--foreground)]">
        {current?.name}
      </p>
      <p className="mb-2 text-xs leading-relaxed text-[var(--muted-foreground)]">
        {current?.question}
      </p>
      <textarea
        className="mb-2 h-20 w-full resize-none rounded-xl border border-[var(--border)] bg-black/30 px-3 py-2 text-sm outline-none focus:border-[var(--ring)]"
        placeholder="写一点就好…"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        disabled={disabled}
      />
      <div
        className="pb-2"
        style={{ paddingBottom: "calc(0.5rem + env(safe-area-inset-bottom))" }}
      >
        <button
          type="submit"
          disabled={
            disabled ||
            (isLast &&
              !draft.trim() &&
              !Object.values(fields).some((v) => (v || "").trim()))
          }
          className="w-full rounded-xl bg-[var(--accent)] py-2.5 text-sm font-medium text-[var(--accent-foreground)] disabled:opacity-45"
        >
          {isLast ? "完成结构化，进入自由聊" : "下一题"}
        </button>
      </div>
    </form>
  );
}
