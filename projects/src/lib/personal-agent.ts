/**
 * Personal Agents runtime for 合拍 AI ha2.
 *
 * Hard constraints (product + copy must embody):
 * 1) 委托在用户离开后常驻，随时接受 Steering
 * 2) 执行由事件推进，故障不丢、不重
 * 3) 模型决策 → 真实世界可控行动
 * 4) 主动介入建立在读懂局面上，有明确放行与叫停
 * 5) 对人的理解越积越准、不越积越偏
 *
 * Knowledge materials (preferences / situational experience / Skills):
 * from long-term user expression & confirmation; record how to act in a way
 * that fits this person; may influence plans only — never create authorization.
 *
 * Also: Always-on · Focus · connectors · alignment (memory ≠ authorization)
 */

export type ProactivityLevel = "off" | "remind" | "suggest" | "act";

/** Canonical hard constraints — surface in UI and agent_brief. */
export const PA_HARD_CONSTRAINTS = [
  {
    id: "resident_steering",
    title: "委托常驻 · 随时 Steering",
    body: "用户离开后委托仍以持久形态存在；随时可改目标、改要求、叫停或换路。",
  },
  {
    id: "event_idempotent",
    title: "事件推进 · 故障不丢不重",
    body: "执行由事件推进；跨越故障不丢进度、不重复副作用。",
  },
  {
    id: "controllable_action",
    title: "决策 → 可控行动",
    body: "模型决策须落到真实世界里可控、可审计的行动（经连接器/工具），不能只空想。",
  },
  {
    id: "situation_gate",
    title: "读懂局面 · 放行与叫停",
    body: "主动介入建立在读懂当前局面上；放行门槛明确，用户随时可叫停。",
  },
  {
    id: "alignment_accuracy",
    title: "理解越积越准",
    body: "对人的理解要越积越准，不越积越偏；可查看、修改、撤回。记忆影响方案，不产生授权。",
  },
] as const;

/** Memory / knowledge boundary — always shown with alignment. */
export const PA_MEMORY_BOUNDARY = {
  title: "知识材料 · 记忆边界",
  body: "偏好、情景经验、Skills 来自用户长期表达与确认，记录怎样办才合这个人的意；只能影响方案（措辞、路径、优先级、风格），不能产生授权（不得据此自行放行代办或改匹配状态）。可查看、修改、撤回；冲突以最近明确表态为准。",
} as const;

/** Architecture hard boundary — client is not lifecycle authority. */
export const PA_ARCHITECTURE_BOUNDARY = {
  title: "架构硬边界",
  body: "客户端仅输入/展示/收审批，不承载任务生命周期；服务端权威状态 + Router（校验/去重/次序）+ Harness（上下文/模型）+ Admission（动作准入）；工具优先 Connector；结果先入权威状态再外部证据核验；暂停与审批直写控制状态、不经模型；Admission 每次读控制状态。",
} as const;

/** Context engineering hard constraints. */
export const PA_CONTEXT_ENGINEERING = {
  title: "上下文工程",
  prefixCaching:
    "固定前缀尾部追加；时间/任务变化/预取记忆/新输入放尾；确定性重组；快照仅压缩时刷新；尾部附记优先于快照；上下文是派生物，不能作执行依据。",
  offloading: "主上下文只留下一步决策所需；产出/过程/知识材料以外链指针形式卸载。",
  fewerLaterSummaries:
    "空闲期再压缩并换新前缀；压缩必须保留约束（硬约束/控制/Admission），细则可丢，禁令不可丢。",
} as const;

/**
 * Client-local cache is for display/draft only.
 * Authoritative lifecycle lives on FastAPI /personal-agent/*.
 */
export const PA_CLIENT_ROLE =
  "本端仅输入、展示进展、收集审批；任务生命周期与执行依据在服务端权威状态。";

/** Always-on engineering summary — durable product copy. */
export const PA_ALWAYS_ON_SUMMARY = {
  title: "Always-on 工程总结",
  persistentForm:
    "Agent 存在于权威记录里；Worker/工具电脑按需启停。职责/task/run + action/attempt/wait，委托可随时中断、随时接上。",
  executionBoundary:
    "inbox/outbox、fencing token、扫描器 → 效果上恰好一次；接收即持久、单写者。外部效果只能核对不能推理；未知≠未发生；跨时返回只在签发版本有效。",
  authorizationControl:
    "主动上限由理解决定。用户不在场时，放行=绑定不可变动作的批准记录（工具入口强制）。Steering 在确定提交点生效；外部内容与记忆只提供信息，不产生授权。",
  personalAlignment:
    "纠正为主要信号、先归因再修复；推断让位于明确表达；记忆不授权；对齐意图不附和观点；依据链可审计。欠对齐=同一纠正说第二遍；迎合=过对齐的隐蔽形态。",
  harnessModelCodesign:
    "不随模型变化的边界一开始做对；随模型变化的规则易增删——Harness ↔ Model Co-design。",
} as const;

export type KnowledgeKind = "preference" | "situational" | "skill";

export type KnowledgeMaterial = {
  id: string;
  kind: KnowledgeKind;
  /** How to act in a way that fits this person. */
  content: string;
  /** Confirmed by user (long-term expression). */
  confirmed: boolean;
  createdAt: number;
  updatedAt: number;
  /** Explicit: never grants act permission. */
  grantsAuthorization: false;
};

export type FocusGoal = {
  id: string;
  title: string;
  detail?: string;
  createdAt: number;
  updatedAt: number;
  status: "active" | "paused" | "done";
  /** Steering revision — user refined the ask while goal stays resident. */
  revision?: string;
  /** Last progress checkpoint (event-driven; survive faults without dup). */
  checkpoint?: string;
  /** Idempotency / event cursor for at-least-once without double side effects. */
  lastEventId?: string;
};

export type AlignmentSignal = {
  id: string;
  kind: "diary" | "approve" | "reject" | "revise" | "choice" | "steer" | "stop";
  summary: string;
  createdAt: number;
  /** Explicit: never grants act permission by itself. */
  grantsAuthorization: false;
};

export type ConnectorId = "companion" | "invent" | "match" | "calendar" | "mail" | "im";

export type ConnectorStatus = {
  id: ConnectorId;
  label: string;
  wired: boolean;
  note: string;
};

/** Controllable action ledger — model decision → gated real-world step. */
export type ControllableAction = {
  id: string;
  focusId?: string;
  intent: string;
  status: "proposed" | "authorized" | "running" | "done" | "stopped" | "failed";
  createdAt: number;
  updatedAt: number;
  /** User explicit authorize / stop. */
  authorizedAt?: number;
  stoppedAt?: number;
  /** Dedup key so retries don't double-apply. */
  idempotencyKey: string;
  resultNote?: string;
};

export type PersonalAgentState = {
  focusGoals: FocusGoal[];
  proactivity: ProactivityLevel;
  /** act requires explicit gate; deeper than suggest needs confirm. */
  actGateEnabled: boolean;
  /** User can hard-stop all proactive intervention. */
  stopped: boolean;
  alignment: AlignmentSignal[];
  /** Preferences / situational experience / Skills — plan influence only. */
  knowledge: KnowledgeMaterial[];
  actions: ControllableAction[];
  lastEventAt?: number;
  lastNudgeAt?: number;
};

const STATE_KEY = "ha2_personal_agent_v1";

export const CONNECTORS: ConnectorStatus[] = [
  {
    id: "companion",
    label: "陪伴 / 档案对话",
    wired: true,
    note: "ha2 /api/llm/chat + MODE_SYSTEM_PROMPTS；Personal Agent 运行时注入 Focus/对齐/知识材料",
  },
  {
    id: "invent",
    label: "新建助手",
    wired: true,
    note: "经 POST /api/bots/invent（失败回落本地启发式）",
  },
  {
    id: "match",
    label: "合拍 / 心动",
    wired: true,
    note: "合拍列表与心动空间；匹配打分在确定性引擎，LLM 不打分、不改状态",
  },
  {
    id: "calendar",
    label: "日历",
    wired: false,
    note: "事件唤醒预留；未接线",
  },
  {
    id: "mail",
    label: "邮件",
    wired: false,
    note: "代执行预留；未接线",
  },
  {
    id: "im",
    label: "IM / 系统通知",
    wired: false,
    note: "事件唤醒预留；未接线",
  },
];

export function emptyPersonalAgentState(): PersonalAgentState {
  return {
    focusGoals: [],
    proactivity: "suggest",
    actGateEnabled: true,
    stopped: false,
    alignment: [],
    knowledge: [],
    actions: [],
  };
}

export function readPersonalAgentState(): PersonalAgentState {
  if (typeof window === "undefined") return emptyPersonalAgentState();
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (!raw) return emptyPersonalAgentState();
    const parsed = JSON.parse(raw) as Partial<PersonalAgentState>;
    return {
      focusGoals: Array.isArray(parsed.focusGoals) ? parsed.focusGoals : [],
      proactivity: normalizeProactivity(parsed.proactivity),
      actGateEnabled: parsed.actGateEnabled !== false,
      stopped: Boolean(parsed.stopped),
      alignment: Array.isArray(parsed.alignment) ? parsed.alignment : [],
      knowledge: Array.isArray(parsed.knowledge) ? parsed.knowledge : [],
      actions: Array.isArray(parsed.actions) ? parsed.actions : [],
      lastEventAt: typeof parsed.lastEventAt === "number" ? parsed.lastEventAt : undefined,
      lastNudgeAt: typeof parsed.lastNudgeAt === "number" ? parsed.lastNudgeAt : undefined,
    };
  } catch {
    return emptyPersonalAgentState();
  }
}

export function writePersonalAgentState(state: PersonalAgentState): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(STATE_KEY, JSON.stringify(state));
}

function normalizeProactivity(v: unknown): ProactivityLevel {
  if (v === "off" || v === "remind" || v === "suggest" || v === "act") return v;
  return "suggest";
}

export function activeFocusGoals(state: PersonalAgentState): FocusGoal[] {
  return state.focusGoals.filter((g) => g.status === "active");
}

export function upsertFocusGoal(
  state: PersonalAgentState,
  input: { title: string; detail?: string; id?: string; revision?: string },
): PersonalAgentState {
  const title = input.title.trim().slice(0, 80);
  if (!title) return state;
  const now = Date.now();
  if (input.id) {
    const next = {
      ...state,
      focusGoals: state.focusGoals.map((g) =>
        g.id === input.id
          ? {
              ...g,
              title,
              detail: input.detail?.trim().slice(0, 400) || g.detail,
              revision: input.revision?.trim().slice(0, 200) || g.revision,
              updatedAt: now,
              status: "active" as const,
            }
          : g,
      ),
    };
    return appendAlignment(next, {
      kind: "steer",
      summary: `Steering Focus「${title}」${input.revision ? `：${input.revision}` : ""}`.slice(
        0,
        240,
      ),
    });
  }
  const goal: FocusGoal = {
    id: `focus_${now.toString(36)}`,
    title,
    detail: input.detail?.trim().slice(0, 400) || undefined,
    createdAt: now,
    updatedAt: now,
    status: "active",
    revision: input.revision?.trim().slice(0, 200) || undefined,
  };
  return { ...state, focusGoals: [goal, ...state.focusGoals].slice(0, 20) };
}

export function setFocusStatus(
  state: PersonalAgentState,
  id: string,
  status: FocusGoal["status"],
): PersonalAgentState {
  return {
    ...state,
    focusGoals: state.focusGoals.map((g) =>
      g.id === id ? { ...g, status, updatedAt: Date.now() } : g,
    ),
  };
}

/** Steering: revise resident Focus without dropping it. */
export function steerFocus(
  state: PersonalAgentState,
  id: string,
  revision: string,
): PersonalAgentState {
  const text = revision.trim().slice(0, 200);
  if (!text) return state;
  const goal = state.focusGoals.find((g) => g.id === id);
  if (!goal) return state;
  return upsertFocusGoal(state, {
    id,
    title: goal.title,
    detail: goal.detail,
    revision: text,
  });
}

/**
 * Event-driven checkpoint: persist progress so faults don't lose work;
 * same eventId is ignored to avoid duplicate side effects.
 */
export function applyFocusEvent(
  state: PersonalAgentState,
  input: { focusId: string; eventId: string; checkpoint: string },
): PersonalAgentState {
  const eventId = input.eventId.trim().slice(0, 80);
  const checkpoint = input.checkpoint.trim().slice(0, 400);
  if (!eventId || !checkpoint) return state;
  const goal = state.focusGoals.find((g) => g.id === input.focusId);
  if (!goal) return state;
  if (goal.lastEventId === eventId) return state; // 不重
  return {
    ...state,
    lastEventAt: Date.now(),
    focusGoals: state.focusGoals.map((g) =>
      g.id === input.focusId
        ? {
            ...g,
            checkpoint,
            lastEventId: eventId,
            updatedAt: Date.now(),
          }
        : g,
    ),
  };
}

export function appendAlignment(
  state: PersonalAgentState,
  input: Omit<AlignmentSignal, "id" | "grantsAuthorization" | "createdAt"> & {
    createdAt?: number;
  },
): PersonalAgentState {
  const signal: AlignmentSignal = {
    id: `align_${Date.now().toString(36)}`,
    kind: input.kind,
    summary: input.summary.trim().slice(0, 240),
    createdAt: input.createdAt ?? Date.now(),
    grantsAuthorization: false,
  };
  if (!signal.summary) return state;
  return {
    ...state,
    alignment: [signal, ...state.alignment].slice(0, 40),
  };
}

export function recordDiaryAlignment(
  state: PersonalAgentState,
  diarySummary: string,
): PersonalAgentState {
  return appendAlignment(state, {
    kind: "diary",
    summary: diarySummary.slice(0, 240),
  });
}

export function knowledgeKindLabel(kind: KnowledgeKind): string {
  switch (kind) {
    case "preference":
      return "偏好";
    case "situational":
      return "情景经验";
    case "skill":
      return "Skills";
  }
}

/**
 * Upsert knowledge material from long-term expression / confirmation.
 * Influences plans only — never authorization.
 */
export function upsertKnowledge(
  state: PersonalAgentState,
  input: {
    id?: string;
    kind: KnowledgeKind;
    content: string;
    confirmed?: boolean;
  },
): PersonalAgentState {
  const content = input.content.trim().slice(0, 400);
  if (!content) return state;
  const now = Date.now();
  if (input.id) {
    return {
      ...state,
      knowledge: state.knowledge.map((k) =>
        k.id === input.id
          ? {
              ...k,
              kind: input.kind,
              content,
              confirmed: input.confirmed ?? k.confirmed,
              updatedAt: now,
              grantsAuthorization: false as const,
            }
          : k,
      ),
    };
  }
  const row: KnowledgeMaterial = {
    id: `know_${now.toString(36)}`,
    kind: input.kind,
    content,
    confirmed: input.confirmed !== false,
    createdAt: now,
    updatedAt: now,
    grantsAuthorization: false,
  };
  return {
    ...state,
    knowledge: [row, ...state.knowledge].slice(0, 60),
  };
}

export function removeKnowledge(
  state: PersonalAgentState,
  id: string,
): PersonalAgentState {
  return {
    ...state,
    knowledge: state.knowledge.filter((k) => k.id !== id),
  };
}

export function confirmKnowledge(
  state: PersonalAgentState,
  id: string,
  confirmed = true,
): PersonalAgentState {
  return {
    ...state,
    knowledge: state.knowledge.map((k) =>
      k.id === id
        ? { ...k, confirmed, updatedAt: Date.now(), grantsAuthorization: false as const }
        : k,
    ),
  };
}

/** Hard stop all proactive intervention (constraint 4). */
export function stopProactivity(state: PersonalAgentState): PersonalAgentState {
  const next = {
    ...state,
    stopped: true,
    proactivity: "off" as const,
    actions: state.actions.map((a) =>
      a.status === "proposed" || a.status === "authorized" || a.status === "running"
        ? { ...a, status: "stopped" as const, stoppedAt: Date.now(), updatedAt: Date.now() }
        : a,
    ),
  };
  return appendAlignment(next, {
    kind: "stop",
    summary: "用户叫停主动介入；待明确放行前不再提醒/建议/代办。",
  });
}

export function resumeProactivity(
  state: PersonalAgentState,
  level: ProactivityLevel = "suggest",
): PersonalAgentState {
  return {
    ...state,
    stopped: false,
    proactivity: level === "off" ? "remind" : level,
  };
}

export function proposeAction(
  state: PersonalAgentState,
  input: { intent: string; focusId?: string; idempotencyKey: string },
): PersonalAgentState {
  const key = input.idempotencyKey.trim().slice(0, 80);
  const intent = input.intent.trim().slice(0, 240);
  if (!key || !intent) return state;
  if (state.actions.some((a) => a.idempotencyKey === key)) return state; // 不重
  const now = Date.now();
  const action: ControllableAction = {
    id: `act_${now.toString(36)}`,
    focusId: input.focusId,
    intent,
    status: "proposed",
    createdAt: now,
    updatedAt: now,
    idempotencyKey: key,
  };
  return { ...state, actions: [action, ...state.actions].slice(0, 40) };
}

/** Explicit user authorize — memory/alignment never does this. */
export function authorizeAction(
  state: PersonalAgentState,
  actionId: string,
): PersonalAgentState {
  const now = Date.now();
  return {
    ...state,
    actions: state.actions.map((a) =>
      a.id === actionId && a.status === "proposed"
        ? { ...a, status: "authorized", authorizedAt: now, updatedAt: now }
        : a,
    ),
  };
}

export function stopAction(state: PersonalAgentState, actionId: string): PersonalAgentState {
  const now = Date.now();
  const next = {
    ...state,
    actions: state.actions.map((a) =>
      a.id === actionId && a.status !== "done" && a.status !== "stopped"
        ? { ...a, status: "stopped" as const, stoppedAt: now, updatedAt: now }
        : a,
    ),
  };
  return appendAlignment(next, {
    kind: "stop",
    summary: `叫停行动 ${actionId}`,
  });
}

export function proactivityLabel(level: ProactivityLevel): string {
  switch (level) {
    case "off":
      return "关闭主动";
    case "remind":
      return "仅提醒";
    case "suggest":
      return "可建议";
    case "act":
      return "可代办（需放行）";
  }
}

export function proactivityRank(level: ProactivityLevel): number {
  return { off: 0, remind: 1, suggest: 2, act: 3 }[level];
}

export function canIntervene(
  state: PersonalAgentState,
  desired: Exclude<ProactivityLevel, "off">,
): boolean {
  if (state.stopped || state.proactivity === "off") return false;
  if (proactivityRank(desired) > proactivityRank(state.proactivity)) return false;
  if (desired === "act" && state.actGateEnabled) {
    // Memory/alignment never auto-authorizes act.
    return false;
  }
  return true;
}

/** Deterministic fixed prefix for Prefix Caching (no wall-clock). */
export function buildFixedPrefixBrief(): string {
  return [
    "【固定前缀 · Prefix Caching · 不得写入当前时间】",
    PA_CLIENT_ROLE,
    "【Personal Agents 硬约束】",
    ...PA_HARD_CONSTRAINTS.map((c, i) => `${i + 1}. ${c.title}：${c.body}`),
    `6. ${PA_MEMORY_BOUNDARY.title}：${PA_MEMORY_BOUNDARY.body}`,
    `7. ${PA_ARCHITECTURE_BOUNDARY.title}：${PA_ARCHITECTURE_BOUNDARY.body}`,
    `8. ${PA_CONTEXT_ENGINEERING.title}：Prefix Caching — ${PA_CONTEXT_ENGINEERING.prefixCaching}`,
    `Offloading — ${PA_CONTEXT_ENGINEERING.offloading}`,
    `Fewer Later Summaries — ${PA_CONTEXT_ENGINEERING.fewerLaterSummaries}`,
    `9. ${PA_ALWAYS_ON_SUMMARY.title}：${PA_ALWAYS_ON_SUMMARY.persistentForm}`,
    PA_ALWAYS_ON_SUMMARY.executionBoundary,
    PA_ALWAYS_ON_SUMMARY.authorizationControl,
    PA_ALWAYS_ON_SUMMARY.personalAlignment,
    PA_ALWAYS_ON_SUMMARY.harnessModelCodesign,
    "【执行依据声明】本上下文是派生物，不能作执行依据；Admission 与工具结果以服务端权威状态为准。尾部附记优先于快照。未知≠未发生。",
  ].join("\n");
}

export function buildHardConstraintsBrief(): string {
  return buildFixedPrefixBrief();
}

/** Variable tail: time / focus deltas / new input — append only. */
export function buildContextTailBrief(
  state: PersonalAgentState,
  opts?: { nowIso?: string; newInput?: string },
): string {
  const parts = ["【尾部 · 附记优先于快照】"];
  if (opts?.nowIso) parts.push(`当前时间：${opts.nowIso}`);
  if (state.stopped) {
    parts.push("控制附记：用户已叫停；不要提醒/建议/代办。");
  } else {
    parts.push(`控制附记：proactivity=${state.proactivity}; act_gate=${state.actGateEnabled}`);
  }
  const focus = buildFocusBrief(state);
  if (focus) parts.push(focus);
  const knowledge = buildKnowledgeBrief(state);
  if (knowledge) {
    parts.push(knowledge);
    parts.push("（知识以指针/摘要进入主上下文；全文可 Offload）");
  }
  const align = buildAlignmentBrief(state);
  if (align) parts.push(align);
  const pro = buildProactivityBrief(state);
  if (pro) parts.push(pro);
  const actions = buildActionsBrief(state);
  if (actions) parts.push(actions);
  if (opts?.newInput?.trim()) {
    parts.push("【新输入】");
    parts.push(opts.newInput.trim().slice(0, 1000));
  }
  parts.push("提醒：事实与授权以服务端权威 task/action/control 为准，不凭摘要声称已完成外部副作用。");
  return parts.join("\n");
}

export function buildFocusBrief(state: PersonalAgentState): string {
  const active = activeFocusGoals(state);
  if (!active.length) return "";
  const lines = active.slice(0, 5).map((g, i) => {
    const rev = g.revision ? `（Steering：${g.revision}）` : "";
    const detail = g.detail ? ` — ${g.detail}` : "";
    const cp = g.checkpoint ? `｜进度：${g.checkpoint}` : "";
    return `${i + 1}. ${g.title}${detail}${rev}${cp}`;
  });
  return [
    "【持续委托 Focus · 用户离开后常驻 · 随时接受 Steering】",
    "当前委托（一条路不通就换路；故障后从 checkpoint 续跑，勿重复已做副作用）：",
    ...lines,
  ].join("\n");
}

export function buildKnowledgeBrief(state: PersonalAgentState): string {
  const rows = state.knowledge.filter((k) => k.confirmed).slice(0, 10);
  if (!rows.length) return "";
  const lines = rows.map(
    (k) => `- [${knowledgeKindLabel(k.kind)}] ${k.content}`,
  );
  return [
    "【知识材料 · 偏好 / 情景经验 / Skills】",
    "来自用户长期表达与确认；记录怎样办才合这个人的意。",
    "只能影响方案，不能产生授权。不得据此自行放行代办或改匹配状态。",
    ...lines,
  ].join("\n");
}

export function buildAlignmentBrief(state: PersonalAgentState): string {
  const recent = state.alignment.slice(0, 8);
  const parts = [
    "【个人对齐 · 越积越准、不越积越偏 · 记忆不授权】",
    PA_MEMORY_BOUNDARY.body,
  ];
  if (recent.length) {
    parts.push("近期信号（日记/批准/拒绝/修改/Steering/叫停）：");
    parts.push(...recent.map((a) => `- (${a.kind}) ${a.summary}`));
  }
  return parts.join("\n");
}

export function buildProactivityBrief(state: PersonalAgentState): string {
  if (state.stopped) {
    return "【可控主动】用户已叫停；在明确放行前不要提醒/建议/代办。";
  }
  return [
    "【可控主动 · 先读懂局面】",
    `当前允许深度：${proactivityLabel(state.proactivity)}。`,
    "介入前先理解事情状态、用户角色与责任归属；提醒 < 建议 < 代办，代办须明确放行；用户可随时叫停。",
    "Always-on：几天没打开也仍清楚 Focus、checkpoint 与对齐信号。",
  ].join("\n");
}

export function buildActionsBrief(state: PersonalAgentState): string {
  const open = state.actions.filter((a) =>
    ["proposed", "authorized", "running"].includes(a.status),
  );
  if (!open.length) return "";
  const lines = open.slice(0, 5).map((a) => `- [${a.status}] ${a.intent} (key=${a.idempotencyKey})`);
  return [
    "【可控行动账本 · 模型决策须成可控行动】",
    "仅 authorized 可执行；proposed 等待放行；stopped/failed 勿重做同 idempotencyKey。",
    ...lines,
  ].join("\n");
}

/**
 * Append Personal Agent runtime context onto companion agent_brief.
 * Uses Prefix Caching shape: stable prefix + variable tail.
 * Client display/cache only — server remains authoritative.
 */
export function enrichAgentBrief(
  baseBrief: string,
  state: PersonalAgentState,
  opts?: { nowIso?: string; newInput?: string },
): string {
  const parts = [
    buildFixedPrefixBrief(),
    baseBrief.trim(),
    buildContextTailBrief(state, opts),
  ].filter(Boolean);
  return parts.join("\n\n").slice(0, 2000);
}

export type ProactiveNudge = {
  level: "remind" | "suggest";
  text: string;
  focusId?: string;
};

export function maybeBuildVisibilityNudge(
  state: PersonalAgentState,
  now = Date.now(),
): ProactiveNudge | null {
  if (!canIntervene(state, "remind")) return null;
  const cooldownMs = 6 * 60 * 60 * 1000;
  if (state.lastNudgeAt && now - state.lastNudgeAt < cooldownMs) return null;
  const focus = activeFocusGoals(state)[0];
  if (!focus) return null;
  const ageDays = Math.max(0, Math.floor((now - focus.updatedAt) / (24 * 60 * 60 * 1000)));
  if (ageDays < 1 && state.alignment.length === 0) return null;

  if (canIntervene(state, "suggest")) {
    return {
      level: "suggest",
      focusId: focus.id,
      text: `Focus「${focus.title}」已常驻${ageDays || 1}天${focus.checkpoint ? `（进度：${focus.checkpoint}）` : ""}。可 Steering 改要求，或换一条推进路径。`,
    };
  }
  return {
    level: "remind",
    focusId: focus.id,
    text: `提醒：委托「${focus.title}」仍在。随时可 Steering 或叫停。`,
  };
}

export function markNudgeShown(state: PersonalAgentState, at = Date.now()): PersonalAgentState {
  return { ...state, lastNudgeAt: at, lastEventAt: at };
}

export function markEvent(state: PersonalAgentState, at = Date.now()): PersonalAgentState {
  return { ...state, lastEventAt: at };
}
