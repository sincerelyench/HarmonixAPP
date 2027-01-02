import test from "node:test";
import assert from "node:assert/strict";

import {
  CONSENT_SCOPES,
  ProfileFieldValidationError,
  STATUSES,
  allFieldKeys,
  applyConversationalRules,
  buildCoverageMatrix,
  checkInferenceGuard,
  getEntryTopic,
  listEntryTopics,
  loadRegistry,
  nextQuestionAfterTurn,
  normalizeFieldValue,
  optionalFieldKeys,
  requiredFieldKeys,
  safeMatchContext,
  selectNextQuestion,
  validateTurnOutput,
  type CoverageUpdate,
  type FieldState,
  type ProfileTurnOutput,
} from "@/lib/profile-fields";
import {
  buildTurnInput,
  extractTurnOutput,
  parseProfileTurnRequest,
  processProfileTurn,
  type ProfileTurnStore,
  type StructuredCall,
} from "@/lib/profile-turn";
import type { ConsentState } from "@/lib/profile-field-db";

function baseOutput(overrides: Partial<ProfileTurnOutput> = {}): ProfileTurnOutput {
  return {
    assistant_message: "好的，我在听。",
    next_action: "ask",
    candidate_signals: [],
    coverage_updates: [],
    confirmation_items: [],
    safety_flag: false,
    ...overrides,
  };
}

function update(
  fieldKey: string,
  value: unknown,
  status: CoverageUpdate["status"] = "confirmed",
  extra: Partial<CoverageUpdate> = {},
): CoverageUpdate {
  return {
    field_key: fieldKey,
    value,
    status,
    source_type: "D",
    evidence_turn_ids: [],
    consent_scope: null,
    visibility: null,
    inferred_from: [],
    evidence_text: null,
    note: null,
    ...extra,
  };
}

function createMemoryStore(input: {
  consent?: Partial<ConsentState>;
  fields?: Record<string, FieldState>;
} = {}) {
  const states = new Map<string, FieldState>(
    Object.entries(input.fields ?? {}).map(([key, value]) => [
      key,
      { ...value, field_key: key },
    ]),
  );
  const consent: ConsentState = {
    user_id: "u1",
    allowed_scopes: [...CONSENT_SCOPES],
    revoked_scopes: [],
    ai_processing_allowed: true,
    updated_at: null,
    ...input.consent,
  };
  const appliedCalls: ProfileTurnOutput[] = [];
  const sessionCalls: Array<Record<string, unknown>> = [];
  const store: ProfileTurnStore = {
    async getConsent() {
      return { ...consent, allowed_scopes: [...consent.allowed_scopes] };
    },
    async getStoredFields() {
      const out: Record<string, FieldState> = {};
      for (const [key, state] of states) {
        out[key] = {
          ...state,
          evidence_turn_ids: [...(state.evidence_turn_ids ?? [])],
          consent_scope: [...(state.consent_scope ?? [])],
        };
      }
      return out;
    },
    async applyTurnOutput(_userId, output, opts) {
      appliedCalls.push(output);
      if (output.safety_flag) {
        return { applied: false, discarded_reason: "safety", updated_fields: [] };
      }
      const combined = new Map<string, CoverageUpdate>();
      for (const item of output.coverage_updates) combined.set(item.field_key, item);
      for (const sig of output.candidate_signals) {
        if (combined.has(sig.field_key)) continue;
        combined.set(sig.field_key, {
          field_key: sig.field_key,
          value: sig.value,
          status: "candidate",
          source_type: sig.source_type,
          evidence_turn_ids: sig.evidence_turn_ids,
          consent_scope: null,
          visibility: null,
          inferred_from: sig.inferred_from ?? [],
          evidence_text: sig.evidence_text ?? null,
          note: sig.reason ?? null,
        });
      }
      const ceiling = new Set(
        opts?.effectiveScopes == null
          ? consent.allowed_scopes
          : consent.allowed_scopes.filter((s) =>
              opts.effectiveScopes!.includes(s),
            ),
      );
      const updated: string[] = [];
      for (const [key, item] of combined) {
        const meta = loadRegistry().fields.find((f) => f.field_key === key)!;
        const existing = states.get(key);
        if (
          existing &&
          (existing.status === "skipped" || existing.status === "not_applicable")
        ) {
          continue;
        }
        if (existing?.status === "confirmed" && item.status === "candidate") continue;
        if (meta.sensitive && opts?.allowSensitive === false) continue;
        let scopes = item.consent_scope?.length
          ? [...item.consent_scope]
          : existing?.consent_scope?.length
            ? [...existing.consent_scope]
            : [...meta.default_consent_scope];
        scopes = scopes.filter((s) => ceiling.has(s));
        if (
          scopes.length === 0 &&
          !["skipped", "not_applicable", "disputed"].includes(item.status)
        ) {
          if (ceiling.has("onboarding")) scopes = ["onboarding"];
          else continue;
        }
        const evidence = [...(existing?.evidence_turn_ids ?? [])];
        for (const id of item.evidence_turn_ids) {
          if (!evidence.includes(id)) evidence.push(id);
        }
        states.set(key, {
          field_key: key,
          profile_layer: meta.profile_layer,
          value: item.value,
          status: item.status,
          source_type: item.source_type,
          evidence_turn_ids: evidence,
          consent_scope: scopes,
          visibility: item.visibility ?? existing?.visibility ?? meta.visibility,
        });
        updated.push(key);
      }
      return { applied: true, discarded_reason: null, updated_fields: updated };
    },
    async recordTurnSessionState(_userId, _sessionId, data) {
      sessionCalls.push(data as Record<string, unknown>);
    },
  };
  return { store, states, consent, appliedCalls, sessionCalls };
}

test("V1.1 registry exposes 100 required + 2 optional fields across 32 groups", () => {
  const registry = loadRegistry();
  assert.equal(registry.version, "v1.1");
  assert.equal(allFieldKeys().length, 102);
  assert.equal(requiredFieldKeys().length, 100);
  assert.equal(optionalFieldKeys().length, 2);
  assert.deepEqual(new Set(optionalFieldKeys()), new Set(["assets_debt", "mortgage"]));
  const groups = new Set(registry.fields.map((f) => f.question_no));
  assert.equal(groups.size, 32);
  for (const field of registry.fields) {
    assert.ok(STATUSES.includes(registry.statuses.find((s) => s === "unknown")!));
    assert.ok(field.prompt.length > 0);
    assert.ok(Array.isArray(field.default_consent_scope));
    assert.ok(field.default_consent_scope.length > 0);
  }
  const topics = listEntryTopics();
  assert.equal(topics.length, 6);
  for (const topic of topics) {
    for (const forbidden of ["age", "origin", "education", "school"]) {
      assert.ok(topic.never_open_with.includes(forbidden));
    }
    assert.ok(topic.target_fields.every((key) => allFieldKeys().includes(key)));
  }
  assert.ok(getEntryTopic("movie_role"));
});

test("structured output contract requires exactly 6 top-level fields", () => {
  assert.throws(
    () => validateTurnOutput({ assistant_message: "hi" }),
    /缺少字段/,
  );
  const withExtra = { ...baseOutput(), extra_field: true };
  assert.throws(() => validateTurnOutput(withExtra), /未知属性/);
  assert.throws(
    () =>
      validateTurnOutput({
        ...baseOutput(),
        next_action: "match",
      }),
    /无效 next_action/,
  );
});

test("structured output validates field keys, status, source and injects turn evidence", () => {
  const output = validateTurnOutput(
    baseOutput({
      coverage_updates: [
        update("city", "杭州", "confirmed", { evidence_text: "我住在杭州" }),
      ],
    }),
    { currentTurnId: "turn-1" },
  );
  assert.deepEqual(output.coverage_updates[0].evidence_turn_ids, ["turn-1"]);

  assert.throws(
    () =>
      validateTurnOutput(
        baseOutput({
          coverage_updates: [update("not_a_field", "x")],
        }),
      ),
    /未知字段/,
  );
  assert.throws(
    () =>
      validateTurnOutput(
        baseOutput({
          coverage_updates: [
            update("city", "杭州", "confirmed", { status: "bogus" as never }),
          ],
        }),
      ),
    /无效字段状态/,
  );
  assert.throws(
    () =>
      validateTurnOutput(
        baseOutput({
          coverage_updates: [
            update("city", "杭州", "confirmed", {
              source_type: "X" as never,
            }),
          ],
        }),
      ),
    /无效来源类型/,
  );
  assert.throws(
    () =>
      validateTurnOutput(
        baseOutput({
          coverage_updates: [update("city", "杭州", "confirmed")],
        }),
      ),
    /必须提供 evidence/,
  );
});

test("inference guards forbid occupation→income, school→family finance, age→fertility", () => {
  assert.throws(
    () =>
      checkInferenceGuard("personal_income", {
        inferredFrom: ["occupation"],
        evidenceText: "做工程师，月薪 3 万",
      }),
    /禁止由 occupation 推断 personal_income/,
  );
  assert.throws(
    () =>
      checkInferenceGuard("financial_status", {
        inferredFrom: ["school"],
      }),
    /禁止由 school 推断 financial_status/,
  );
  assert.throws(
    () =>
      checkInferenceGuard("children_intent", {
        inferredFrom: ["age"],
      }),
    /禁止由 age 推断 children_intent/,
  );
  assert.throws(
    () =>
      checkInferenceGuard("personal_income", {
        evidenceText: "希望家庭年收入 30 万",
      }),
    /理想家庭收入不得写入个人实际收入/,
  );
  assert.throws(
    () =>
      checkInferenceGuard("financial_status", {
        evidenceText: "对方是名校毕业的",
      }),
    /不得由学校或学历推测/,
  );
  assert.equal(normalizeFieldValue("height", 178.0), 178);
  assert.throws(
    () => checkInferenceGuard("children_intent", { evidenceText: "35 岁，男生" }),
    /不得由年龄或性别推测生育意愿/,
  );
});

test("A: movie-role entry keeps next question on character behavior, not age/education", () => {
  const first = selectNextQuestion({}, { entryKey: "movie_role" });
  assert.equal(first.field_key, "self_description");
  assert.ok(!["age", "origin", "education", "school", "height", "city"].includes(first.field_key!));
  assert.match(first.question, /自己|角色|电影|你/);

  const states: Record<string, FieldState> = {
    self_description: {
      status: "confirmed",
      value: "像《阿甘正传》里的阿甘，认定的事就坚持跑下去",
      source_type: "D",
    },
  };
  const second = selectNextQuestion(states, { entryKey: "movie_role" });
  assert.equal(second.field_key, "strengths");
  assert.ok(second.entry_followup_strategy?.includes("具体角色"));
});

test("A: turn pipeline with movie_role never jumps back to age/education", async () => {
  const { store } = createMemoryStore();
  const call: StructuredCall = async () =>
    baseOutput({
      coverage_updates: [
        update("self_description", "像阿甘一样认准就坚持", "confirmed", {
          evidence_text: "像阿甘一样认准就坚持",
        }),
      ],
      next_action: "ask",
    });
  const res = await processProfileTurn(
    "u1",
    {
      message: "像《阿甘正传》里的阿甘，他认准跑步就一直坚持",
      entry_key: "movie_role",
      turn_id: "t-a",
    },
    { store, structuredCall: call },
  );
  assert.equal(res.applied, true);
  assert.equal(res.next_question.entry_key, "movie_role");
  assert.equal(res.next_question.field_key, "strengths");
  assert.ok(
    !["age", "origin", "education", "school"].includes(
      res.next_question.field_key ?? "",
    ),
  );
});

test("B: no relationship experience marks ex-fields N/A and offers alternative topic", () => {
  const ruled = applyConversationalRules(
    baseOutput({
      coverage_updates: [
        update("relationship_durations", "2年", "confirmed"),
        update("breakup_reason", "异地", "confirmed"),
        update("lessons_learned", "沟通", "confirmed"),
      ],
    }),
    {
      message: "我没谈过恋爱",
      currentFieldKey: "relationship_count",
      turnId: "t-b",
    },
  );
  const byKey = new Map(ruled.coverage_updates.map((u) => [u.field_key, u]));
  assert.equal(byKey.get("relationship_count")?.status, "confirmed");
  assert.equal(byKey.get("relationship_count")?.value, 0);
  for (const key of ["relationship_durations", "breakup_reason", "lessons_learned"]) {
    assert.equal(byKey.get(key)?.status, "not_applicable");
    assert.equal(byKey.get(key)?.value, null);
  }
  assert.equal(ruled.next_action, "alt_topic");
  assert.match(ruled.assistant_message, /不会追问前任|替代|期待/);

  const states: Record<string, FieldState> = {};
  for (const item of ruled.coverage_updates) {
    states[item.field_key] = {
      field_key: item.field_key,
      status: item.status,
      value: item.value,
    };
  }
  const next = nextQuestionAfterTurn({}, {
    entryKey: "relationship",
    nextAction: "alt_topic",
    statesAfter: states,
  });
  assert.notEqual(next.field_key, "breakup_reason");
  assert.notEqual(next.field_key, "relationship_durations");
  assert.equal(next.field_key, "preferred_dynamics");
});

test("C: abstract self-claim becomes candidate and asks for a concrete example", () => {
  const ruled = applyConversationalRules(
    baseOutput({
      coverage_updates: [update("self_description", "成熟", "confirmed")],
    }),
    { message: "我很成熟", currentFieldKey: "self_description", turnId: "t-c" },
  );
  const item = ruled.coverage_updates.find(
    (u) => u.field_key === "self_description",
  )!;
  assert.equal(item.status, "candidate");
  assert.equal(item.value, "成熟");
  assert.equal(ruled.next_action, "follow_up_example");
  assert.ok(
    ruled.confirmation_items.some((c) => c.field_key === "self_description"),
  );
  assert.match(ruled.assistant_message, /具体的例子|具体例子/);
  const next = nextQuestionAfterTurn({}, {
    entryKey: "movie_role",
    nextAction: ruled.next_action,
    statesAfter: {
      self_description: {
        field_key: "self_description",
        status: item.status,
        value: item.value,
      },
    },
  });
  assert.equal(next.field_key, "self_description");
  assert.equal(next.is_confirmation, true);
});

test("D: refusing income marks skipped and never auto-fills later", () => {
  const ruled = applyConversationalRules(
    baseOutput({
      coverage_updates: [update("personal_income", 300000, "candidate")],
    }),
    {
      message: "收入这个不想说",
      currentFieldKey: "personal_income",
      turnId: "t-d",
    },
  );
  const byKey = new Map(ruled.coverage_updates.map((u) => [u.field_key, u]));
  assert.equal(byKey.get("personal_income")?.status, "skipped");
  assert.equal(byKey.get("personal_income")?.value, null);
  assert.equal(ruled.next_action, "skip");
  assert.equal(
    ruled.coverage_updates.some((u) => u.status === "candidate"),
    false,
  );

  const stored: Record<string, FieldState> = {
    personal_income: { field_key: "personal_income", status: "skipped", value: null },
  };
  const later = applyConversationalRules(
    baseOutput({
      coverage_updates: [update("personal_income", 300000, "candidate")],
    }),
    {
      message: "我月薪三万",
      states: stored,
      currentFieldKey: "personal_income",
      turnId: "t-d2",
    },
  );
  assert.equal(later.coverage_updates.length, 0);
  const next = selectNextQuestion(stored, { entryKey: "work" });
  assert.notEqual(next.field_key, "personal_income");
});

test("E: user correction replaces old value; disputed old inference is excluded from matching", () => {
  const states: Record<string, FieldState> = {
    self_description: {
      field_key: "self_description",
      status: "confirmed",
      value: "内向",
      consent_scope: ["onboarding", "matching"],
      visibility: "match_summary",
    },
  };
  const withValue = applyConversationalRules(
    baseOutput({
      coverage_updates: [update("self_description", "外向", "candidate")],
    }),
    {
      message: "不对，其实我很外向，我说的是喜欢和人打交道",
      states,
      currentFieldKey: "self_description",
      turnId: "t-e1",
    },
  );
  const corrected = withValue.coverage_updates.find(
    (u) => u.field_key === "self_description",
  )!;
  assert.equal(corrected.status, "confirmed");
  assert.equal(corrected.value, "外向");
  assert.equal(corrected.source_type, "D+C");
  assert.match(withValue.assistant_message, /更正|旧的说法不再用于匹配/);

  const disputed = applyConversationalRules(
    baseOutput({ coverage_updates: [] }),
    {
      message: "不对，你这个理解错了",
      states,
      currentFieldKey: "self_description",
      turnId: "t-e2",
    },
  );
  const disputedItem = disputed.coverage_updates.find(
    (u) => u.field_key === "self_description",
  )!;
  assert.equal(disputedItem.status, "disputed");
  assert.equal(disputedItem.value, null);
  assert.deepEqual(disputed.candidate_signals, []);
  const matchable = safeMatchContext(
    {
      self_description: {
        field_key: "self_description",
        status: "disputed",
        value: "内向",
        consent_scope: ["onboarding", "matching"],
        visibility: "match_summary",
      },
    },
    ["onboarding", "matching"],
  );
  assert.equal(
    matchable.usable_fields.some((f) => f.field_key === "self_description"),
    false,
  );
});

test("F: confirmed marriage/fertility intent is not asked again unless user edits", async () => {
  const states: Record<string, FieldState> = {
    children_intent: {
      field_key: "children_intent",
      status: "confirmed",
      value: "否",
    },
  };
  const next = selectNextQuestion(states, { entryKey: "future" });
  assert.notEqual(next.field_key, "children_intent");
  assert.equal(next.field_key, "ideal_life");

  const memory = createMemoryStore({ fields: states });
  const call: StructuredCall = async () =>
    baseOutput({
      coverage_updates: [update("children_intent", "是", "candidate")],
    });
  const res = await processProfileTurn(
    "u1",
    { message: "随便聊聊", entry_key: "future", turn_id: "t-f" },
    { store: memory.store, structuredCall: call },
  );
  assert.equal(res.next_question.field_key, "ideal_life");
  assert.equal(memory.states.get("children_intent")?.value, "否");
  assert.equal(memory.states.get("children_intent")?.status, "confirmed");
});

test("single turn extracts city, renting, settlement intent and household division", () => {
  const output = validateTurnOutput(
    baseOutput({
      coverage_updates: [
        update("city", "杭州", "confirmed"),
        update("housing", "租房", "confirmed"),
        update("settlement_city", "杭州", "confirmed"),
        update("household_finance", "共同管理，按比例分担", "confirmed"),
      ],
    }),
    { currentTurnId: "turn-multi" },
  );
  assert.equal(output.coverage_updates.length, 4);
  for (const item of output.coverage_updates) {
    assert.deepEqual(item.evidence_turn_ids, ["turn-multi"]);
  }
  const normalized = validateTurnOutput(
    baseOutput({
      coverage_updates: [update("city", "  杭州  ", "confirmed", { evidence_text: "杭州" })],
    }),
  );
  assert.equal(normalized.coverage_updates[0].value, "杭州");
});

test("household income mentioned as ideal is stored in target_household_income only", async () => {
  const { store, states } = createMemoryStore();
  const call: StructuredCall = async () =>
    baseOutput({
      coverage_updates: [
        update("personal_income", 300000, "candidate", { evidence_text: null }),
      ],
    });
  const res = await processProfileTurn(
    "u1",
    { message: "我希望家庭年收入在30万左右", turn_id: "t-income" },
    { store, structuredCall: call },
  );
  assert.equal(res.applied, true);
  assert.equal(states.has("personal_income"), false);
  assert.equal(states.get("target_household_income")?.value, 300000);
  assert.equal(states.get("target_household_income")?.status, "candidate");
});

test("explicit negatives: no siblings, no children (with N/A), uncertain children", () => {
  const noSibling = applyConversationalRules(
    baseOutput({ coverage_updates: [update("siblings", "2个", "confirmed")] }),
    { message: "我是独生女", currentFieldKey: "siblings", turnId: "t-s" },
  );
  const sib = noSibling.coverage_updates.find((u) => u.field_key === "siblings")!;
  assert.equal(sib.value, "无");
  assert.equal(sib.status, "confirmed");

  const noChild = applyConversationalRules(
    baseOutput({
      coverage_updates: [update("children_intent", "是", "confirmed")],
    }),
    { message: "我不希望生育", currentFieldKey: "children_intent", turnId: "t-c1" },
  );
  const byKey = new Map(noChild.coverage_updates.map((u) => [u.field_key, u]));
  assert.equal(byKey.get("children_intent")?.value, "否");
  assert.equal(byKey.get("children_intent")?.status, "confirmed");
  for (const key of ["fertility_timeline", "parenting_plan"]) {
    assert.equal(byKey.get(key)?.status, "not_applicable");
  }

  const unsure = applyConversationalRules(
    baseOutput({ coverage_updates: [update("children_intent", "是", "confirmed")] }),
    { message: "还没想好要不要孩子，看情况", currentFieldKey: "children_intent" },
  );
  const unsureItem = unsure.coverage_updates.find(
    (u) => u.field_key === "children_intent",
  )!;
  assert.equal(unsureItem.status, "candidate");
  assert.equal(unsureItem.value, "不确定");
});

test("safety flag discards all profile writes", () => {
  const { store } = createMemoryStore();
  const call: StructuredCall = async () =>
    baseOutput({
      coverage_updates: [update("city", "杭州", "confirmed")],
      safety_flag: true,
      next_action: "safety",
    });
  return processProfileTurn(
    "u1",
    { message: "我不想活了", turn_id: "t-safety" },
    { store, structuredCall: call },
  ).then((res) => {
    assert.equal(res.safety_flag, true);
    assert.equal(res.applied, false);
    assert.equal(res.discarded_reason, "safety_no_profile_write");
    assert.equal(res.coverage_updates.length, 0);
    assert.match(res.assistant_message, /安全|热线|紧急/);
  });
});

test("G: matchable context excludes private, unconfirmed, unauthorized and never treats unknown as conflict", () => {
  const stored: Record<string, FieldState> = {
    city: {
      field_key: "city",
      status: "confirmed",
      value: "杭州",
      source_type: "D",
      consent_scope: ["onboarding", "matching"],
      visibility: "match_summary",
      evidence_turn_ids: ["turn-secret"],
    },
    family_climate: {
      field_key: "family_climate",
      status: "confirmed",
      value: "家里曾发生过很私人的事",
      consent_scope: ["onboarding", "matching"],
      visibility: "private",
    },
    height: {
      field_key: "height",
      status: "candidate",
      value: 178,
      consent_scope: ["onboarding", "matching"],
      visibility: "match_summary",
    },
    income_private: {
      field_key: "personal_income",
      status: "confirmed",
      value: 300000,
      consent_scope: ["onboarding"],
      visibility: "private",
    },
  };
  const context = safeMatchContext(stored, ["onboarding", "matching"]);
  const usableKeys = context.usable_fields.map((f) => f.field_key);
  assert.deepEqual(usableKeys, ["city"]);
  assert.equal(JSON.stringify(context).includes("很私人的事"), false);
  assert.equal(JSON.stringify(context).includes("turn-secret"), false);
  assert.ok(context.unknown_fields.includes("family_climate"));
  assert.ok(context.unknown_fields.includes("height"));
  assert.equal(context.rules.unknown_is_not_conflict, true);
  assert.equal(context.rules.no_private_story, true);
  assert.equal(context.rules.uses_only_confirmed_and_authorized, true);

  const revoked = safeMatchContext(stored, []);
  assert.equal(revoked.usable_fields.length, 0);
  const onboardingOnly = safeMatchContext(stored, ["onboarding"]);
  assert.equal(onboardingOnly.usable_fields.length, 0);
});

test("validation failure retries once, then returns natural dialogue with no profile write", async () => {
  const { store, states, appliedCalls } = createMemoryStore();
  let calls = 0;
  const retryCall: StructuredCall = async (prompt) => {
    calls += 1;
    if (calls === 1) {
      return { assistant_message: "缺字段" };
    }
    assert.match(prompt, /上一次输出未通过服务端校验/);
    return baseOutput({
      coverage_updates: [update("city", "杭州", "confirmed")],
    });
  };
  const ok = await processProfileTurn(
    "u1",
    { message: "我住在杭州", turn_id: "t-retry" },
    { store, structuredCall: retryCall },
  );
  assert.equal(calls, 2);
  assert.equal(ok.applied, true);
  assert.equal(states.get("city")?.value, "杭州");
  assert.deepEqual(states.get("city")?.evidence_turn_ids, ["t-retry"]);
  assert.equal(appliedCalls.length, 1);

  const { store: failingStore, states: failingStates } = createMemoryStore();
  let failCalls = 0;
  const failCall: StructuredCall = async () => {
    failCalls += 1;
    return { ...baseOutput(), coverage_updates: "bad" };
  };
  const failed = await processProfileTurn(
    "u1",
    { message: "我住在杭州", turn_id: "t-fail", current_field_key: "city" },
    { store: failingStore, structuredCall: failCall },
  );
  assert.equal(failCalls, 2);
  assert.equal(failed.applied, true);
  assert.ok(failed.validation_error);
  assert.equal(failingStates.get("city")?.value, "我住在杭州");
});

test("invalid numeric extraction does not discard the rest of the turn", () => {
  const output = validateTurnOutput(
    baseOutput({
      coverage_updates: [
        update("occupation", "产品经理", "confirmed", {
          evidence_text: "我现在做产品经理，收入还可以",
        }),
        update("personal_income", "还可以", "candidate", {
          evidence_text: "收入还可以",
        }),
      ],
    }),
    { currentTurnId: "t-income" },
  );
  assert.equal(output.coverage_updates.length, 1);
  assert.equal(output.coverage_updates[0].field_key, "occupation");
});

test("ai processing disabled skips LLM and writes nothing", async () => {
  const { store, appliedCalls } = createMemoryStore({
    consent: { ai_processing_allowed: false },
  });
  let called = false;
  const call: StructuredCall = async () => {
    called = true;
    return baseOutput();
  };
  const res = await processProfileTurn(
    "u1",
    { message: "我住在杭州" },
    { store, structuredCall: call },
  );
  assert.equal(called, false);
  assert.equal(res.applied, false);
  assert.equal(res.discarded_reason, "ai_processing_disabled");
  assert.equal(appliedCalls.length, 0);
});

test("cross-session restore reads persisted fields and starts from saved coverage", async () => {
  const { store, states, sessionCalls } = createMemoryStore();
  const firstCall: StructuredCall = async () =>
    baseOutput({
      coverage_updates: [update("city", "杭州", "confirmed")],
    });
  const first = await processProfileTurn(
    "u1",
    { message: "我住在杭州", session_id: "sess-1", turn_id: "t-1" },
    { store, structuredCall: firstCall },
  );
  assert.equal(first.applied, true);

  let secondPrompt = "";
  const secondCall: StructuredCall = async (prompt) => {
    secondPrompt = prompt;
    return baseOutput({
      coverage_updates: [update("housing", "租房", "confirmed")],
    });
  };
  const second = await processProfileTurn(
    "u1",
    { message: "我目前租房住", session_id: "sess-2", turn_id: "t-2" },
    { store, structuredCall: secondCall },
  );
  assert.equal(second.applied, true);
  assert.match(secondPrompt, /杭州/);
  assert.match(secondPrompt, /"status":"confirmed"/);
  assert.equal(states.get("city")?.value, "杭州");
  assert.equal(states.get("housing")?.value, "租房");
  assert.equal(second.coverage_counts.confirmed, 2);
  assert.ok(sessionCalls.some((c) => c.turnId === "t-1"));
  assert.ok(sessionCalls.some((c) => c.turnId === "t-2"));
});

test("turn input carries the exact 7 required keys", () => {
  const payload = buildTurnInput({
    userId: "u1",
    sessionId: "s1",
    message: "hi",
    recentMessages: [],
    storedFields: {},
    authorization: { allowed_scopes: ["onboarding"], allow_sensitive: true },
    entryKey: "movie_role",
    currentFieldKey: "self_description",
  });
  for (const key of [
    "user_id",
    "session_id",
    "当前消息",
    "近期对话",
    "画像摘要",
    "覆盖状态",
    "用户授权",
  ]) {
    assert.ok(key in payload, `missing ${key}`);
  }
  assert.equal(Object.keys(payload).length, 7);
});

test("request parsing rejects invalid field keys and scopes", () => {
  assert.throws(() => parseProfileTurnRequest({ message: "" }), /message/);
  assert.throws(
    () =>
      parseProfileTurnRequest({
        message: "hi",
        current_field_key: "unknown_key",
      }),
    /未知字段/,
  );
  assert.throws(
    () =>
      parseProfileTurnRequest({
        message: "hi",
        authorization: { allowed_scopes: ["bogus"] },
      }),
    /无效授权范围/,
  );
  assert.throws(
    () =>
      validateTurnOutput(
        baseOutput({
          candidate_signals: [{ field_key: "city" }] as never,
        }),
      ),
    /结构化输出|缺少|未知属性|value/,
  );
});

test("coverage matrix counts all 102 fields and tracks missing required", () => {
  const matrix = buildCoverageMatrix({
    city: { field_key: "city", status: "confirmed", value: "杭州" },
    age: { field_key: "age", status: "skipped", value: null },
  });
  assert.equal(matrix.total_fields, 102);
  assert.equal(matrix.required_fields, 100);
  assert.equal(matrix.optional_fields, 2);
  assert.equal(matrix.counts.confirmed, 1);
  assert.equal(matrix.counts.skipped, 1);
  assert.equal(matrix.counts.unknown, 100);
  assert.equal(matrix.missing_required.includes("city"), false);
  assert.equal(matrix.missing_required.includes("age"), false);
  assert.equal(matrix.missing_required.length, 98);
});

test("extractTurnOutput returns validation error after two failures", async () => {
  const result = await extractTurnOutput(
    { 当前消息: "x" },
    {
      turnId: "t",
      structuredCall: async () => ({ nope: true }),
    },
  );
  assert.equal(result.output, null);
  assert.ok(result.error);
});

test("unknown update requires no inference and invalid action is rejected by helper", () => {
  const out = applyConversationalRules(
    baseOutput({
      coverage_updates: [update("city", "杭州", "confirmed")],
      confirmation_items: [
        { field_key: "city", prompt: "确认城市？", proposed_value: "杭州" },
      ],
    }),
    { message: "是的", states: {}, currentFieldKey: "city" },
  );
  assert.equal(out.coverage_updates.length, 1);
  assert.throws(
    () =>
      validateTurnOutput(
        baseOutput({
          confirmation_items: [
            { field_key: "city", prompt: "", proposed_value: "杭州" },
          ],
        }),
      ),
    /prompt/,
  );
  assert.ok(ProfileFieldValidationError);
});
