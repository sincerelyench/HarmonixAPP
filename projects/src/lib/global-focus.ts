/**
 * Global Focus — deterministic goal shared across every bot.
 *
 * Any bot surface can raise a concrete goal from the user's own words
 * (growth focus or an explicit plan/goal sentence). The goal becomes a
 * single global Focus: injected into every bot brief (via Personal Agent
 * local state) and used by the daily "Today" brief. Deterministic only —
 * never LLM scoring / ranking / match-state changes.
 */

import { apiPath } from "@/lib/base-path";
import { extractOwnGrowthFocus } from "@/lib/plan-offer";
import {
  activeFocusGoals,
  readPersonalAgentState,
  upsertFocusGoal,
  writePersonalAgentState,
} from "@/lib/personal-agent";

export type GlobalFocus = {
  title: string;
  detail?: string;
  sourceMode?: string;
  sourceText?: string;
  updatedAt: number;
};

export function globalFocusStorageKey(userId: string): string {
  return `ha2_global_focus_v1:${userId}`;
}

export function readLocalGlobalFocus(userId: string): GlobalFocus | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(globalFocusStorageKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GlobalFocus>;
    if (typeof parsed.title !== "string" || !parsed.title.trim()) return null;
    return {
      title: parsed.title.trim().slice(0, 80),
      detail: typeof parsed.detail === "string" ? parsed.detail : undefined,
      sourceMode: typeof parsed.sourceMode === "string" ? parsed.sourceMode : undefined,
      sourceText: typeof parsed.sourceText === "string" ? parsed.sourceText : undefined,
      updatedAt: typeof parsed.updatedAt === "number" ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export function writeLocalGlobalFocus(userId: string, focus: GlobalFocus): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      globalFocusStorageKey(userId),
      JSON.stringify({ ...focus, title: focus.title.trim().slice(0, 80) }),
    );
  } catch {
    /* ignore quota */
  }
}

const GOAL_CUE =
  /我的目标|目标(是|就是|为)|今年(要|想|打算|希望|计划)|明年(要|想|打算|希望|计划)|接下来.{0,6}(想|要|打算|计划)|计划(在|今年|明年|接下来|开始)|打算(在|今年|明年|接下来|开始)|准备(在|今年|明年|开始)|决定(要|去|开始)|我要(开始|坚持|学会|改掉|提升|完成)/;
const GOAL_NEGATED = /没有(什么)?目标|目标(还)?不(明确|清楚)|没(什么)?打算/;
const QUESTION_ONLY = /[?？]|吗$|呢$/;

function clipGoal(text: string, limit = 60): string {
  const compact = text.replace(/\s+/g, " ").trim();
  if (compact.length <= limit) return compact;
  return `${compact.slice(0, limit - 1)}…`;
}

/** Deterministic goal extraction from one user message (no LLM). */
export function extractDeterministicGoal(text: string): string | null {
  const raw = text.replace(/\s+/g, " ").trim();
  if (raw.length < 4) return null;
  const growth = extractOwnGrowthFocus(raw);
  if (growth) return growth;
  if (QUESTION_ONLY.test(raw) || GOAL_NEGATED.test(raw)) return null;
  const clauses = raw
    .split(/[。！？!?；;\n]/)
    .map((clause) => clause.trim())
    .filter(Boolean);
  for (const clause of clauses) {
    if (clause.length < 4) continue;
    if (QUESTION_ONLY.test(clause) || GOAL_NEGATED.test(clause)) continue;
    if (GOAL_CUE.test(clause)) return clipGoal(clause);
  }
  return null;
}

function syncLocalPersonalAgentFocus(focus: GlobalFocus): void {
  try {
    let state = readPersonalAgentState();
    if (!activeFocusGoals(state).some((goal) => goal.title === focus.title)) {
      state = upsertFocusGoal(state, { title: focus.title, detail: focus.detail });
      writePersonalAgentState(state);
    }
  } catch {
    /* local PA state is best-effort */
  }
}

/** Pull the server-side global Focus (shared across devices) into local state. */
export async function fetchServerGlobalFocus(userId: string): Promise<GlobalFocus | null> {
  if (!userId) return null;
  try {
    const res = await fetch(apiPath("/api/global-focus"), {
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { focus?: Partial<GlobalFocus> | null };
    const f = data.focus;
    if (!f || typeof f.title !== "string" || !f.title.trim()) return null;
    const focus: GlobalFocus = {
      title: f.title.trim().slice(0, 80),
      detail: typeof f.detail === "string" ? f.detail : undefined,
      sourceMode: typeof f.sourceMode === "string" ? f.sourceMode : undefined,
      sourceText: typeof f.sourceText === "string" ? f.sourceText : undefined,
      updatedAt: typeof f.updatedAt === "number" ? f.updatedAt : Date.now(),
    };
    writeLocalGlobalFocus(userId, focus);
    syncLocalPersonalAgentFocus(focus);
    return focus;
  } catch {
    return null;
  }
}

/**
 * Capture a deterministic goal from any bot turn.
 * Writes local focus + local Personal Agent Focus (injected into every bot
 * system prompt) + server focus (used by today's brief). Best-effort.
 */
export async function captureGlobalFocus(input: {
  userId: string;
  text: string;
  mode: string;
}): Promise<GlobalFocus | null> {
  const title = extractDeterministicGoal(input.text);
  if (!title) return null;
  const existing = readLocalGlobalFocus(input.userId);
  if (existing && existing.title === title && existing.sourceMode === input.mode) {
    return existing;
  }
  const focus: GlobalFocus = {
    title,
    detail: clipGoal(input.text, 200),
    sourceMode: input.mode,
    sourceText: input.text.trim().slice(0, 400),
    updatedAt: Date.now(),
  };
  writeLocalGlobalFocus(input.userId, focus);
  syncLocalPersonalAgentFocus(focus);
  try {
    await fetch(apiPath("/api/global-focus"), {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(focus),
    });
  } catch {
    /* offline: local focus still works */
  }
  return focus;
}
