"use client";

import { useState } from "react";
import type { DiaryEntry } from "@/lib/harmonix-api";

type Props = {
  onSubmit: (entry: Omit<DiaryEntry, "id" | "createdAt">) => void;
  disabled?: boolean;
};

export function DiaryComposer({ onSubmit, disabled }: Props) {
  const [whatHappened, setWhatHappened] = useState("");
  const [pressure, setPressure] = useState("");
  const [needs, setNeeds] = useState("");
  const [gratitude, setGratitude] = useState("");
  const [did, setDid] = useState("");
  const [todo, setTodo] = useState("");
  const [open, setOpen] = useState(false);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!whatHappened.trim()) return;
    onSubmit({
      whatHappened: whatHappened.trim(),
      pressure: pressure.trim() || undefined,
      needs: needs.trim() || undefined,
      gratitude: gratitude.trim() || undefined,
      did: did.trim() || undefined,
      todo: todo.trim() || undefined,
    });
    setWhatHappened("");
    setPressure("");
    setNeeds("");
    setGratitude("");
    setDid("");
    setTodo("");
    setOpen(false);
  }

  return (
    <form onSubmit={handleSubmit} className="shrink-0 border-t border-[var(--border)] bg-black/25 px-3 pt-2">
      <div className="mb-2 flex items-center justify-between">
        <p className="text-xs text-[var(--muted-foreground)]">日记入口 · 目的就是让我理解你</p>
        <button
          type="button"
          className="text-xs text-[var(--accent)]"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? "收起字段" : "展开字段"}
        </button>
      </div>
      <textarea
        className="mb-2 h-16 w-full resize-none rounded-xl border border-[var(--border)] bg-black/30 px-3 py-2 text-sm outline-none focus:border-[var(--ring)]"
        placeholder="今天发生了什么…"
        value={whatHappened}
        onChange={(e) => setWhatHappened(e.target.value)}
        disabled={disabled}
      />
      {open ? (
        <div className="mb-2 grid gap-2 sm:grid-cols-2">
          {(
            [
              ["压力", pressure, setPressure],
              ["需要", needs, setNeeds],
              ["感恩", gratitude, setGratitude],
              ["今天做了", did, setDid],
              ["待办", todo, setTodo],
            ] as const
          ).map(([label, value, setter]) => (
            <input
              key={label}
              className="rounded-lg border border-[var(--border)] bg-black/30 px-3 py-2 text-sm outline-none focus:border-[var(--ring)]"
              placeholder={label}
              value={value}
              onChange={(e) => setter(e.target.value)}
              disabled={disabled}
            />
          ))}
        </div>
      ) : null}
      <div
        className="pb-2"
        style={{ paddingBottom: "calc(0.5rem + env(safe-area-inset-bottom))" }}
      >
        <button
          type="submit"
          disabled={disabled || !whatHappened.trim()}
          className="w-full rounded-xl bg-[var(--accent)] py-2.5 text-sm font-medium text-[var(--accent-foreground)] disabled:opacity-45"
        >
          写入日记并让我理解
        </button>
      </div>
    </form>
  );
}
