"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BackToHome } from "@/components/back-to-home";
import { apiPath } from "@/lib/base-path";
import { cn } from "@/lib/utils";

interface EntryTopic {
  entry_key: string;
  label: string;
  opening_question: string;
  followup_strategy?: string;
  target_fields: string[];
  never_open_with: string[];
}

interface MatrixField {
  field_key: string;
  question_no: string;
  label: string;
  profile_layer: string;
  required: boolean;
  sensitive: boolean;
  skippable: boolean;
  value: unknown;
  status: string;
  source_type: string | null;
  evidence_turn_ids: string[];
  updated_at: string | null;
  consent_scope: string[];
  visibility: string;
}

interface NextQuestion {
  field_key: string | null;
  question: string;
  entry_key: string | null;
  entry_followup_strategy?: string | null;
  is_confirmation: boolean;
  alternatives: string[];
  complete: boolean;
}

interface CoverageMatrix {
  user_id: string;
  version: string;
  total_fields: number;
  required_fields: number;
  optional_fields: number;
  counts: Record<string, number>;
  missing_required: string[];
  fields: MatrixField[];
  entry_topics: EntryTopic[];
  next_question: NextQuestion;
}

interface ConsentState {
  user_id: string;
  allowed_scopes: string[];
  revoked_scopes: string[];
  ai_processing_allowed: boolean;
  updated_at: string | null;
}

interface MatchableContext {
  user_id: string;
  usable_fields: Array<{
    field_key: string;
    label: string;
    value: unknown;
    visibility: string;
    source_type: string | null;
  }>;
  unknown_fields: string[];
  rules: Record<string, boolean>;
}

interface FieldEvent {
  id: number;
  field_key: string;
  event_type: string;
  new_status: string | null;
  source_type: string | null;
  actor: string;
  created_at: string | null;
}

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

interface TurnResponse {
  assistant_message: string;
  next_action: string;
  safety_flag: boolean;
  applied: boolean;
  validation_error: string | null;
  discarded_reason: string | null;
  coverage_updates: Array<Record<string, unknown>>;
  confirmation_items: Array<Record<string, unknown>>;
  next_question: NextQuestion;
  coverage_counts: Record<string, number>;
}

const STATUS_STYLES: Record<string, string> = {
  unknown: "bg-white/5 text-[#a5adc2]",
  candidate: "bg-[#B5A8F7]/15 text-[#B5A8F7]",
  confirmed: "bg-emerald-500/15 text-emerald-300",
  disputed: "bg-red-500/15 text-red-300",
  skipped: "bg-slate-500/20 text-slate-300",
  not_applicable: "bg-purple-500/15 text-purple-300",
};

const STATUS_LABELS: Record<string, string> = {
  unknown: "未知",
  candidate: "待确认",
  confirmed: "已确认",
  disputed: "有争议",
  skipped: "已跳过",
  not_applicable: "不适用",
};

const SCOPES = ["onboarding", "matching", "ai_coaching"];
const SCOPE_LABELS: Record<string, string> = {
  onboarding: "建档对话",
  matching: "匹配使用",
  ai_coaching: "AI 建议",
};

function displayValue(value: unknown): string {
  if (value == null) return "—";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function makeTurnId(): string {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
  } catch {
    /* ignore */
  }
  return `t-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function ProfileFieldsExperience() {
  const [matrix, setMatrix] = useState<CoverageMatrix | null>(null);
  const [consent, setConsent] = useState<ConsentState | null>(null);
  const [matchable, setMatchable] = useState<MatchableContext | null>(null);
  const [events, setEvents] = useState<FieldEvent[]>([]);
  const [entryKey, setEntryKey] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string>("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [lastTurn, setLastTurn] = useState<TurnResponse | null>(null);
  const [showAllFields, setShowAllFields] = useState(false);
  const [tab, setTab] = useState<"chat" | "fields" | "privacy">("chat");
  const [busyAction, setBusyAction] = useState("");
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const key = "ha2-profile-fields-session";
    let existing = "";
    try {
      existing = localStorage.getItem(key) || "";
      if (!existing) {
        existing = `pf-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        localStorage.setItem(key, existing);
      }
    } catch {
      existing = `pf-${Date.now()}`;
    }
    setSessionId(existing);
  }, []);

  const refreshAll = useCallback(
    async (nextEntry?: string | null) => {
      const targetEntry = nextEntry === undefined ? entryKey : nextEntry;
      const query = new URLSearchParams();
      if (targetEntry) query.set("entry_key", targetEntry);
      if (sessionId) query.set("session_id", sessionId);
      const suffix = query.toString() ? `?${query.toString()}` : "";
      const [matrixRes, consentRes, matchableRes, eventsRes] = await Promise.all([
        fetch(apiPath(`/api/profile-fields${suffix}`), {
          credentials: "include",
          cache: "no-store",
        }),
        fetch(apiPath("/api/profile-fields/consent"), {
          credentials: "include",
          cache: "no-store",
        }),
        fetch(apiPath("/api/profile-fields/matchable"), {
          credentials: "include",
          cache: "no-store",
        }),
        fetch(apiPath("/api/profile-fields/events"), {
          credentials: "include",
          cache: "no-store",
        }),
      ]);
      if (matrixRes.ok) {
        const data = (await matrixRes.json()) as CoverageMatrix;
        setMatrix(data);
      }
      if (consentRes.ok) {
        setConsent((await consentRes.json()) as ConsentState);
      }
      if (matchableRes.ok) {
        setMatchable((await matchableRes.json()) as MatchableContext);
      }
      if (eventsRes.ok) {
        const data = (await eventsRes.json()) as { events?: FieldEvent[] };
        setEvents((data.events || []).slice(0, 12));
      }
    },
    [entryKey, sessionId],
  );

  useEffect(() => {
    if (!sessionId) return;
    let cancelled = false;
    void (async () => {
      if (cancelled) return;
      await refreshAll(entryKey).catch(() => setError("加载画像覆盖失败"));
    })();
    return () => {
      cancelled = true;
    };
  }, [entryKey, sessionId, refreshAll]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const entryTopics = matrix?.entry_topics ?? [];
  const currentEntry = useMemo(
    () => entryTopics.find((t) => t.entry_key === entryKey) ?? null,
    [entryTopics, entryKey],
  );
  const nextQuestion = matrix?.next_question ?? null;

  const visibleFields = useMemo(() => {
    if (!matrix) return [];
    if (showAllFields) return matrix.fields;
    return matrix.fields.filter((f) => f.status !== "unknown");
  }, [matrix, showAllFields]);

  const chooseEntry = (topic: EntryTopic) => {
    setEntryKey(topic.entry_key);
    setError("");
    setLastTurn(null);
    setMessages([{ role: "assistant", content: topic.opening_question }]);
  };

  const sendMessage = async (
    textOverride?: string,
    opts?: { entryKey?: string | null; currentFieldKey?: string | null },
  ) => {
    const text = (textOverride ?? input).trim();
    if (!text || sending) return;
    const activeEntry = opts?.entryKey !== undefined ? opts.entryKey : entryKey;
    const currentFieldKey =
      opts?.currentFieldKey !== undefined
        ? opts.currentFieldKey
        : matrix?.next_question?.field_key ?? null;
    const priorMessages = messages.slice(-12).map((m) => ({
      role: m.role,
      content: m.content,
    }));
    setSending(true);
    setError("");
    setInput("");
    setMessages((prev) => [...prev, { role: "user", content: text }]);
    try {
      const turnId = makeTurnId();
      const res = await fetch(apiPath("/api/profile-fields/turn"), {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          session_id: sessionId || undefined,
          turn_id: turnId,
          entry_key: activeEntry,
          current_field_key: currentFieldKey,
          recent_messages: priorMessages,
          authorization: {
            allowed_scopes: consent?.allowed_scopes ?? SCOPES,
            allow_sensitive: true,
          },
        }),
      });
      const data = (await res.json()) as TurnResponse & { error?: string };
      if (!res.ok) {
        setError(data.error || "这一轮处理失败");
        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: data.error || "抱歉，这次没有处理好，请再试一次。" },
        ]);
        return;
      }
      setLastTurn(data);
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: data.assistant_message },
      ]);
      await refreshAll(activeEntry);
    } catch (err) {
      setError(err instanceof Error ? err.message : "网络异常");
    } finally {
      setSending(false);
    }
  };

  const runScenario = (
    label: string,
    topicKey: string,
    message: string,
    currentFieldKey: string | null,
  ) => {
    const topic =
      entryTopics.find((t) => t.entry_key === topicKey) ?? null;
    if (topic) {
      setEntryKey(topic.entry_key);
      setMessages([{ role: "assistant", content: topic.opening_question }]);
    }
    setError("");
    void sendMessage(message, {
      entryKey: topicKey,
      currentFieldKey,
    });
    setError(`已运行体验脚本：${label}`);
  };

  const skipCurrent = () => {
    if (!nextQuestion?.field_key) return;
    void sendMessage("这个问题我暂时不想回答，跳过吧", {
      currentFieldKey: nextQuestion.field_key,
    });
  };

  const patchField = async (
    field: MatrixField,
    action: "confirm" | "correct" | "skip",
  ) => {
    let value: unknown = field.value;
    if (action === "correct") {
      const raw = window.prompt(
        `请输入「${field.label}」的新值（当前：${displayValue(field.value)}）`,
        typeof field.value === "string" ? field.value : "",
      );
      if (raw == null || !raw.trim()) return;
      value = typeof field.value === "number" && Number.isFinite(Number(raw))
        ? Number(raw)
        : raw.trim();
    }
    if (action === "skip") value = null;
    setBusyAction(field.field_key);
    setError("");
    try {
      const res = await fetch(
        apiPath(`/api/profile-fields/${field.field_key}`),
        {
          method: "PATCH",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action, value }),
        },
      );
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "更新字段失败");
        return;
      }
      await refreshAll(entryKey);
    } catch {
      setError("更新字段失败");
    } finally {
      setBusyAction("");
    }
  };

  const deleteField = async (field: MatrixField) => {
    if (!window.confirm(`删除「${field.label}」的字段记录？`)) return;
    setBusyAction(field.field_key);
    setError("");
    try {
      const res = await fetch(
        apiPath(`/api/profile-fields/${field.field_key}`),
        { method: "DELETE", credentials: "include" },
      );
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error || "删除字段失败");
        return;
      }
      await refreshAll(entryKey);
    } catch {
      setError("删除字段失败");
    } finally {
      setBusyAction("");
    }
  };

  const toggleScope = async (scope: string) => {
    if (!consent) return;
    const has = consent.allowed_scopes.includes(scope);
    setBusyAction(`scope:${scope}`);
    try {
      const res = await fetch(apiPath("/api/profile-fields/consent"), {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(has ? { remove_scopes: [scope] } : { add_scopes: [scope] }),
      });
      if (res.ok) {
        setConsent((await res.json()) as ConsentState);
        await refreshAll(entryKey);
      }
    } finally {
      setBusyAction("");
    }
  };

  const toggleAiProcessing = async () => {
    if (!consent) return;
    setBusyAction("ai");
    try {
      const res = await fetch(apiPath("/api/profile-fields/consent"), {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ai_processing_allowed: !consent.ai_processing_allowed }),
      });
      if (res.ok) {
        setConsent((await res.json()) as ConsentState);
      }
    } finally {
      setBusyAction("");
    }
  };

  const revokeMatching = async () => {
    setBusyAction("revoke");
    try {
      const res = await fetch(apiPath("/api/profile-fields/consent/revoke"), {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scopes: ["matching"] }),
      });
      if (res.ok) {
        setConsent((await res.json()) as ConsentState);
        await refreshAll(entryKey);
      }
    } finally {
      setBusyAction("");
    }
  };

  const deleteAll = async () => {
    if (!window.confirm("删除当前账号的全部字段级画像和事件记录？此操作不可恢复。")) {
      return;
    }
    setBusyAction("delete-all");
    try {
      const res = await fetch(apiPath("/api/profile-fields"), {
        method: "DELETE",
        credentials: "include",
      });
      if (res.ok) {
        setMessages([]);
        setLastTurn(null);
        await refreshAll(entryKey);
      }
    } finally {
      setBusyAction("");
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-b from-[#080b16] to-[#0d1020] pb-16">
      <header className="sticky top-0 z-40 border-b border-white/5 bg-[#080b16]/80 px-4 py-3 backdrop-blur-xl">
        <div className="mx-auto flex max-w-5xl items-center gap-3">
          <BackToHome />
          <div>
            <h1 className="text-lg font-medium text-[#F5F7FF]">
              画像覆盖 V1.1 体验
            </h1>
            <p className="text-xs text-[#a5adc2]">
              入口话题 · 字段覆盖 · 授权
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-5">
        {error && (
          <div className="mb-4 rounded-xl border border-[#B5A8F7]/20 bg-[#B5A8F7]/10 px-3 py-2 text-sm text-[#F5F7FF]">
            {error}
          </div>
        )}

        <div className="mb-5 grid grid-cols-3 gap-2 rounded-2xl bg-white/[0.04] p-1">
          {(
            [
              ["chat", "对话"],
              ["fields", "字段覆盖"],
              ["privacy", "授权与事件"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={cn(
                "rounded-xl py-2 text-xs font-medium transition",
                tab === key
                  ? "bg-[#7DD3C0] text-[#080b16]"
                  : "text-[#a5adc2]",
              )}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === "chat" && (
        <div className="space-y-5">
        <section className="mb-5">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-medium text-[#a5adc2]">入口话题</h2>
            {matrix && (
              <span className="text-xs text-[#a5adc2]">
                已确认 {matrix.counts.confirmed ?? 0} / {matrix.total_fields} 字段
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {(entryTopics.length > 0
              ? entryTopics
              : [
                  {
                    entry_key: "movie_role",
                    label: "电影角色",
                    opening_question: "",
                    target_fields: [],
                    never_open_with: [],
                  },
                ]
            ).map((topic) => (
              <button
                key={topic.entry_key}
                onClick={() => chooseEntry(topic)}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-sm transition",
                  entryKey === topic.entry_key
                    ? "border-[#7DD3C0]/50 bg-[#7DD3C0]/15 text-[#C9F5EC]"
                    : "border-white/10 bg-white/[0.03] text-[#C9C2D6] hover:border-white/20",
                )}
              >
                {topic.label}
              </button>
            ))}
          </div>
          {currentEntry && (
            <p className="mt-2 text-xs leading-5 text-[#a5adc2]">
              开场：{currentEntry.opening_question}
              {currentEntry.followup_strategy ? ` · ${currentEntry.followup_strategy}` : ""}
            </p>
          )}
        </section>

        <details className="rounded-2xl border border-white/5 bg-white/[0.02] px-3 py-2">
          <summary className="cursor-pointer text-xs font-medium text-[#a5adc2]">
            验收体验脚本（一键发送）
          </summary>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              className="rounded-lg border border-white/10 px-2.5 py-1 text-xs text-[#C9C2D6] hover:border-white/25"
              onClick={() =>
                runScenario(
                  "A 电影角色开头",
                  "movie_role",
                  "像《阿甘正传》里的阿甘，他认准一件事就会一直坚持跑下去",
                  "self_description",
                )
              }
            >
              A 电影角色
            </button>
            <button
              className="rounded-lg border border-white/10 px-2.5 py-1 text-xs text-[#C9C2D6] hover:border-white/25"
              onClick={() =>
                runScenario(
                  "B 无恋爱经历",
                  "relationship",
                  "我没有谈过恋爱",
                  "relationship_count",
                )
              }
            >
              B 无恋爱经历
            </button>
            <button
              className="rounded-lg border border-white/10 px-2.5 py-1 text-xs text-[#C9C2D6] hover:border-white/25"
              onClick={() =>
                runScenario(
                  "C 抽象自我评价",
                  "movie_role",
                  "我很成熟",
                  "self_description",
                )
              }
            >
              C 「我很成熟」
            </button>
            <button
              className="rounded-lg border border-white/10 px-2.5 py-1 text-xs text-[#C9C2D6] hover:border-white/25"
              onClick={() =>
                runScenario(
                  "D 拒绝收入",
                  "work",
                  "收入这个问题我不想说，跳过吧",
                  "personal_income",
                )
              }
            >
              D 拒绝收入
            </button>
            <button
              className="rounded-lg border border-white/10 px-2.5 py-1 text-xs text-[#C9C2D6] hover:border-white/25"
              onClick={() =>
                runScenario(
                  "F 明确不生育",
                  "future",
                  "我不想要孩子",
                  "children_intent",
                )
              }
            >
              F 不想要孩子
            </button>
            <button
              className="rounded-lg border border-white/10 px-2.5 py-1 text-xs text-[#C9C2D6] hover:border-white/25"
              onClick={() => {
                setEntryKey("life");
                setMessages([
                  { role: "assistant", content: "你最近一个普通周末是怎么过的？" },
                ]);
                void sendMessage("我住在杭州，目前租房，周末喜欢徒步和做饭", {
                  entryKey: "life",
                  currentFieldKey: "city",
                });
              }}
            >
              单轮多字段
            </button>
          </div>
        </details>

          <section className="flex min-h-[420px] flex-col rounded-2xl border border-white/5 bg-white/[0.02]">
            <div className="flex items-center justify-between border-b border-white/5 px-4 py-3">
              <h2 className="text-sm font-medium text-[#F5F7FF]">建档对话</h2>
              {matrix && (
                <span className="text-xs text-[#a5adc2]">
                  会话 {sessionId || "-"}
                </span>
              )}
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
              {messages.length === 0 && (
                <p className="text-sm text-[#a5adc2]">
                  选择一个入口话题开始，或直接输入你想说的内容。
                </p>
              )}
              {messages.map((message, idx) => (
                <div
                  key={`${message.role}-${idx}`}
                  className={cn(
                    "max-w-[90%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm leading-6",
                    message.role === "user"
                      ? "ml-auto bg-[#7DD3C0]/15 text-[#E9FFFA]"
                      : "bg-white/[0.05] text-[#EAE4F0]",
                  )}
                >
                  {message.content}
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>
            {nextQuestion && (
              <div className="border-t border-white/5 px-4 py-3">
                <div className="mb-2 flex items-start justify-between gap-2">
                  <div className="text-xs leading-5 text-[#a5adc2]">
                    <span className="text-[#C9C2D6]">下一问：</span>
                    {nextQuestion.question}
                    {nextQuestion.field_key ? (
                      <span className="ml-1 text-[#7DD3C0]">
                        ({nextQuestion.field_key})
                      </span>
                    ) : null}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {nextQuestion.field_key && (
                    <button
                      onClick={() => setInput(nextQuestion.question)}
                      className="rounded-lg border border-white/10 px-2.5 py-1 text-xs text-[#C9C2D6] hover:border-white/25"
                    >
                      用这个问题
                    </button>
                  )}
                  {nextQuestion.field_key && (
                    <button
                      onClick={skipCurrent}
                      disabled={sending}
                      className="rounded-lg border border-white/10 px-2.5 py-1 text-xs text-[#C9C2D6] hover:border-white/25 disabled:opacity-40"
                    >
                      跳过这个问题
                    </button>
                  )}
                </div>
              </div>
            )}
            <div className="border-t border-white/5 px-4 py-3">
              <div className="flex gap-2">
                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void sendMessage();
                    }
                  }}
                  rows={2}
                  placeholder="说说你的经历、例子或纠正……"
                  className="min-h-[44px] flex-1 resize-none rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-[#F5F7FF] outline-none placeholder:text-[#6f7890] focus:border-[#7DD3C0]/40"
                />
                <button
                  onClick={() => void sendMessage()}
                  disabled={sending || !input.trim()}
                  className="rounded-xl bg-[#7DD3C0] px-4 text-sm font-medium text-[#080b16] disabled:opacity-40"
                >
                  {sending ? "…" : "发送"}
                </button>
              </div>
              {lastTurn && (
                <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[#a5adc2]">
                  <span>next_action: {lastTurn.next_action}</span>
                  <span>applied: {String(lastTurn.applied)}</span>
                  {lastTurn.safety_flag && (
                    <span className="text-red-300">safety_flag</span>
                  )}
                  {lastTurn.validation_error && (
                    <span className="text-[#B5A8F7]">校验失败未写库</span>
                  )}
                  {lastTurn.discarded_reason && (
                    <span>discarded: {lastTurn.discarded_reason}</span>
                  )}
                </div>
              )}
            </div>
          </section>
        </div>
        )}

        {tab === "fields" && (
          <section className="space-y-5">
            {matrix && (
              <div className="rounded-2xl border border-white/5 bg-white/[0.02] p-4">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-sm font-medium text-[#F5F7FF]">
                    字段覆盖矩阵
                  </h2>
                  <button
                    onClick={() => setShowAllFields((v) => !v)}
                    className="text-xs text-[#7DD3C0]"
                  >
                    {showAllFields ? "只看已触达字段" : "显示全部 102 字段"}
                  </button>
                </div>
                <div className="mb-3 flex flex-wrap gap-2 text-xs">
                  {Object.entries(matrix.counts).map(([status, count]) => (
                    <span
                      key={status}
                      className={cn(
                        "rounded-full px-2 py-0.5",
                        STATUS_STYLES[status] || STATUS_STYLES.unknown,
                      )}
                    >
                      {STATUS_LABELS[status] || status} {count}
                    </span>
                  ))}
                </div>
                <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
                  {visibleFields.length === 0 && (
                    <p className="text-xs text-[#a5adc2]">
                      还没有触达任何字段，先聊一轮试试。
                    </p>
                  )}
                  {visibleFields.map((field) => (
                    <div
                      key={field.field_key}
                      className="rounded-xl border border-white/5 bg-white/[0.02] p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-sm text-[#F5F7FF]">
                            {field.label}
                            <span className="ml-1 text-[11px] text-[#7F7890]">
                              {field.field_key}
                            </span>
                          </div>
                          <div className="mt-1 text-xs leading-5 text-[#C9C2D6]">
                            {displayValue(field.value)}
                          </div>
                          <div className="mt-1 flex flex-wrap gap-x-2 gap-y-1 text-[10px] text-[#8E879C]">
                            <span>来源 {field.source_type || "—"}</span>
                            <span>可见性 {field.visibility}</span>
                            <span>授权 {field.consent_scope.join("/") || "—"}</span>
                            <span>证据 {field.evidence_turn_ids.length}</span>
                            {field.sensitive && (
                              <span className="text-[#B5A8F7]">敏感</span>
                            )}
                          </div>
                        </div>
                        <span
                          className={cn(
                            "shrink-0 rounded-full px-2 py-0.5 text-[11px]",
                            STATUS_STYLES[field.status] || STATUS_STYLES.unknown,
                          )}
                        >
                          {STATUS_LABELS[field.status] || field.status}
                        </span>
                      </div>
                      {field.status !== "unknown" && (
                        <div className="mt-2 flex flex-wrap gap-2">
                          {field.status === "candidate" && (
                            <button
                              disabled={busyAction === field.field_key}
                              onClick={() => void patchField(field, "confirm")}
                              className="rounded-md border border-emerald-500/30 px-2 py-0.5 text-[11px] text-emerald-300 disabled:opacity-40"
                            >
                              确认
                            </button>
                          )}
                          {(field.status === "candidate" ||
                            field.status === "confirmed" ||
                            field.status === "disputed" ||
                            field.status === "skipped") && (
                            <button
                              disabled={busyAction === field.field_key}
                              onClick={() => void patchField(field, "correct")}
                              className="rounded-md border border-[#B5A8F7]/30 px-2 py-0.5 text-[11px] text-[#B5A8F7] disabled:opacity-40"
                            >
                              纠正
                            </button>
                          )}
                          {field.status !== "skipped" &&
                            field.status !== "not_applicable" &&
                            field.skippable && (
                              <button
                                disabled={busyAction === field.field_key}
                                onClick={() => void patchField(field, "skip")}
                                className="rounded-md border border-white/10 px-2 py-0.5 text-[11px] text-[#a5adc2] disabled:opacity-40"
                              >
                                跳过
                              </button>
                            )}
                          <button
                            disabled={busyAction === field.field_key}
                            onClick={() => void deleteField(field)}
                            className="rounded-md border border-red-500/20 px-2 py-0.5 text-[11px] text-red-300 disabled:opacity-40"
                          >
                            删除
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {tab === "privacy" && (
          <section className="space-y-5">
            <div className="rounded-2xl border border-white/5 bg-white/[0.02] p-4">
              <h2 className="mb-3 text-sm font-medium text-[#F5F7FF]">
                隐私与授权
              </h2>
              {consent ? (
                <>
                  <div className="mb-3 flex flex-wrap gap-2">
                    {SCOPES.map((scope) => {
                      const active = consent.allowed_scopes.includes(scope);
                      return (
                        <button
                          key={scope}
                          disabled={busyAction === `scope:${scope}`}
                          onClick={() => void toggleScope(scope)}
                          className={cn(
                            "rounded-full border px-2.5 py-1 text-xs disabled:opacity-40",
                            active
                              ? "border-[#7DD3C0]/40 bg-[#7DD3C0]/15 text-[#C9F5EC]"
                              : "border-white/10 text-[#a5adc2]",
                          )}
                        >
                          {SCOPE_LABELS[scope]}：{active ? "已授权" : "未授权"}
                        </button>
                      );
                    })}
                  </div>
                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    <button
                      disabled={busyAction === "ai"}
                      onClick={() => void toggleAiProcessing()}
                      className="rounded-lg border border-white/10 px-2.5 py-1 text-xs text-[#C9C2D6] disabled:opacity-40"
                    >
                      AI 画像处理：{consent.ai_processing_allowed ? "开启" : "关闭"}
                    </button>
                    <button
                      disabled={busyAction === "revoke"}
                      onClick={() => void revokeMatching()}
                      className="rounded-lg border border-[#B5A8F7]/30 px-2.5 py-1 text-xs text-[#B5A8F7] disabled:opacity-40"
                    >
                      撤回 matching 授权
                    </button>
                    <button
                      disabled={busyAction === "delete-all"}
                      onClick={() => void deleteAll()}
                      className="rounded-lg border border-red-500/25 px-2.5 py-1 text-xs text-red-300 disabled:opacity-40"
                    >
                      删除全部字段
                    </button>
                  </div>
                </>
              ) : (
                <p className="text-xs text-[#a5adc2]">授权加载中…</p>
              )}
              {matchable && (
                <div className="mt-3 rounded-xl border border-white/5 bg-white/[0.02] p-3">
                  <div className="mb-1 text-xs text-[#C9C2D6]">
                    匹配可用字段：{matchable.usable_fields.length} 个（仅 confirmed + matching 授权 + 非 private）
                  </div>
                  <div className="space-y-1 text-[11px] text-[#a5adc2]">
                    {matchable.usable_fields.slice(0, 8).map((item) => (
                      <div key={item.field_key}>
                        {item.label}：{displayValue(item.value)}（{item.visibility}）
                      </div>
                    ))}
                    {matchable.usable_fields.length === 0 && (
                      <div>当前没有可提供给匹配的字段。</div>
                    )}
                  </div>
                  <div className="mt-2 text-[10px] text-[#7F7890]">
                    未知字段 {matchable.unknown_fields.length} 个；未知不等于冲突 · 不泄露原始私人故事
                  </div>
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-white/5 bg-white/[0.02] p-4">
              <h2 className="mb-2 text-sm font-medium text-[#F5F7FF]">
                最近字段事件
              </h2>
              {events.length === 0 ? (
                <p className="text-xs text-[#a5adc2]">暂无事件</p>
              ) : (
                <div className="max-h-[200px] space-y-1.5 overflow-y-auto text-[11px] text-[#a5adc2]">
                  {events.map((event) => (
                    <div key={event.id} className="flex justify-between gap-2">
                      <span>
                        {event.field_key} · {event.event_type}
                        {event.source_type ? ` · ${event.source_type}` : ""}
                      </span>
                      <span className="shrink-0 text-[#6f7890]">
                        {event.actor}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
