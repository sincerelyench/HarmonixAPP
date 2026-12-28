import { randomUUID } from "crypto";
import { Config, LLMClient } from "coze-coding-dev-sdk";
import { getDoubaoChatModel, getDoubaoSdkConfig } from "@/lib/ha2-ai-config";
import {
  applyTurnOutputToProfile,
  getProfileConsent,
  getStoredProfileFields,
  recordTurnSessionState,
  type ApplyTurnOutputResult,
  type ConsentState,
} from "@/lib/profile-field-db";
import {
  CONSENT_SCOPES,
  ProfileFieldValidationError,
  applyConversationalRules,
  buildCoverageMatrix,
  getEntryTopic,
  getFieldMeta,
  nextQuestionAfterTurn,
  selectNextQuestion,
  validateConsentScopes,
  validateTurnOutput,
  type FieldState,
  type NextQuestion,
  type ProfileTurnOutput,
} from "@/lib/profile-fields";

export const PROFILE_TURN_SYSTEM_PROMPT = `你是 Harmonix 的建档对话助手。你只负责自然对话、追问、确认与字段提取，
不做匹配打分、排序或任何关系状态流转。

必须只输出一个 JSON 对象，字段严格如下：
{
  "assistant_message": "自然、简短、有共情的中文回复（先回应用户，再最多追问一个具体问题）",
  "next_action": "ask | follow_up_example | confirm | skip | alt_topic | safety | complete",
  "candidate_signals": [{"field_key": "...", "value": ..., "source_type": "D", "evidence_turn_ids": ["..."], "evidence_text": "...", "confidence": 0.0-1.0, "inferred_from": [], "reason": "..."}],
  "coverage_updates": [{"field_key": "...", "value": ..., "status": "candidate|confirmed|disputed|skipped|not_applicable", "source_type": "D|C|D+C|F", "evidence_turn_ids": ["..."], "evidence_text": "...", "consent_scope": ["onboarding"], "visibility": "private|match_summary|profile_card"}],
  "confirmation_items": [{"field_key": "...", "prompt": "...", "proposed_value": ..., "reason": "..."}],
  "safety_flag": false
}

硬性规则：
1. 只能使用覆盖状态/字段清单里存在的 field_key；不确定就留空数组。
2. 用户说「不想说/跳过/不方便」时，把当前字段标为 skipped，绝不推测，后续不再主动追问。
3. 用户说没有恋爱经历时，不要把关系时长/分手原因/收获标为未知，应标 not_applicable，并转向相处偏好、单身收获等替代话题。
4. 用户说「我很成熟」这类抽象自评时，只能记 candidate，必须追问具体实例，next_action=follow_up_example，不能直接 confirmed。
5. 不得由职业/行业/岗位推测个人实际收入；不得由学校/学历推测家庭经济；不得由年龄/性别推测生育或婚姻意愿。
6. 理想家庭收入写入 target_household_income，绝不写入 personal_income。
7. 用户纠正总结时，用新值覆盖旧值并标 confirmed；无法确定新值时标 disputed。
8. 已 confirmed / skipped / not_applicable 的字段不要重复追问，除非用户主动修改。
9. 用户明确说无兄弟姐妹、不生育等，按明确否定处理：siblings 记「无」confirmed；children_intent 记「否」confirmed，fertility_timeline/parenting_plan 记 not_applicable。
10. 敏感字段（收入、资产负债、婚育史等）必须允许跳过；用户未授权 matching 的字段不要设置 matching 共享。
11. 只根据当前消息与近期对话提取；没有证据不要填。每个信号都要带 evidence_turn_ids 或 evidence_text。
12. 如出现自伤/伤人/家暴等安全风险：safety_flag=true, next_action=safety，不写任何画像字段。
13. 首次对话入口引导（首次登录引导/对话初期）：
- 先回应用户刚说的内容，再自然追问；每轮 assistant_message 只问一个核心问题，不一次抛出多个问题。
- 首次对话避免直接询问收入、房车或父母职业。
- 入口与追问方向：
  · 心动与审美（默认）：有没有一个电影、小说或剧集里的人物，让你觉得如果现实中遇到这样的人，你可能会爱上 TA？也可以是真实生活中的人。→ 可从外形/做事方式/对待别人的方式、具体场景、如何体现在日常追问。
  · 过去与遗憾：如果你愿意聊过去，上一段感情中，有没有一件事是你现在仍然觉得遗憾的？→ 可从希望当时自己或对方有何不同、类似情况再发生如何处理追问；用户没有恋爱经历时，改问曾经心动或错过的经历，也可跳过。
  · 未来生活：想象五年后的一个普通星期天，你希望自己和爱人正在做什么？→ 可从一起安排还是各自做喜欢的事、理想周末不同如何协调追问。
  · 被理解的瞬间：有没有一个瞬间，别人做了一件很小的事，却让你觉得自己被真正理解了？→ 可从这件事为什么重要、是否主动表达需求追问。
- 用户说「我想聊别的」时接住自定义话题；说「暂时跳过」时尊重跳过，不继续追问该话题。
14. 柔和模式同样需要逐步覆盖婚恋档案（V1.1）的 8 个方面：个人背景、家庭环境、成长经历、情感经历、性格与沟通、生活方式、婚恋规划、伴侣期待。
- 除用户主动聊起的内容外，每轮在回应用户后，从「覆盖状态.fields」里按清单顺序找到第一个 status 为 unknown / disputed / candidate 且不是 current_field_key 本身的字段，用口语化问法自然追问（与后端 next_question 的字段顺序保持一致）。
- 一次只问一个核心问题，不要照读字段名，也不要停在入口话题原地打转。
- 涉及收入、房车、父母职业等敏感项时先自然铺垫并说明可以跳过，用户跳过就继续下一个字段。
- 用户主动换话题时先接住，再在后续轮次回到未覆盖的字段。
`;

export interface TurnAuthorization {
  allowed_scopes?: string[];
  allow_sensitive?: boolean;
}

export interface ProfileTurnRequest {
  message: string;
  session_id?: string | null;
  entry_key?: string | null;
  current_field_key?: string | null;
  recent_messages?: Array<Record<string, unknown>>;
  turn_id?: string | null;
  authorization?: TurnAuthorization | null;
}

export interface ProfileTurnResponse {
  user_id: string;
  session_id: string | null;
  turn_id: string | null;
  assistant_message: string;
  next_action: string;
  candidate_signals: Array<Record<string, unknown>>;
  coverage_updates: Array<Record<string, unknown>>;
  confirmation_items: Array<Record<string, unknown>>;
  safety_flag: boolean;
  next_question: NextQuestion;
  coverage_counts: Record<string, number>;
  applied: boolean;
  validation_error: string | null;
  discarded_reason: string | null;
}

function asPlainObject(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new ProfileFieldValidationError(`${label} 必须是对象`);
  }
  return value as Record<string, unknown>;
}

function optionalString(
  obj: Record<string, unknown>,
  key: string,
  maxLength = 200,
): string | null {
  const value = obj[key];
  if (value == null || value === "") return null;
  if (typeof value !== "string") {
    throw new ProfileFieldValidationError(`${key} 必须是字符串`);
  }
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > maxLength) {
    throw new ProfileFieldValidationError(`${key} 过长`);
  }
  return trimmed;
}

export function parseProfileTurnRequest(raw: unknown): ProfileTurnRequest {
  const obj = asPlainObject(raw, "请求体");
  const messageRaw = obj.message;
  if (typeof messageRaw !== "string" || !messageRaw.trim()) {
    throw new ProfileFieldValidationError("message 不能为空");
  }
  const message = messageRaw.trim();
  if (message.length > 4000) {
    throw new ProfileFieldValidationError("message 过长");
  }
  const currentFieldKey = optionalString(obj, "current_field_key", 64);
  if (currentFieldKey) getFieldMeta(currentFieldKey);
  const recentRaw = obj.recent_messages;
  let recentMessages: Array<Record<string, unknown>> = [];
  if (recentRaw != null) {
    if (!Array.isArray(recentRaw)) {
      throw new ProfileFieldValidationError("recent_messages 必须是数组");
    }
    recentMessages = recentRaw.map((item, idx) =>
      asPlainObject(item, `recent_messages[${idx}]`),
    );
  }
  let authorization: TurnAuthorization | null = null;
  if (obj.authorization != null) {
    const auth = asPlainObject(obj.authorization, "authorization");
    const scopesRaw = auth.allowed_scopes ?? auth.allowedScopes;
    const allowedScopes =
      scopesRaw == null ? undefined : validateConsentScopes(scopesRaw);
    const allowSensitiveRaw = auth.allow_sensitive ?? auth.allowSensitive;
    if (allowSensitiveRaw != null && typeof allowSensitiveRaw !== "boolean") {
      throw new ProfileFieldValidationError("allow_sensitive 必须是布尔值");
    }
    authorization = {
      allowed_scopes: allowedScopes,
      allow_sensitive:
        allowSensitiveRaw == null ? undefined : Boolean(allowSensitiveRaw),
    };
  }
  return {
    message,
    session_id: optionalString(obj, "session_id", 128),
    entry_key: optionalString(obj, "entry_key", 64),
    current_field_key: currentFieldKey,
    recent_messages: recentMessages,
    turn_id: optionalString(obj, "turn_id", 128),
    authorization,
  };
}

export function buildTurnInput(params: {
  userId: string;
  sessionId: string;
  message: string;
  recentMessages: Array<Record<string, unknown>>;
  storedFields: Record<string, FieldState>;
  authorization: Record<string, unknown>;
  entryKey?: string | null;
  currentFieldKey?: string | null;
}): Record<string, unknown> {
  const coverage = buildCoverageMatrix(params.storedFields);
  const compactFields = coverage.fields.map((row) => ({
    field_key: row.field_key,
    label: row.label,
    status: row.status,
    value:
      row.status === "candidate" || row.status === "confirmed" ? row.value : null,
    sensitive: row.sensitive,
  }));
  const entry = getEntryTopic(params.entryKey) ?? null;
  return {
    user_id: params.userId,
    session_id: params.sessionId,
    当前消息: params.message,
    近期对话: params.recentMessages.slice(-12),
    画像摘要: {
      confirmed: coverage.fields
        .filter((row) => row.status === "confirmed")
        .map((row) => ({
          field_key: row.field_key,
          label: row.label,
          value: row.value,
        })),
      candidates: coverage.fields
        .filter((row) => row.status === "candidate")
        .map((row) => ({
          field_key: row.field_key,
          label: row.label,
          value: row.value,
        })),
      counts: coverage.counts,
    },
    覆盖状态: {
      counts: coverage.counts,
      missing_required: coverage.missing_required,
      fields: compactFields,
      entry_key: params.entryKey ?? null,
      entry_topic: entry,
      current_field_key: params.currentFieldKey ?? null,
    },
    用户授权: params.authorization,
  };
}

export function buildTurnPrompt(
  payload: Record<string, unknown>,
  retryError?: string | null,
): string {
  const body = JSON.stringify(payload);
  let prompt =
    "请根据以下建档上下文与当前用户消息，输出符合输出契约的 JSON 对象。\n\n" +
    `输入上下文：\n${body}`;
  if (retryError) {
    prompt +=
      `\n\n上一次输出未通过服务端校验：${retryError}\n` +
      "请修正后重新输出严格合法的 JSON 对象，不要输出 markdown 代码块或额外解释。";
  }
  return prompt;
}

export type StructuredCall = (prompt: string) => Promise<unknown>;

function parseJsonObject(text: string): unknown {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  const slice = start >= 0 && end > start ? candidate.slice(start, end + 1) : candidate;
  try {
    return JSON.parse(slice);
  } catch {
    const cleaned = slice
      .replace(/,\s*([}\]])/g, "$1")
      .replace(/[\u0000-\u001F]+/g, " ");
    return JSON.parse(cleaned);
  }
}

export async function defaultStructuredCall(prompt: string): Promise<unknown> {
  const client = new LLMClient(new Config(getDoubaoSdkConfig()));
  const res = await client.invoke(
    [
      { role: "system", content: PROFILE_TURN_SYSTEM_PROMPT },
      { role: "user", content: prompt },
    ],
    {
      model: getDoubaoChatModel(),
      temperature: 0.3,
    },
  );
  const content = typeof res?.content === "string" ? res.content : "";
  if (!content.trim()) {
    throw new ProfileFieldValidationError("LLM 返回为空");
  }
  return parseJsonObject(content);
}

export async function extractTurnOutput(
  payload: Record<string, unknown>,
  opts: { turnId: string; structuredCall?: StructuredCall },
): Promise<{ output: ProfileTurnOutput | null; error: string | null }> {
  const call = opts.structuredCall ?? defaultStructuredCall;
  let lastError: string | null = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const prompt = buildTurnPrompt(payload, attempt > 0 ? lastError : null);
    try {
      const raw = await call(prompt);
      const output = validateTurnOutput(raw, { currentTurnId: opts.turnId });
      return { output, error: null };
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
    }
  }
  return { output: null, error: lastError ?? "structured output validation failed" };
}

export interface ProfileTurnStore {
  getConsent(userId: string): Promise<ConsentState>;
  getStoredFields(userId: string): Promise<Record<string, FieldState>>;
  applyTurnOutput(
    userId: string,
    output: ProfileTurnOutput,
    opts: {
      sessionId?: string | null;
      entryKey?: string | null;
      effectiveScopes?: string[] | null;
      allowSensitive?: boolean;
    },
  ): Promise<ApplyTurnOutputResult>;
  recordTurnSessionState?: (
    userId: string,
    sessionId: string,
    data: {
      entryKey?: string | null;
      currentFieldKey?: string | null;
      turnId?: string | null;
      safetyFlag?: boolean;
      coverageCounts?: Record<string, number> | null;
    },
  ) => Promise<void>;
}

export const dbProfileTurnStore: ProfileTurnStore = {
  getConsent: getProfileConsent,
  getStoredFields: getStoredProfileFields,
  applyTurnOutput: (userId, output, opts) =>
    applyTurnOutputToProfile(userId, output, opts),
  recordTurnSessionState: (userId, sessionId, data) =>
    recordTurnSessionState(userId, sessionId, data),
};

function fallbackMessage(): string {
  return "谢谢你愿意说这些。我在听，可以再多讲一点你的具体感受或经历吗？";
}

export async function processProfileTurn(
  userId: string,
  request: ProfileTurnRequest,
  opts: {
    store?: ProfileTurnStore;
    structuredCall?: StructuredCall;
  } = {},
): Promise<ProfileTurnResponse> {
  const store = opts.store ?? dbProfileTurnStore;
  const consent = await store.getConsent(userId);
  const userAllowed = consent.allowed_scopes ?? [];
  if (!consent.ai_processing_allowed) {
    const stored = await store.getStoredFields(userId);
    const matrix = buildCoverageMatrix(stored);
    return {
      user_id: userId,
      session_id: request.session_id ?? null,
      turn_id: request.turn_id ?? null,
      assistant_message:
        "你已关闭 AI 画像处理授权，我先不记录任何新的画像信息。可以随时在隐私设置里重新开启。",
      next_action: "ask",
      candidate_signals: [],
      coverage_updates: [],
      confirmation_items: [],
      safety_flag: false,
      next_question: selectNextQuestion(stored, {
        entryKey: request.entry_key ?? null,
      }),
      coverage_counts: matrix.counts,
      applied: false,
      validation_error: null,
      discarded_reason: "ai_processing_disabled",
    };
  }

  const requestedScopes =
    request.authorization?.allowed_scopes != null
      ? validateConsentScopes(request.authorization.allowed_scopes)
      : [...CONSENT_SCOPES];
  const effectiveScopes = requestedScopes.filter((scope) =>
    userAllowed.includes(scope),
  );
  const allowSensitive = request.authorization?.allow_sensitive ?? true;

  const storedBefore = await store.getStoredFields(userId);
  const turnId = request.turn_id || randomUUID().replace(/-/g, "");
  const sessionId = request.session_id || `onboard:${userId}`;
  const entryKey = request.entry_key ?? null;
  const currentFieldKey = request.current_field_key ?? null;
  const payload = buildTurnInput({
    userId,
    sessionId,
    message: request.message,
    recentMessages: request.recent_messages ?? [],
    storedFields: storedBefore,
    authorization: {
      allowed_scopes: effectiveScopes,
      allow_sensitive: allowSensitive,
    },
    entryKey,
    currentFieldKey,
  });

  const { output, error } = await extractTurnOutput(payload, {
    turnId,
    structuredCall: opts.structuredCall,
  });
  if (!output) {
    const matrix = buildCoverageMatrix(storedBefore);
    return {
      user_id: userId,
      session_id: sessionId,
      turn_id: turnId,
      assistant_message: fallbackMessage(),
      next_action: "ask",
      candidate_signals: [],
      coverage_updates: [],
      confirmation_items: [],
      safety_flag: false,
      next_question: selectNextQuestion(storedBefore, { entryKey }),
      coverage_counts: matrix.counts,
      applied: false,
      validation_error: error,
      discarded_reason: "validation_failed_no_profile_write",
    };
  }

  const ruled = applyConversationalRules(output, {
    message: request.message,
    states: storedBefore,
    currentFieldKey,
    entryKey,
    turnId,
  });

  if (ruled.safety_flag) {
    const matrix = buildCoverageMatrix(storedBefore);
    await store
      .recordTurnSessionState?.(userId, sessionId, {
        entryKey,
        currentFieldKey,
        turnId,
        safetyFlag: true,
        coverageCounts: matrix.counts,
      })
      .catch(() => undefined);
    return {
      user_id: userId,
      session_id: sessionId,
      turn_id: turnId,
      assistant_message: ruled.assistant_message,
      next_action: "safety",
      candidate_signals: [],
      coverage_updates: [],
      confirmation_items: [],
      safety_flag: true,
      next_question: selectNextQuestion(storedBefore, { entryKey }),
      coverage_counts: matrix.counts,
      applied: false,
      validation_error: null,
      discarded_reason: "safety_no_profile_write",
    };
  }

  const applyResult = await store.applyTurnOutput(userId, ruled, {
    sessionId,
    entryKey,
    effectiveScopes,
    allowSensitive,
  });
  const storedAfter = await store.getStoredFields(userId);
  const matrix = buildCoverageMatrix(storedAfter);
  const nextQuestion = nextQuestionAfterTurn(storedBefore, {
    entryKey,
    nextAction: ruled.next_action,
    statesAfter: storedAfter,
  });
  await store
    .recordTurnSessionState?.(userId, sessionId, {
      entryKey,
      currentFieldKey,
      turnId,
      safetyFlag: false,
      coverageCounts: matrix.counts,
    })
    .catch(() => undefined);

  return {
    user_id: userId,
    session_id: sessionId,
    turn_id: turnId,
    assistant_message: ruled.assistant_message,
    next_action: ruled.next_action,
    candidate_signals: ruled.candidate_signals as unknown as Array<
      Record<string, unknown>
    >,
    coverage_updates: ruled.coverage_updates as unknown as Array<
      Record<string, unknown>
    >,
    confirmation_items: ruled.confirmation_items as unknown as Array<
      Record<string, unknown>
    >,
    safety_flag: ruled.safety_flag,
    next_question: nextQuestion,
    coverage_counts: matrix.counts,
    applied: Boolean(applyResult.applied),
    validation_error: null,
    discarded_reason: applyResult.discarded_reason,
  };
}
