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

/** Sequential riji-style questions before free companion chat. */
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
    <form onSubmit={handleNext} className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] text-[#9C95A8]">
          记录一天 · 结构化 {step + 1}/{total}
        </p>
        <button
          type="button"
          className="text-[11px] text-[#9C95A8] disabled:opacity-40"
          disabled={disabled || isLast}
          onClick={handleSkip}
        >
          跳过此题
        </button>
      </div>
      <p className="text-[13px] font-medium text-[#F2EDE5]">{current?.name}</p>
      <p className="text-[11px] leading-relaxed text-[#9C95A8]">{current?.question}</p>
      <textarea
        className="h-20 w-full resize-none rounded-xl bg-white/[0.06] px-3 py-2 text-sm text-[#F2EDE5] outline-none placeholder:text-[#6B6578] focus:ring-1 focus:ring-[#F5C9A8]/50"
        placeholder="写一点就好…"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        disabled={disabled}
      />
      <button
        type="submit"
        disabled={
          disabled ||
          (isLast &&
            !draft.trim() &&
            !Object.values(fields).some((v) => (v || "").trim()))
        }
        className="w-full rounded-full bg-[#F5C9A8] py-2.5 text-sm font-medium text-[#0E0B1A] disabled:opacity-40"
      >
        {isLast ? "完成结构化，进入自由聊" : "下一题"}
      </button>
    </form>
  );
}
