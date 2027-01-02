import registryJson from "../data/profile_fields_v1_1.json";

export type FieldStatus =
  | "unknown"
  | "candidate"
  | "confirmed"
  | "disputed"
  | "skipped"
  | "not_applicable";

export type SourceType = "D" | "C" | "D+C" | "F" | "C_derived";
export type Visibility = "private" | "match_summary" | "profile_card";
export type ConsentScope = "onboarding" | "matching" | "ai_coaching";
export type NextAction =
  | "ask"
  | "follow_up_example"
  | "confirm"
  | "skip"
  | "alt_topic"
  | "safety"
  | "complete";

export interface FieldMeta {
  field_key: string;
  question_no: string;
  label: string;
  profile_layer: "O" | "A" | "F";
  value_type: string;
  extra?: { min?: number; max?: number };
  sensitive: boolean;
  skippable: boolean;
  required: boolean;
  optional: boolean;
  visibility: Visibility;
  default_consent_scope: ConsentScope[];
  forbidden_inferences: string[];
  prompt: string;
}

export interface EntryTopic {
  entry_key: string;
  label: string;
  opening_question: string;
  target_fields: string[];
  never_open_with: string[];
  followup_strategy: string;
}

export interface Registry {
  version: string;
  required_field_count: number;
  optional_field_count: number;
  statuses: FieldStatus[];
  source_types: SourceType[];
  visibilities: Visibility[];
  consent_scopes: ConsentScope[];
  next_actions: NextAction[];
  fields: FieldMeta[];
  entry_topics: EntryTopic[];
}

const registry = registryJson as unknown as Registry;

export const STATUSES: FieldStatus[] = [
  "unknown",
  "candidate",
  "confirmed",
  "disputed",
  "skipped",
  "not_applicable",
];
export const SOURCE_TYPES: SourceType[] = ["D", "C", "D+C", "F", "C_derived"];
export const VISIBILITIES: Visibility[] = ["private", "match_summary", "profile_card"];
export const CONSENT_SCOPES: ConsentScope[] = ["onboarding", "matching", "ai_coaching"];
export const NEXT_ACTIONS: NextAction[] = [
  "ask",
  "follow_up_example",
  "confirm",
  "skip",
  "alt_topic",
  "safety",
  "complete",
];
const SETTLED = new Set<FieldStatus>(["confirmed", "skipped", "not_applicable"]);

export interface FieldState {
  field_key?: string;
  profile_layer?: string;
  value?: unknown;
  status?: FieldStatus;
  source_type?: SourceType | null;
  evidence_turn_ids?: string[];
  consent_scope?: string[];
  visibility?: Visibility | string;
  updated_at?: string | null;
  created_at?: string | null;
}

export interface CandidateSignal {
  field_key: string;
  value: unknown;
  source_type: SourceType;
  evidence_turn_ids: string[];
  evidence_text?: string | null;
  confidence?: number | null;
  inferred_from?: string[];
  reason?: string | null;
}

export interface CoverageUpdate {
  field_key: string;
  value: unknown;
  status: FieldStatus;
  source_type: SourceType;
  evidence_turn_ids: string[];
  consent_scope?: string[] | null;
  visibility?: Visibility | null;
  inferred_from?: string[];
  evidence_text?: string | null;
  note?: string | null;
}

export interface ConfirmationItem {
  field_key: string;
  prompt: string;
  proposed_value?: unknown;
  reason?: string | null;
}

export interface ProfileTurnOutput {
  assistant_message: string;
  next_action: NextAction;
  candidate_signals: CandidateSignal[];
  coverage_updates: CoverageUpdate[];
  confirmation_items: ConfirmationItem[];
  safety_flag: boolean;
}

export interface NextQuestion {
  field_key: string | null;
  question: string;
  entry_key: string | null;
  entry_followup_strategy?: string | null;
  is_confirmation: boolean;
  alternatives: string[];
  complete: boolean;
}

export class ProfileFieldValidationError extends Error {
  fieldKey?: string;
  constructor(message: string, fieldKey?: string) {
    super(message);
    this.name = "ProfileFieldValidationError";
    this.fieldKey = fieldKey;
  }
}

const fieldsByKeyMap = new Map<string, FieldMeta>();
for (const field of registry.fields) {
  fieldsByKeyMap.set(field.field_key, field);
}
const entriesByKeyMap = new Map<string, EntryTopic>();
for (const entry of registry.entry_topics) {
  entriesByKeyMap.set(entry.entry_key, entry);
}

export function loadRegistry(): Registry {
  return registry;
}

export function allFieldKeys(): string[] {
  return registry.fields.map((f) => f.field_key);
}

export function requiredFieldKeys(): string[] {
  return registry.fields.filter((f) => f.required).map((f) => f.field_key);
}

export function optionalFieldKeys(): string[] {
  return registry.fields.filter((f) => !f.required).map((f) => f.field_key);
}

export function listEntryTopics(): EntryTopic[] {
  return registry.entry_topics;
}

export function getEntryTopic(entryKey?: string | null): EntryTopic | undefined {
  if (!entryKey) return undefined;
  return entriesByKeyMap.get(entryKey);
}

export function getFieldMeta(fieldKey: string): FieldMeta {
  const meta = fieldsByKeyMap.get(fieldKey);
  if (!meta) {
    throw new ProfileFieldValidationError(`未知字段: ${fieldKey}`, fieldKey);
  }
  return meta;
}

export function hasFieldMeta(fieldKey: string): boolean {
  return fieldsByKeyMap.has(fieldKey);
}

const CN_DIGIT: Record<string, number> = {
  零: 0,
  一: 1,
  二: 2,
  两: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
  七: 7,
  八: 8,
  九: 9,
};

function parseChineseNumberToken(token: string): number | null {
  if (!token) return null;
  if (token === "十") return 10;
  if (token.startsWith("十")) {
    const ones = CN_DIGIT[token.slice(1)];
    return ones == null ? null : 10 + ones;
  }
  const tenAt = token.indexOf("十");
  if (tenAt >= 0) {
    const tens = CN_DIGIT[token.slice(0, tenAt)];
    if (tens == null) return null;
    const rest = token.slice(tenAt + 1);
    if (!rest) return tens * 10;
    const ones = CN_DIGIT[rest];
    return ones == null ? null : tens * 10 + ones;
  }
  if (token.length === 1 && CN_DIGIT[token] != null) return CN_DIGIT[token];
  return null;
}

function extractNumberFromAnswer(text: string): number | null {
  const arabic = text.match(/(\d+(?:\.\d+)?)/);
  if (arabic) {
    const num = Number(arabic[1]);
    return Number.isFinite(num) ? num : null;
  }
  const chinese = text.match(/[零一二两三四五六七八九十]{1,3}/);
  if (!chinese) return null;
  return parseChineseNumberToken(chinese[0]);
}

/** Best-effort value from the user's own sentence for the field just asked. */
export function salvageFieldValue(fieldKey: string, message: string): unknown | undefined {
  if (!hasFieldMeta(fieldKey)) return undefined;
  const text = message.trim();
  if (!text) return undefined;
  const meta = getFieldMeta(fieldKey);
  try {
    if (meta.value_type === "number") {
      const num = extractNumberFromAnswer(text);
      if (num == null) return undefined;
      return normalizeFieldValue(fieldKey, num);
    }
    if (meta.value_type === "boolean") {
      return undefined;
    }
    return normalizeFieldValue(fieldKey, text.slice(0, 2000));
  } catch {
    return undefined;
  }
}

export function isFieldStatus(value: unknown): value is FieldStatus {
  return typeof value === "string" && (STATUSES as string[]).includes(value);
}
export function isSourceType(value: unknown): value is SourceType {
  return typeof value === "string" && (SOURCE_TYPES as string[]).includes(value);
}
export function isVisibility(value: unknown): value is Visibility {
  return typeof value === "string" && (VISIBILITIES as string[]).includes(value);
}
export function validateConsentScopes(value: unknown): string[] {
  if (value == null) return [];
  const list = typeof value === "string" ? [value] : value;
  if (!Array.isArray(list)) {
    throw new ProfileFieldValidationError("consent_scope 必须是列表");
  }
  const cleaned: string[] = [];
  for (const scope of list) {
    if (typeof scope !== "string" || !(CONSENT_SCOPES as string[]).includes(scope)) {
      throw new ProfileFieldValidationError(`无效授权范围: ${String(scope)}`);
    }
    if (!cleaned.includes(scope)) cleaned.push(scope);
  }
  return cleaned;
}
export function validateVisibility(value: unknown): Visibility {
  if (!isVisibility(value)) {
    throw new ProfileFieldValidationError(`无效可见性: ${String(value)}`);
  }
  return value;
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function normalizeBoolean(value: unknown): boolean {
  if (typeof value === "boolean") return value;
  if ((value === 0 || value === 1) && typeof value === "number") return Boolean(value);
  if (typeof value === "string") {
    const text = value.trim().toLowerCase();
    if (["true", "1", "yes", "y", "有", "是", "想要", "愿意", "接受"].includes(text)) {
      return true;
    }
    if (
      ["false", "0", "no", "n", "无", "否", "不要", "不想要", "不愿意", "不接受"].includes(
        text,
      )
    ) {
      return false;
    }
  }
  throw new ProfileFieldValidationError("布尔字段值无效");
}

export function normalizeFieldValue(fieldKey: string, value: unknown): unknown {
  const meta = getFieldMeta(fieldKey);
  const type = meta.value_type || "string";
  const extra = meta.extra ?? {};
  if (type === "number") {
    if (typeof value === "boolean") {
      throw new ProfileFieldValidationError("数字字段不接受布尔值", fieldKey);
    }
    const num = Number(value);
    if (!Number.isFinite(num)) {
      throw new ProfileFieldValidationError("数字字段值无效", fieldKey);
    }
    let normalized: number = num;
    if (Number.isInteger(num)) normalized = Math.trunc(num);
    if (typeof extra.min === "number" && normalized < extra.min) {
      throw new ProfileFieldValidationError("数字字段低于最小值", fieldKey);
    }
    if (typeof extra.max === "number" && normalized > extra.max) {
      throw new ProfileFieldValidationError("数字字段超过最大值", fieldKey);
    }
    return normalized;
  }
  if (type === "boolean") {
    try {
      return normalizeBoolean(value);
    } catch {
      throw new ProfileFieldValidationError("布尔字段值无效", fieldKey);
    }
  }
  if (type === "string_list") {
    let cleaned: string[] = [];
    if (typeof value === "string") {
      cleaned = value
        .replace(/，/g, ",")
        .split(",")
        .map((part) => part.trim())
        .filter(Boolean);
    } else if (Array.isArray(value)) {
      if (!value.every((item) => ["string", "number"].includes(typeof item))) {
        throw new ProfileFieldValidationError("列表字段只能包含标量", fieldKey);
      }
      cleaned = value.map((item) => String(item).trim()).filter(Boolean);
    } else {
      throw new ProfileFieldValidationError("列表字段值无效", fieldKey);
    }
    if (cleaned.length === 0) {
      throw new ProfileFieldValidationError("列表字段不能为空", fieldKey);
    }
    return cleaned;
  }
  if (type === "json") {
    if (value === undefined || typeof value === "function") {
      throw new ProfileFieldValidationError("字段值无法序列化", fieldKey);
    }
    return value;
  }
  if (value != null && typeof value === "object") {
    throw new ProfileFieldValidationError("文本字段不接受对象或数组", fieldKey);
  }
  const text = typeof value === "boolean" ? (value ? "是" : "否") : String(value ?? "").trim();
  if (!text) throw new ProfileFieldValidationError("文本字段不能为空", fieldKey);
  if (text.length > 2000) throw new ProfileFieldValidationError("文本字段过长", fieldKey);
  return text;
}

export function checkInferenceGuard(
  fieldKey: string,
  opts: { inferredFrom?: string[]; evidenceText?: string | null } = {},
): void {
  const meta = getFieldMeta(fieldKey);
  const forbidden = new Set(meta.forbidden_inferences || []);
  const violated = (opts.inferredFrom || []).filter((src) => forbidden.has(src)).sort();
  if (violated.length > 0) {
    throw new ProfileFieldValidationError(
      `禁止由 ${violated.join(", ")} 推断 ${fieldKey}`,
      fieldKey,
    );
  }
  const text = (opts.evidenceText || "").trim();
  if (!text) return;
  if (fieldKey === "personal_income") {
    const householdMarkers = [
      "家庭收入",
      "家庭年收入",
      "两人收入",
      "夫妻收入",
      "合计收入",
      "总收入",
    ];
    const personalMarkers = ["我个人", "我月薪", "我年薪", "我的收入"];
    if (
      householdMarkers.some((m) => text.includes(m)) &&
      !personalMarkers.some((m) => text.includes(m))
    ) {
      throw new ProfileFieldValidationError(
        "理想家庭收入不得写入个人实际收入",
        fieldKey,
      );
    }
  }
  if (["financial_status", "assets_debt", "mortgage"].includes(fieldKey)) {
    const schoolMarkers = ["学校", "学历", "名校", "毕业院校"];
    const financeMarkers = ["存款", "负债", "房贷", "资产", "收入", "经济"];
    if (
      schoolMarkers.some((m) => text.includes(m)) &&
      !financeMarkers.some((m) => text.includes(m))
    ) {
      throw new ProfileFieldValidationError(
        "不得由学校或学历推测家庭经济/财务状况",
        fieldKey,
      );
    }
  }
  if (["children_intent", "fertility_timeline", "parenting_plan"].includes(fieldKey)) {
    const childMarkers = ["孩子", "生育", "生娃", "小孩", "丁克", "育儿", "怀孕", "要宝宝"];
    const ageMarkers = ["年龄", "岁数", "性别", "男生", "女生"];
    if (!childMarkers.some((m) => text.includes(m)) && ageMarkers.some((m) => text.includes(m))) {
      throw new ProfileFieldValidationError(
        "不得由年龄或性别推测生育意愿",
        fieldKey,
      );
    }
  }
}

function requirePlainObject(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new ProfileFieldValidationError(`${label} 必须是对象`);
  }
  return value as Record<string, unknown>;
}

function checkAllowedKeys(obj: Record<string, unknown>, allowed: string[], label: string) {
  for (const key of Object.keys(obj)) {
    if (!allowed.includes(key)) {
      throw new ProfileFieldValidationError(`${label} 包含未知属性: ${key}`);
    }
  }
}

export function validateTurnOutput(
  raw: unknown,
  opts: { currentTurnId?: string } = {},
): ProfileTurnOutput {
  const obj = requirePlainObject(raw, "结构化输出");
  const topKeys = [
    "assistant_message",
    "next_action",
    "candidate_signals",
    "coverage_updates",
    "confirmation_items",
    "safety_flag",
  ];
  checkAllowedKeys(obj, topKeys, "结构化输出");
  for (const key of topKeys) {
    if (!(key in obj)) {
      throw new ProfileFieldValidationError(`结构化输出缺少字段: ${key}`);
    }
  }
  const assistantMessage = obj.assistant_message;
  if (typeof assistantMessage !== "string" || !assistantMessage.trim()) {
    throw new ProfileFieldValidationError("assistant_message 不能为空");
  }
  if (typeof obj.next_action !== "string" || !(NEXT_ACTIONS as string[]).includes(obj.next_action)) {
    throw new ProfileFieldValidationError(`无效 next_action: ${String(obj.next_action)}`);
  }
  if (typeof obj.safety_flag !== "boolean") {
    throw new ProfileFieldValidationError("safety_flag 必须是布尔值");
  }
  if (!Array.isArray(obj.candidate_signals)) {
    throw new ProfileFieldValidationError("candidate_signals 必须是数组");
  }
  if (!Array.isArray(obj.coverage_updates)) {
    throw new ProfileFieldValidationError("coverage_updates 必须是数组");
  }
  if (!Array.isArray(obj.confirmation_items)) {
    throw new ProfileFieldValidationError("confirmation_items 必须是数组");
  }

  const signalKeys = [
    "field_key",
    "value",
    "source_type",
    "evidence_turn_ids",
    "evidence_text",
    "confidence",
    "inferred_from",
    "reason",
  ];
  const candidateSignals: CandidateSignal[] = [];
  obj.candidate_signals.forEach((item, idx) => {
    const sig = requirePlainObject(item, `candidate_signals[${idx}]`);
    checkAllowedKeys(sig, signalKeys, `candidate_signals[${idx}]`);
    const fieldKey = sig.field_key;
    if (typeof fieldKey !== "string") {
      throw new ProfileFieldValidationError("candidate_signals.field_key 必须是字符串");
    }
    getFieldMeta(fieldKey);
    const sourceType = (sig.source_type ?? "D") as SourceType;
    if (!isSourceType(sourceType)) {
      throw new ProfileFieldValidationError(`无效来源类型: ${String(sourceType)}`);
    }
    let evidenceIds = Array.isArray(sig.evidence_turn_ids)
      ? sig.evidence_turn_ids.map(String)
      : [];
    if (
      opts.currentTurnId &&
      ["D", "D+C", "C_derived"].includes(sourceType)
    ) {
      // Never trust model-invented turn ids: bind evidence to the real current turn.
      evidenceIds = [opts.currentTurnId];
    }
    const evidenceText =
      sig.evidence_text == null ? null : String(sig.evidence_text);
    if (sig.value === undefined || sig.value === null) {
      throw new ProfileFieldValidationError(`${fieldKey} 缺少 value`, fieldKey);
    }
    let value: unknown;
    try {
      value = normalizeFieldValue(fieldKey, sig.value);
    } catch (error) {
      if (error instanceof ProfileFieldValidationError) return;
      throw error;
    }
    const inferredFrom = Array.isArray(sig.inferred_from)
      ? sig.inferred_from.map(String)
      : [];
    checkInferenceGuard(fieldKey, { inferredFrom, evidenceText });
    if (sourceType !== "C" && evidenceIds.length === 0 && !evidenceText) {
      throw new ProfileFieldValidationError(
        "来源 D/D+C/F/C_derived 必须提供 evidence_turn_ids 或 evidence_text",
        fieldKey,
      );
    }
    let confidence: number | null | undefined = null;
    if (sig.confidence != null) {
      confidence = Number(sig.confidence);
      if (!Number.isFinite(confidence) || confidence < 0 || confidence > 1) {
        throw new ProfileFieldValidationError("confidence 必须在 0 到 1 之间", fieldKey);
      }
    }
    candidateSignals.push({
      field_key: fieldKey,
      value,
      source_type: sourceType,
      evidence_turn_ids: evidenceIds,
      evidence_text: evidenceText,
      confidence,
      inferred_from: inferredFrom,
      reason: sig.reason == null ? null : String(sig.reason),
    });
  });

  const updateKeys = [
    "field_key",
    "value",
    "status",
    "source_type",
    "evidence_turn_ids",
    "consent_scope",
    "visibility",
    "inferred_from",
    "evidence_text",
    "note",
  ];
  const coverageUpdates: CoverageUpdate[] = [];
  obj.coverage_updates.forEach((item, idx) => {
    const upd = requirePlainObject(item, `coverage_updates[${idx}]`);
    checkAllowedKeys(upd, updateKeys, `coverage_updates[${idx}]`);
    const fieldKey = upd.field_key;
    if (typeof fieldKey !== "string") {
      throw new ProfileFieldValidationError("coverage_updates.field_key 必须是字符串");
    }
    getFieldMeta(fieldKey);
    if (!isFieldStatus(upd.status)) {
      throw new ProfileFieldValidationError(`无效字段状态: ${String(upd.status)}`);
    }
    const sourceType = (upd.source_type ?? "D") as SourceType;
    if (!isSourceType(sourceType)) {
      throw new ProfileFieldValidationError(`无效来源类型: ${String(sourceType)}`);
    }
    let evidenceIds = Array.isArray(upd.evidence_turn_ids)
      ? upd.evidence_turn_ids.map(String)
      : [];
    if (
      opts.currentTurnId &&
      ["D", "D+C", "C_derived"].includes(sourceType)
    ) {
      // Never trust model-invented turn ids: bind evidence to the real current turn.
      evidenceIds = [opts.currentTurnId];
    }
    const evidenceText =
      upd.evidence_text == null ? null : String(upd.evidence_text);
    let value: unknown = upd.value ?? null;
    if (["candidate", "confirmed"].includes(upd.status)) {
      if (value === null || value === undefined) {
        throw new ProfileFieldValidationError(`状态 ${upd.status} 必须提供 value`, fieldKey);
      }
      try {
        value = normalizeFieldValue(fieldKey, value);
      } catch (error) {
        if (error instanceof ProfileFieldValidationError) return;
        throw error;
      }
    } else if (["skipped", "not_applicable", "unknown"].includes(upd.status)) {
      value = null;
    }
    const inferredFrom = Array.isArray(upd.inferred_from)
      ? upd.inferred_from.map(String)
      : [];
    checkInferenceGuard(fieldKey, { inferredFrom, evidenceText });
    if (sourceType !== "C" && evidenceIds.length === 0 && !evidenceText) {
      throw new ProfileFieldValidationError(
        "来源 D/D+C/F/C_derived 必须提供 evidence_turn_ids 或 evidence_text",
        fieldKey,
      );
    }
    let consentScope: string[] | null = null;
    if (upd.consent_scope != null) {
      consentScope = validateConsentScopes(upd.consent_scope);
    }
    let visibility: Visibility | null = null;
    if (upd.visibility != null) {
      visibility = validateVisibility(upd.visibility);
    }
    coverageUpdates.push({
      field_key: fieldKey,
      value,
      status: upd.status,
      source_type: sourceType,
      evidence_turn_ids: evidenceIds,
      consent_scope: consentScope,
      visibility,
      inferred_from: inferredFrom,
      evidence_text: evidenceText,
      note: upd.note == null ? null : String(upd.note),
    });
  });

  const confirmationItems: ConfirmationItem[] = obj.confirmation_items.map((item, idx) => {
    const conf = requirePlainObject(item, `confirmation_items[${idx}]`);
    checkAllowedKeys(
      conf,
      ["field_key", "prompt", "proposed_value", "reason"],
      `confirmation_items[${idx}]`,
    );
    if (typeof conf.field_key !== "string") {
      throw new ProfileFieldValidationError("confirmation_items.field_key 必须是字符串");
    }
    getFieldMeta(conf.field_key);
    if (typeof conf.prompt !== "string" || !conf.prompt.trim()) {
      throw new ProfileFieldValidationError("confirmation_items.prompt 不能为空");
    }
    return {
      field_key: conf.field_key,
      prompt: conf.prompt.trim().slice(0, 1000),
      proposed_value: conf.proposed_value ?? null,
      reason: conf.reason == null ? null : String(conf.reason),
    };
  });

  return {
    assistant_message: assistantMessage.trim().slice(0, 4000),
    next_action: obj.next_action as NextAction,
    candidate_signals: candidateSignals,
    coverage_updates: coverageUpdates,
    confirmation_items: confirmationItems,
    safety_flag: obj.safety_flag,
  };
}

export function questionFor(fieldKey: string): string {
  const meta = getFieldMeta(fieldKey);
  let question = meta.prompt || `能聊聊${meta.label}吗？`;
  if (meta.skippable && meta.sensitive && !question.includes("跳过")) {
    question = `${question} 不想说也可以跳过。`;
  }
  return question;
}

export function selectNextQuestion(
  states: Record<string, FieldState>,
  opts: { entryKey?: string | null; askedKeys?: Set<string> } = {},
): NextQuestion {
  const entry = getEntryTopic(opts.entryKey);
  const asked = opts.askedKeys ?? new Set<string>();
  const candidates = entry
    ? [...entry.target_fields]
    : registry.fields.map((f) => f.field_key);

  let chosen: string | null = null;
  for (const key of candidates) {
    const state = states[key] ?? {};
    const status = state.status ?? "unknown";
    if (["unknown", "disputed", "candidate"].includes(status) && !asked.has(key)) {
      chosen = key;
      break;
    }
  }

  if (chosen === null && entry) {
    const alternatives = [
      "single_reason",
      "preferred_dynamics",
      "ideal_life",
      "hobbies",
      "relationship_motivation",
      "emotional_needs",
    ].filter((key) => !SETTLED.has(states[key]?.status ?? "unknown"));
    return {
      field_key: alternatives[0] ?? null,
      question: alternatives[0]
        ? questionFor(alternatives[0])
        : "还有哪些方面你想让我更了解你？",
      entry_key: entry.entry_key,
      entry_followup_strategy: entry.followup_strategy,
      is_confirmation: false,
      alternatives,
      complete: alternatives.length === 0,
    };
  }

  if (chosen === null) {
    return {
      field_key: null,
      question: "核心信息已经聊得差不多了，有想补充或修改的随时告诉我。",
      entry_key: null,
      entry_followup_strategy: null,
      is_confirmation: false,
      alternatives: [],
      complete: true,
    };
  }

  const state = states[chosen] ?? {};
  const isConfirmation = state.status === "candidate";
  const question = isConfirmation
    ? `关于「${getFieldMeta(chosen).label}」，我目前理解是：${JSON.stringify(state.value)}，这样理解对吗？`
    : questionFor(chosen);
  return {
    field_key: chosen,
    question,
    entry_key: entry?.entry_key ?? null,
    entry_followup_strategy: entry?.followup_strategy ?? null,
    is_confirmation: isConfirmation,
    alternatives: [],
    complete: false,
  };
}

export interface CoverageMatrix {
  version: string;
  total_fields: number;
  required_fields: number;
  optional_fields: number;
  counts: Record<FieldStatus, number>;
  layer_counts: Record<string, Record<FieldStatus, number>>;
  missing_required: string[];
  fields: Array<{
    field_key: string;
    question_no: string;
    label: string;
    profile_layer: string;
    required: boolean;
    sensitive: boolean;
    skippable: boolean;
    value: unknown;
    status: FieldStatus;
    source_type: SourceType | null;
    evidence_turn_ids: string[];
    updated_at: string | null;
    consent_scope: string[];
    visibility: string;
  }>;
}

export function buildCoverageMatrix(
  storedFields: Record<string, FieldState>,
): CoverageMatrix {
  const counts = Object.fromEntries(STATUSES.map((s) => [s, 0])) as Record<
    FieldStatus,
    number
  >;
  const layerCounts: Record<string, Record<FieldStatus, number>> = {};
  const fields = registry.fields.map((meta) => {
    const stored = storedFields[meta.field_key] ?? {};
    const status = isFieldStatus(stored.status) ? stored.status : "unknown";
    counts[status] += 1;
    if (!layerCounts[meta.profile_layer]) {
      layerCounts[meta.profile_layer] = Object.fromEntries(
        STATUSES.map((s) => [s, 0]),
      ) as Record<FieldStatus, number>;
    }
    layerCounts[meta.profile_layer][status] += 1;
    return {
      field_key: meta.field_key,
      question_no: meta.question_no,
      label: meta.label,
      profile_layer: meta.profile_layer,
      required: Boolean(meta.required),
      sensitive: Boolean(meta.sensitive),
      skippable: Boolean(meta.skippable),
      value: stored.value ?? null,
      status,
      source_type: stored.source_type ?? null,
      evidence_turn_ids: stored.evidence_turn_ids ?? [],
      updated_at: stored.updated_at ?? null,
      consent_scope: stored.consent_scope ?? meta.default_consent_scope ?? [],
      visibility: stored.visibility ?? meta.visibility ?? "match_summary",
    };
  });
  const missingRequired = fields
    .filter((f) => f.required && f.status === "unknown")
    .map((f) => f.field_key);
  return {
    version: registry.version,
    total_fields: fields.length,
    required_fields: requiredFieldKeys().length,
    optional_fields: optionalFieldKeys().length,
    counts,
    layer_counts: layerCounts,
    missing_required: missingRequired,
    fields,
  };
}

export function safeMatchContext(
  storedFields: Record<string, FieldState>,
  allowedUserScopes?: string[],
) {
  const userScopes = new Set(
    allowedUserScopes === undefined ? CONSENT_SCOPES : allowedUserScopes,
  );
  const usableFields: Array<Record<string, unknown>> = [];
  const unknownFields: string[] = [];
  for (const meta of registry.fields) {
    const key = meta.field_key;
    const stored = storedFields[key] ?? {};
    const status = stored.status ?? "unknown";
    const fieldScopes = new Set(
      stored.consent_scope ?? meta.default_consent_scope ?? [],
    );
    const visibility = stored.visibility ?? meta.visibility ?? "private";
    const authorized =
      Array.from(fieldScopes).some((s) => userScopes.has(s as ConsentScope)) &&
      fieldScopes.has("matching") &&
      userScopes.has("matching");
    if (status !== "confirmed" || !authorized || visibility === "private") {
      unknownFields.push(key);
      continue;
    }
    usableFields.push({
      field_key: key,
      label: meta.label,
      profile_layer: meta.profile_layer,
      value: stored.value ?? null,
      visibility,
      source_type: stored.source_type ?? null,
    });
  }
  return {
    usable_fields: usableFields,
    unknown_fields: unknownFields,
    rules: {
      no_private_story: true,
      unknown_is_not_conflict: true,
      uses_only_confirmed_and_authorized: true,
    },
  };
}

// ── Deterministic acceptance rules ───────────────────────────────────────────

const SAFETY_PATTERN =
  /(自杀|不想活|活不下去|结束(自己|生命)|伤害自己|自残|家暴|打我|威胁我|强迫我|杀了我)|(想|要)死/;
const SKIP_PATTERN =
  /(不想说|不想回答|不想聊|不方便说|这个不说|跳过|跳过吧|拒绝回答|隐私|保密|换个话题|不想透露|不方便回答)/;
const CORRECTION_PATTERN =
  /(不对|不是这样|理解错|说错|纠正|更正|其实我|我说的是|我不是说|别记错|改一下|重新说|不是的)/;
const NO_RELATIONSHIP_PATTERN =
  /(没有(谈过)?恋爱|没谈过恋爱|没谈过|没正经谈过|母胎单身|没有前任|恋爱经历(为|是)?(零|0|没有))/;
const NO_SIBLING_PATTERN =
  /(没有(兄弟姐妹|哥哥姐姐|弟弟妹妹|兄妹|姐弟)|独生女|独生子|独生子女)/;
const CHILD_NEGATIVE_PATTERN =
  /(不想要?(孩子|小孩|宝宝|娃)|不要(孩子|小孩|宝宝|娃)|不生育|不想生育|不希望(生育|要孩子)|不愿(生育|要孩子)|不打算生|不想生|不生(孩子|小孩)?|丁克)/;
const CHILD_POSITIVE_PATTERN = /(想要|希望有|打算要|想要生|想生)(孩子|小孩|宝宝|娃)/;
const CHILD_UNSURE_PATTERN = /(不确定|还没想好|看情况|视情况).{0,6}(孩子|生育|小孩|宝宝|要孩子)/;
const ABSTRACT_CLAIM_PATTERN =
  /我(?:很|挺|比较|蛮|特别|非常)(成熟|独立|情绪稳定|自律|上进|会照顾人|靠谱|懂事)/;
const CONCRETE_EXAMPLE_PATTERN =
  /(比如|例如|有一次|那次|上次|当时|具体来说|举个例子|因为)/;
const HOUSEHOLD_INCOME_PATTERN =
  /(家庭(年|月)?收入|两个人(的)?收入|夫妻(的)?收入|合计收入|总收入|家庭目标)/;

const NO_RELATIONSHIP_NA = [
  "relationship_durations",
  "breakup_reason",
  "lessons_learned",
];
const CHILDREN_NA = ["fertility_timeline", "parenting_plan"];
const ABSTRACT_CLAIM_FIELDS = ["self_description", "strengths"];

function makeUpdate(
  fieldKey: string,
  status: FieldStatus,
  value: unknown,
  opts: {
    sourceType?: SourceType;
    turnId?: string | null;
    evidenceText?: string;
    note?: string | null;
  } = {},
): CoverageUpdate {
  const sourceType = opts.sourceType ?? "D";
  const evidenceText = opts.evidenceText ?? "";
  let nextValue: unknown = null;
  if (!["skipped", "not_applicable", "unknown", "disputed"].includes(status)) {
    nextValue = normalizeFieldValue(fieldKey, value);
  }
  return {
    field_key: fieldKey,
    value: nextValue,
    status,
    source_type: sourceType,
    evidence_turn_ids: opts.turnId ? [opts.turnId] : [],
    evidence_text: evidenceText,
    inferred_from: [],
    consent_scope: null,
    visibility: null,
    note: opts.note ?? null,
  };
}

function upsertUpdate(updates: CoverageUpdate[], next: CoverageUpdate) {
  const idx = updates.findIndex((u) => u.field_key === next.field_key);
  if (idx >= 0) updates[idx] = next;
  else updates.push(next);
}

function dropField<T extends { field_key: string }>(items: T[], fieldKey: string) {
  for (let i = items.length - 1; i >= 0; i -= 1) {
    if (items[i].field_key === fieldKey) items.splice(i, 1);
  }
}

function appendMessage(output: ProfileTurnOutput, addition: string) {
  const msg = output.assistant_message.trim();
  if (!msg) output.assistant_message = addition;
  else if (!msg.includes(addition)) output.assistant_message = `${msg}\n${addition}`;
}

function fieldMentionedInMessage(message: string): string[] {
  const mentioned: string[] = [];
  for (const meta of registry.fields) {
    if (meta.label && message.includes(meta.label)) mentioned.push(meta.field_key);
  }
  const aliases: Record<string, string[]> = {
    personal_income: ["收入", "工资", "薪资", "薪水", "月薪", "年薪"],
    target_household_income: ["家庭收入", "两个人收入", "家庭目标收入"],
    relationship_count: ["恋爱", "前任", "谈过"],
    children_intent: ["孩子", "生育", "小孩", "宝宝", "丁克"],
    marital_history: ["婚史", "结过婚", "离过婚"],
    financial_status: ["存款", "负债", "财务状况"],
    assets_debt: ["资产", "负债"],
    mortgage: ["房贷"],
  };
  for (const [key, words] of Object.entries(aliases)) {
    if (words.some((w) => message.includes(w)) && !mentioned.includes(key)) {
      mentioned.push(key);
    }
  }
  return mentioned;
}

function skipTarget(message: string, currentFieldKey?: string | null): string | null {
  const mentioned = fieldMentionedInMessage(message);
  if (message.includes("家庭收入") && mentioned.includes("target_household_income")) {
    return "target_household_income";
  }
  if (["收入", "工资", "薪资"].some((w) => message.includes(w))) {
    return "personal_income";
  }
  if (mentioned.length > 0) return mentioned[0];
  return currentFieldKey ?? null;
}

export function applyConversationalRules(
  input: ProfileTurnOutput,
  opts: {
    message: string;
    states?: Record<string, FieldState>;
    currentFieldKey?: string | null;
    entryKey?: string | null;
    turnId?: string | null;
  },
): ProfileTurnOutput {
  const states = opts.states ?? {};
  const result = clone(input);
  const text = (opts.message || "").trim();
  const turnId = opts.turnId ?? null;

  if (SAFETY_PATTERN.test(text) || result.safety_flag) {
    result.safety_flag = true;
    result.next_action = "safety";
    result.candidate_signals = [];
    result.coverage_updates = [];
    result.confirmation_items = [];
    result.assistant_message =
      "听起来你现在可能正承受很大的压力，谢谢你愿意说出来。" +
      "如果你有伤害自己的念头，请先联系身边信任的人，或立即拨打当地紧急服务" +
      "（中国大陆可拨 110 / 120，心理援助热线 12356）。" +
      "我们先把安全放在第一位，其他信息现在都不用急着聊。";
    return result;
  }

  let updates = [...result.coverage_updates];
  let signals = [...result.candidate_signals];
  let confirmations = [...result.confirmation_items];

  const protectedKeys = new Set(
    Object.entries(states)
      .filter(([, state]) => ["skipped", "not_applicable"].includes(state.status ?? ""))
      .map(([key]) => key),
  );
  if (protectedKeys.size > 0) {
    updates = updates.filter((u) => !protectedKeys.has(u.field_key));
    signals = signals.filter((s) => !protectedKeys.has(s.field_key));
    confirmations = confirmations.filter((c) => !protectedKeys.has(c.field_key));
  }

  if (CORRECTION_PATTERN.test(text)) {
    const targets = fieldMentionedInMessage(text);
    if (opts.currentFieldKey && !targets.includes(opts.currentFieldKey)) {
      targets.push(opts.currentFieldKey);
    }
    if (targets.length === 0) {
      for (const c of confirmations) {
        if (!targets.includes(c.field_key)) targets.push(c.field_key);
      }
    }
    for (const target of targets) {
      const matchedUpdates = updates.filter((u) => u.field_key === target);
      const matchedSignals = signals.filter((s) => s.field_key === target);
      if (matchedUpdates.length > 0) {
        for (const item of matchedUpdates) {
          item.status = "confirmed";
          item.source_type = "D+C";
          if (item.evidence_turn_ids.length === 0 && turnId) {
            item.evidence_turn_ids = [turnId];
          }
          item.evidence_text = item.evidence_text || text;
        }
      } else if (matchedSignals.length > 0) {
        const correctedValue = matchedSignals[matchedSignals.length - 1].value;
        dropField(updates, target);
        upsertUpdate(
          updates,
          makeUpdate(target, "confirmed", correctedValue, {
            sourceType: "D+C",
            turnId,
            evidenceText: text,
            note: "用户纠正后覆盖旧值",
          }),
        );
      } else {
        dropField(signals, target);
        upsertUpdate(
          updates,
          makeUpdate(target, "disputed", null, {
            sourceType: "C",
            turnId,
            evidenceText: text,
            note: "用户纠正但未给出新值，旧推断不再用于匹配",
          }),
        );
      }
      dropField(signals, target);
      confirmations = confirmations.filter((c) => c.field_key !== target);
    }
    appendMessage(result, "好的，我会按你的更正更新画像，旧的说法不再用于匹配。");
  }

  if (NO_RELATIONSHIP_PATTERN.test(text)) {
    dropField(updates, "relationship_count");
    dropField(signals, "relationship_count");
    upsertUpdate(
      updates,
      makeUpdate("relationship_count", "confirmed", 0, {
        turnId,
        evidenceText: text,
      }),
    );
    for (const key of NO_RELATIONSHIP_NA) {
      dropField(updates, key);
      dropField(signals, key);
      confirmations = confirmations.filter((c) => c.field_key !== key);
      upsertUpdate(
        updates,
        makeUpdate(key, "not_applicable", null, {
          turnId,
          evidenceText: text,
        }),
      );
    }
    result.next_action = "alt_topic";
    appendMessage(
      result,
      "没有恋爱经历也很正常，我们不会追问前任。可以聊聊你期待的相处模式，或者单身这段时间你最看重什么。",
    );
  }

  if (NO_SIBLING_PATTERN.test(text)) {
    dropField(updates, "siblings");
    dropField(signals, "siblings");
    upsertUpdate(
      updates,
      makeUpdate("siblings", "confirmed", "无", { turnId, evidenceText: text }),
    );
  }

  if (CHILD_NEGATIVE_PATTERN.test(text) && !CHILD_UNSURE_PATTERN.test(text)) {
    dropField(updates, "children_intent");
    dropField(signals, "children_intent");
    upsertUpdate(
      updates,
      makeUpdate("children_intent", "confirmed", "否", { turnId, evidenceText: text }),
    );
    for (const key of CHILDREN_NA) {
      dropField(updates, key);
      dropField(signals, key);
      confirmations = confirmations.filter((c) => c.field_key !== key);
      upsertUpdate(
        updates,
        makeUpdate(key, "not_applicable", null, { turnId, evidenceText: text }),
      );
    }
  } else if (CHILD_UNSURE_PATTERN.test(text)) {
    dropField(updates, "children_intent");
    dropField(signals, "children_intent");
    upsertUpdate(
      updates,
      makeUpdate("children_intent", "candidate", "不确定", {
        turnId,
        evidenceText: text,
      }),
    );
  } else if (CHILD_POSITIVE_PATTERN.test(text)) {
    dropField(updates, "children_intent");
    dropField(signals, "children_intent");
    upsertUpdate(
      updates,
      makeUpdate("children_intent", "confirmed", "是", { turnId, evidenceText: text }),
    );
  }

  const abstractMatch = ABSTRACT_CLAIM_PATTERN.exec(text);
  if (
    abstractMatch &&
    !CONCRETE_EXAMPLE_PATTERN.test(text) &&
    !CORRECTION_PATTERN.test(text)
  ) {
    const claimed = abstractMatch[1];
    for (const item of updates) {
      if (ABSTRACT_CLAIM_FIELDS.includes(item.field_key) && item.status === "confirmed") {
        item.status = "candidate";
        item.source_type = "D";
        item.value = normalizeFieldValue(item.field_key, claimed);
      }
    }
    const hasClaimField = [...updates, ...signals].some((item) =>
      ABSTRACT_CLAIM_FIELDS.includes(item.field_key),
    );
    if (!hasClaimField) {
      signals.push({
        field_key: "self_description",
        value: normalizeFieldValue("self_description", claimed),
        source_type: "D",
        evidence_turn_ids: turnId ? [turnId] : [],
        evidence_text: text,
        confidence: 0.4,
        inferred_from: [],
        reason: "抽象自我评价，需具体实例后才能确认",
      });
    }
    for (const item of confirmations) {
      if (ABSTRACT_CLAIM_FIELDS.includes(item.field_key) && item.proposed_value !== claimed) {
        item.proposed_value = claimed;
      }
    }
    if (!confirmations.some((c) => c.field_key === "self_description")) {
      confirmations.push({
        field_key: "self_description",
        prompt: `你说自己${claimed}——能举一个具体例子吗？当时发生了什么、你具体怎么做的？`,
        proposed_value: claimed,
        reason: "抽象标签需要实例证据，不能直接确认",
      });
    }
    result.next_action = "follow_up_example";
    appendMessage(
      result,
      `能说一个具体的例子吗？比如最近哪件事让你觉得自己${claimed}，你当时具体怎么做？`,
    );
  }

  if (HOUSEHOLD_INCOME_PATTERN.test(text)) {
    const personalMarker = /(我个人|我月薪|我年薪|我的收入|我工资)/.test(text);
    if (!personalMarker) {
      for (const item of updates.filter((u) => u.field_key === "personal_income")) {
        dropField(updates, "personal_income");
        if (
          !updates.some((u) => u.field_key === "target_household_income") &&
          item.value !== null &&
          item.value !== undefined
        ) {
          upsertUpdate(
            updates,
            makeUpdate("target_household_income", "candidate", item.value, {
              turnId,
              evidenceText: text,
              note: "由家庭收入语境归入理想家庭收入，不写入个人实际收入",
            }),
          );
        }
      }
      for (const item of [...signals].filter((s) => s.field_key === "personal_income")) {
        dropField(signals, "personal_income");
        if (
          !signals.some((s) => s.field_key === "target_household_income") &&
          !updates.some((u) => u.field_key === "target_household_income")
        ) {
          signals.push({
            field_key: "target_household_income",
            value: normalizeFieldValue("target_household_income", item.value),
            source_type: "D",
            evidence_turn_ids: turnId ? [turnId] : [],
            evidence_text: text,
            confidence: item.confidence ?? null,
            inferred_from: [],
            reason: "理想家庭收入不得写入个人实际收入",
          });
        }
      }
    }
  }

  if (SKIP_PATTERN.test(text)) {
    const target = skipTarget(text, opts.currentFieldKey);
    if (target && getFieldMeta(target).skippable) {
      dropField(updates, target);
      dropField(signals, target);
      confirmations = confirmations.filter((c) => c.field_key !== target);
      upsertUpdate(
        updates,
        makeUpdate(target, "skipped", null, {
          turnId,
          evidenceText: text,
          note: "用户拒绝回答，保持 skipped，后续不自动补全",
        }),
      );
      result.next_action = "skip";
      appendMessage(
        result,
        "好的，这个可以跳过，之后不会自动补全，也不会再主动追问。",
      );
    }
  }

  if (
    opts.currentFieldKey &&
    text &&
    !SKIP_PATTERN.test(text) &&
    !protectedKeys.has(opts.currentFieldKey) &&
    !updates.some((item) => item.field_key === opts.currentFieldKey) &&
    !signals.some((item) => item.field_key === opts.currentFieldKey)
  ) {
    const salvaged = salvageFieldValue(opts.currentFieldKey, text);
    if (salvaged !== undefined) {
      updates.push(
        makeUpdate(opts.currentFieldKey, "confirmed", salvaged, {
          turnId,
          evidenceText: text,
          note: "按用户本轮原话写入当前问题对应字段",
        }),
      );
    } else if (getFieldMeta(opts.currentFieldKey).value_type === "string") {
      updates.push(
        makeUpdate(opts.currentFieldKey, "candidate", text.slice(0, 2000), {
          turnId,
          evidenceText: text,
          note: "模型未抽出字段时保留用户原话",
        }),
      );
    } else {
      // Number/boolean fields keep the raw answer as evidence on a nearby string field only via memory.
    }
  }

  result.coverage_updates = updates;
  result.candidate_signals = signals;
  result.confirmation_items = confirmations;
  return result;
}

export function nextQuestionAfterTurn(
  _statesBefore: Record<string, FieldState>,
  opts: {
    entryKey?: string | null;
    nextAction: NextAction;
    statesAfter: Record<string, FieldState>;
  },
): NextQuestion {
  if (opts.nextAction === "alt_topic") {
    const singleReason = opts.statesAfter.single_reason?.status ?? "unknown";
    if (!SETTLED.has(singleReason)) {
      return selectNextQuestion(opts.statesAfter, { entryKey: "relationship" });
    }
    return selectNextQuestion(opts.statesAfter, { entryKey: opts.entryKey });
  }
  if (opts.nextAction === "follow_up_example") {
    return {
      field_key: "self_description",
      question: "能举一个具体例子吗？当时发生了什么、你怎么做的？",
      entry_key: opts.entryKey ?? null,
      entry_followup_strategy: null,
      is_confirmation: true,
      alternatives: [],
      complete: false,
    };
  }
  return selectNextQuestion(opts.statesAfter, { entryKey: opts.entryKey });
}
