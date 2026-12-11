"use client";

import { useState } from "react";
import { paControl, paUpsertFocus } from "@/lib/personal-agent-api";
import {
  CONNECTORS,
  activeFocusGoals,
  appendAlignment,
  authorizeAction,
  knowledgeKindLabel,
  proactivityLabel,
  proposeAction,
  removeKnowledge,
  resumeProactivity,
  setFocusStatus,
  steerFocus,
  stopAction,
  stopProactivity,
  upsertFocusGoal,
  upsertKnowledge,
  writePersonalAgentState,
  type KnowledgeKind,
  type PersonalAgentState,
  type ProactivityLevel,
} from "@/lib/personal-agent";

type Props = {
  state: PersonalAgentState;
  onChange: (next: PersonalAgentState) => void;
  compact?: boolean;
};

function persist(next: PersonalAgentState, onChange: Props["onChange"]) {
  // Local cache for display only — authoritative lifecycle is server-side.
  writePersonalAgentState(next);
  onChange(next);
}

async function syncControl(
  command: "pause" | "resume" | "approve_action" | "stop_action" | "stop_all",
  actionId?: string,
) {
  // Direct control-state write on server; bypasses model.
  await paControl({ command, action_id: actionId });
}

function KnowledgeEditor({
  state,
  onChange,
}: {
  state: PersonalAgentState;
  onChange: (next: PersonalAgentState) => void;
}) {
  const [kind, setKind] = useState<KnowledgeKind>("preference");
  const [content, setContent] = useState("");
  const kinds: KnowledgeKind[] = ["preference", "situational", "skill"];

  return (
    <div>
      <div className="mb-2 flex flex-wrap gap-2">
        {kinds.map((k) => (
          <button
            key={k}
            type="button"
            className={`rounded-lg px-2.5 py-1 text-xs ${
              kind === k
                ? "bg-[var(--accent)] text-[var(--accent-foreground)]"
                : "bg-white/5 hover:bg-white/10"
            }`}
            onClick={() => setKind(k)}
          >
            {knowledgeKindLabel(k)}
          </button>
        ))}
      </div>
      <div className="mb-2 flex gap-2">
        <input
          className="min-w-0 flex-1 rounded-lg border border-[var(--border)] bg-black/25 px-2.5 py-1.5 text-sm outline-none focus:border-[var(--ring)]"
          placeholder="怎样办才合我的意（长期确认）"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              const text = content.trim();
              if (!text) return;
              persist(
                upsertKnowledge(state, { kind, content: text, confirmed: true }),
                onChange,
              );
              setContent("");
            }
          }}
        />
        <button
          type="button"
          className="shrink-0 rounded-lg bg-white/5 px-3 py-1.5 text-sm hover:bg-white/10 disabled:opacity-40"
          disabled={!content.trim()}
          onClick={() => {
            const text = content.trim();
            if (!text) return;
            persist(
              upsertKnowledge(state, { kind, content: text, confirmed: true }),
              onChange,
            );
            setContent("");
          }}
        >
          确认写入
        </button>
      </div>
      {state.knowledge.length === 0 ? (
        <p className="text-xs text-[var(--muted-foreground)]">尚无知识材料</p>
      ) : (
        <ul className="space-y-1.5">
          {state.knowledge.slice(0, 12).map((k) => (
            <li
              key={k.id}
              className="flex items-start justify-between gap-2 rounded-lg bg-white/[0.03] px-2.5 py-1.5 text-xs"
            >
              <span className="min-w-0 flex-1">
                <span className="text-[var(--accent)]">[{knowledgeKindLabel(k.kind)}]</span>{" "}
                {k.content}
                {!k.confirmed ? (
                  <span className="ml-1 text-[var(--muted-foreground)]">（待确认）</span>
                ) : null}
              </span>
              <button
                type="button"
                className="shrink-0 text-red-300/80"
                onClick={() => persist(removeKnowledge(state, k.id), onChange)}
              >
                撤回
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function FocusStrip({
  state,
  onChange,
  onOpenProfile,
  onMakeBot,
}: {
  state: PersonalAgentState;
  onChange: (next: PersonalAgentState) => void;
  onOpenProfile?: () => void;
  /** Open 「+」 invent sheet with this intent (Focus → bot). */
  onMakeBot?: (intent: string) => void;
}) {
  const active = activeFocusGoals(state);
  const [draft, setDraft] = useState("");

  function addFocus() {
    const title = draft.trim();
    if (!title) return;
    persist(upsertFocusGoal(state, { title }), onChange);
    void paUpsertFocus({ title });
    setDraft("");
  }

  function makeBotFrom(text: string) {
    const intent = text.trim();
    if (!intent || !onMakeBot) return;
    onMakeBot(intent);
  }

  return (
    <section className="mb-3 rounded-2xl border border-[var(--border)] bg-black/20 px-3 py-2.5">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-[var(--accent)]">Focus</p>
        {onOpenProfile ? (
          <button
            type="button"
            className="shrink-0 text-[11px] text-[var(--muted-foreground)] underline-offset-2 hover:underline"
            onClick={onOpenProfile}
          >
            设置
          </button>
        ) : null}
      </div>
      <p className="mb-2 text-[11px] leading-relaxed text-[var(--muted-foreground)]">
        写下你想推进的事；需要专属助手时用「+」从意图创建。
      </p>
      {active.length > 0 ? (
        <ul className="mb-2 space-y-1.5">
          {active.slice(0, 3).map((g) => (
            <li key={g.id} className="flex items-start gap-2 text-sm">
              <span className="min-w-0 flex-1">
                <span className="font-medium">{g.title}</span>
                {g.revision ? (
                  <span className="mt-0.5 block text-[11px] text-[var(--muted-foreground)]">
                    Steering：{g.revision}
                  </span>
                ) : null}
                {g.checkpoint ? (
                  <span className="mt-0.5 block text-[11px] text-[var(--muted-foreground)]">
                    进度：{g.checkpoint}
                  </span>
                ) : null}
              </span>
              {onMakeBot ? (
                <button
                  type="button"
                  className="shrink-0 text-[11px] text-[var(--accent)] hover:underline"
                  onClick={() => makeBotFrom(g.title)}
                >
                  用「+」
                </button>
              ) : null}
              <button
                type="button"
                className="shrink-0 text-[11px] text-[var(--muted-foreground)] hover:text-[var(--accent)]"
                onClick={() => {
                  const rev = window.prompt("Steering：改一下要求或换路", g.revision || "");
                  if (rev == null) return;
                  persist(steerFocus(state, g.id, rev), onChange);
                  void paUpsertFocus({
                    title: g.title,
                    focus_id: g.id,
                    revision: rev,
                  });
                }}
              >
                Steering
              </button>
              <button
                type="button"
                className="shrink-0 text-[11px] text-red-300/80 hover:text-red-200"
                onClick={() => {
                  persist(setFocusStatus(state, g.id, "paused"), onChange);
                  void paUpsertFocus({ title: g.title, focus_id: g.id, status: "paused" });
                }}
              >
                暂停
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="flex gap-2">
        <input
          className="min-w-0 flex-1 rounded-lg border border-[var(--border)] bg-black/25 px-2.5 py-1.5 text-sm outline-none focus:border-[var(--ring)]"
          placeholder="例：找周末徒步搭子"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") addFocus();
          }}
        />
        <button
          type="button"
          className="shrink-0 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-sm text-[var(--accent-foreground)] disabled:opacity-40"
          disabled={!draft.trim()}
          onClick={addFocus}
        >
          委托
        </button>
        {onMakeBot ? (
          <button
            type="button"
            className="shrink-0 rounded-lg border border-[var(--accent)]/40 px-3 py-1.5 text-sm text-[var(--accent)] disabled:opacity-40"
            disabled={!draft.trim()}
            onClick={() => {
              const text = draft.trim();
              if (!text) return;
              addFocus();
              makeBotFrom(text);
            }}
            title="委托并打开「+」创建助手"
          >
            +
          </button>
        ) : null}
      </div>
    </section>
  );
}

export function ProactiveNudgeBanner({
  text,
  onDismiss,
  onStop,
}: {
  text: string;
  onDismiss: () => void;
  onStop: () => void;
}) {
  return (
    <div className="mb-3 animate-fade rounded-2xl border border-[var(--accent)]/30 bg-[var(--accent)]/10 px-3 py-2 text-sm">
      <p className="leading-relaxed">{text}</p>
      <div className="mt-2 flex gap-3 text-[11px]">
        <button type="button" className="text-[var(--muted-foreground)] hover:underline" onClick={onDismiss}>
          知道了
        </button>
        <button type="button" className="text-red-300 hover:underline" onClick={onStop}>
          叫停
        </button>
      </div>
    </div>
  );
}

export function PersonalAgentPanel({ state, onChange }: Props) {
  const levels: ProactivityLevel[] = ["off", "remind", "suggest", "act"];

  return (
    <div className="space-y-6">
      <section>
        <h2 className="mb-2 text-sm font-medium">持续委托 Focus</h2>
        <FocusStrip state={state} onChange={onChange} />
        {state.focusGoals.filter((g) => g.status !== "active").length ? (
          <ul className="mt-2 space-y-1 text-xs text-[var(--muted-foreground)]">
            {state.focusGoals
              .filter((g) => g.status !== "active")
              .slice(0, 5)
              .map((g) => (
                <li key={g.id} className="flex justify-between gap-2">
                  <span>
                    [{g.status}] {g.title}
                  </span>
                  {g.status === "paused" ? (
                    <button
                      type="button"
                      className="text-[var(--accent)]"
                      onClick={() => persist(setFocusStatus(state, g.id, "active"), onChange)}
                    >
                      恢复
                    </button>
                  ) : null}
                </li>
              ))}
          </ul>
        ) : null}
      </section>

      <section>
        <h2 className="mb-2 text-sm font-medium">Always-on</h2>
        {state.stopped ? (
          <div className="mb-2 rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-200">
            已叫停。
            <button
              type="button"
              className="ml-2 underline"
              onClick={() => persist(resumeProactivity(state, "suggest"), onChange)}
            >
              恢复为可建议
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="mb-2 text-xs text-red-300 underline-offset-2 hover:underline"
            onClick={() => {
              persist(stopProactivity(state), onChange);
              void syncControl("stop_all");
            }}
          >
            叫停全部
          </button>
        )}
        <div className="flex flex-wrap gap-2">
          {levels.map((level) => (
            <button
              key={level}
              type="button"
              disabled={state.stopped}
              className={`rounded-lg px-3 py-1.5 text-sm ${
                state.proactivity === level
                  ? "bg-[var(--accent)] text-[var(--accent-foreground)]"
                  : "bg-white/5 hover:bg-white/10"
              } disabled:opacity-40`}
              onClick={() => {
                persist(
                  {
                    ...state,
                    proactivity: level,
                    stopped: false,
                  },
                  onChange,
                );
                if (level === "off") void syncControl("pause");
                else void syncControl("resume");
              }}
            >
              {proactivityLabel(level)}
            </button>
          ))}
        </div>
        <label className="mt-3 flex items-center gap-2 text-xs text-[var(--muted-foreground)]">
          <input
            type="checkbox"
            checked={state.actGateEnabled}
            onChange={(e) =>
              persist({ ...state, actGateEnabled: e.target.checked }, onChange)
            }
          />
          代办必须明确放行（推荐开启）
        </label>
      </section>

      <section>
        <h2 className="mb-2 text-sm font-medium">可控行动</h2>
        <button
          type="button"
          className="mb-2 rounded-lg bg-white/5 px-3 py-1.5 text-sm hover:bg-white/10"
          onClick={() => {
            const focus = activeFocusGoals(state)[0];
            const intent = window.prompt(
              "提议一个可控行动（不会自动执行）",
              focus ? `推进「${focus.title}」的下一步` : "下一步行动",
            );
            if (!intent?.trim()) return;
            const key = `manual_${Date.now().toString(36)}`;
            persist(
              proposeAction(state, {
                intent: intent.trim(),
                focusId: focus?.id,
                idempotencyKey: key,
              }),
              onChange,
            );
          }}
        >
          提议行动
        </button>
        <ul className="space-y-2">
          {state.actions.slice(0, 8).map((a) => (
            <li key={a.id} className="glass-row rounded-xl px-3 py-2 text-sm">
              <p>
                <span className="text-[11px] text-[var(--muted-foreground)]">[{a.status}]</span>{" "}
                {a.intent}
              </p>
              <div className="mt-1 flex gap-3 text-[11px]">
                {a.status === "proposed" ? (
                  <button
                    type="button"
                    className="text-[var(--accent)]"
                    onClick={() =>
                      persist(
                        appendAlignment(authorizeAction(state, a.id), {
                          kind: "approve",
                          summary: `放行行动：${a.intent}`,
                        }),
                        onChange,
                      )
                    }
                  >
                    放行
                  </button>
                ) : null}
                {a.status !== "done" && a.status !== "stopped" ? (
                  <button
                    type="button"
                    className="text-red-300"
                    onClick={() => persist(stopAction(state, a.id), onChange)}
                  >
                    叫停
                  </button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-2 text-sm font-medium">知识材料</h2>
        <KnowledgeEditor state={state} onChange={onChange} />
        <h3 className="mb-1 mt-4 text-xs font-medium text-[var(--muted-foreground)]">近期信号</h3>
        {state.alignment.length === 0 ? (
          <p className="text-sm text-[var(--muted-foreground)]">暂无信号</p>
        ) : (
          <ul className="space-y-1.5">
            {state.alignment.slice(0, 10).map((a) => (
              <li key={a.id} className="text-xs text-[var(--muted-foreground)]">
                <span className="text-[var(--foreground)]/80">({a.kind})</span> {a.summary}
              </li>
            ))}
          </ul>
        )}
        {state.alignment.length ? (
          <button
            type="button"
            className="mt-2 text-xs text-red-300/90 underline-offset-2 hover:underline"
            onClick={() => persist({ ...state, alignment: [] }, onChange)}
          >
            撤回全部信号
          </button>
        ) : null}
      </section>

      <section>
        <h2 className="mb-2 text-sm font-medium">连接器</h2>
        <ul className="space-y-2">
          {CONNECTORS.map((c) => (
            <li key={c.id} className="glass-row rounded-xl px-3 py-2 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium">{c.label}</span>
                <span
                  className={`text-[11px] ${c.wired ? "text-emerald-300" : "text-[var(--muted-foreground)]"}`}
                >
                  {c.wired ? "已接线" : "预留"}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[var(--muted-foreground)]">{c.note}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
