/**
 * One-shot AI Tab helper + Doubao/SDK smoke for test report.
 * Run: cd projects && node --import tsx scripts/_ai_tab_probe.mjs
 */
import {
  AI_TAB_MODES,
  ARCHIVE_DIMENSIONS,
  ARCHIVE_FIRST_ENTRIES,
  ARCHIVE_FIRST_TOPIC_CHIPS,
  ARCHIVE_PROBES,
  aiTabLabel,
  archiveOpeningMessage,
  defaultAITabMode,
  derivePlanTasksFromLocalProfile,
  deriveSuggestionsFromLocalProfile,
  dimensionsFromCovered,
  idealPartnerCopy,
  inferCoveredFromMessages,
  archiveCanExtract,
  archiveProgressPercent,
  shouldShowArchiveFirstTopicChips,
  isArchiveCompleteFromProfile,
  isIdealGirlfriendProfileReady,
  PLAN_PAGE_TITLE,
} from "../src/lib/ai-tab.ts";
import { getDoubaoSdkConfig } from "../src/lib/ha2-ai-config.ts";
import { Config, LLMClient } from "coze-coding-dev-sdk";

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

const results = [];

function check(name, fn) {
  try {
    fn();
    results.push({ name, status: "pass" });
  } catch (e) {
    results.push({ name, status: "fail", detail: String(e?.message || e) });
  }
}

check("four modes exist", () => {
  assert(AI_TAB_MODES.length === 4, "expected 4 modes");
  assert(AI_TAB_MODES.join(",") === "archive,companion,plan,ideal_girlfriend", "mode order");
});

check("chip labels zh", () => {
  assert(aiTabLabel("archive") === "完善档案", "archive");
  assert(aiTabLabel("companion") === "陪伴", "companion");
  assert(aiTabLabel("plan") === "提升计划", "plan");
  assert(aiTabLabel("ideal_girlfriend", "male") === "理想女友", "gf");
  assert(aiTabLabel("ideal_girlfriend", "female") === "理想男友", "bf");
  assert(aiTabLabel("ideal_girlfriend", null) === "理想对象", "partner");
});

check("six archive facets labels", () => {
  const labels = ARCHIVE_DIMENSIONS.map((d) => d.label);
  assert(labels.length === 6, "need 6");
  for (const need of [
    "工作与日常",
    "理想关系",
    "处理矛盾",
    "生活方式与价值观",
    "家庭与婚姻期待",
    "自我认识",
  ]) {
    assert(labels.includes(need), `missing ${need}`);
  }
});

check("default mode by archive completeness", () => {
  assert(defaultAITabMode(false) === "archive", "incomplete -> archive");
  assert(defaultAITabMode(true) === "companion", "complete -> companion");
  assert(
    isArchiveCompleteFromProfile({ onboarding_stage: "traits_extracted" }) === true,
    "stage complete",
  );
  assert(isArchiveCompleteFromProfile({}) === false, "empty incomplete");
});

check("archive opening is self-discovery warm opener", () => {
  const msg = archiveOpeningMessage("小鹿");
  assert(
    msg.includes("愿意聊的话题") || msg.includes("比起你的条件"),
    "opening should invite a willing topic",
  );
  assert(msg.includes("心动与审美"), "opening should recommend crush entry");
  for (const ban of ["婚恋咨询师", "传统婚恋", "传统 vs"]) {
    assert(!msg.includes(ban), `opening must not include ${ban}`);
  }
});

check("first-conversation entries default to crush", () => {
  assert(ARCHIVE_PROBES.length === 24, "keep 24 probes");
  assert(new Set(ARCHIVE_PROBES.map((p) => p.id)).size === 24, "unique ids");
  assert(ARCHIVE_PROBES[0].id === "rel_person", "default entry probe first");
  assert(ARCHIVE_FIRST_ENTRIES[0].id === "crush", "crush recommended");
  assert(ARCHIVE_FIRST_ENTRIES[0].ask.includes("电影"), "crush ask");
  assert(ARCHIVE_FIRST_TOPIC_CHIPS.length === 6, "4 topics + other + skip");
  assert(
    shouldShowArchiveFirstTopicChips([{ role: "assistant", content: "hi" }]) === true,
    "chips before user reply",
  );
  assert(
    shouldShowArchiveFirstTopicChips([
      { role: "assistant", content: "hi" },
      { role: "user", content: "我想先聊：心动与审美" },
    ]) === false,
    "chips hide after pick",
  );
});

check("opening must not mark coverage (assistant or mis-tagged user)", () => {
  const msg = archiveOpeningMessage("小鹿");
  const asAssistant = inferCoveredFromMessages([{ role: "assistant", content: msg }]);
  assert(asAssistant.length === 0, `assistant opening leaked ${asAssistant.join(",")}`);
  const asUser = inferCoveredFromMessages([{ role: "user", content: msg }]);
  assert(asUser.length === 0, `opening tagged as user leaked ${asUser.join(",")}`);
  const empty = inferCoveredFromMessages([]);
  assert(empty.length === 0, "empty messages");
  assert(archiveProgressPercent([], 0) === 0, "progress starts at 0");
  assert(archiveCanExtract([], 0) === false, "extract locked on enter");
  assert(archiveCanExtract(["work_identity", "relationship_vision", "conflict_approach", "lifestyle_values"], 1) === false, "4 topics + 1 turn still locked");
  assert(archiveCanExtract(["work_identity", "relationship_vision", "conflict_approach", "lifestyle_values"], 4) === true, "4 topics + 4 turns unlock");
});

check("infer covered from TC001-like text", () => {
  const text = `我28岁做产品经理，加班心情差。性格敏感要强真诚。希望找情绪稳定能沟通的人。
父母婚姻影响我。找对象圈子窄怕重蹈覆辙。理想婚姻互相尊重。`;
  const keys = inferCoveredFromMessages([{ role: "user", content: text }]);
  assert(keys.includes("work_identity"), "work");
  assert(keys.includes("self_awareness"), "self");
  assert(keys.includes("relationship_vision") || keys.includes("family_timeline"), "rel/family");
  const dims = dimensionsFromCovered(keys);
  assert(dims.length === 6, "dims view");
});

check("plan tasks from profile shortfalls + ideal", () => {
  const tasks = derivePlanTasksFromLocalProfile({
    self: { growthPoints: ["过度付出", "边界感弱"] },
    ideal: { personality: "情绪稳定、善于沟通", values: "互相尊重" },
  });
  assert(tasks.length >= 2, "tasks");
  assert(tasks.some((t) => t.title.includes("过度付出") || t.title.includes("提升")), "growth");
  assert(tasks.some((t) => t.title.includes("理想") || t.title.includes("情绪")), "ideal");
});

check("plan page title", () => {
  assert(PLAN_PAGE_TITLE === "吸引力和关系提升计划", PLAN_PAGE_TITLE);
});

check("ideal profile ready gate", () => {
  assert(
    isIdealGirlfriendProfileReady({ description: "", personality_tags: [] }) === false,
    "empty not ready",
  );
  assert(
    isIdealGirlfriendProfileReady({
      description: "干净清爽、情绪稳定",
      personality_tags: ["理性", "温柔"],
    }) === true,
    "ready with desc+tags",
  );
});

check("ideal suggestions from portrait", () => {
  const s = deriveSuggestionsFromLocalProfile({
    ideal: { personality: "情绪稳定、能沟通", appearance: "干净清爽", values: "互相尊重" },
    self: { personality: ["敏感", "真诚"] },
  });
  assert(s.has_portrait === true, "has portrait");
  assert(s.ideal_partner_profile.length > 0, "ideal bits");
});

check("idealPartnerCopy gender", () => {
  assert(idealPartnerCopy("男").chipLabel === "理想女友", "男");
  assert(idealPartnerCopy("女").chipLabel === "理想男友", "女");
});

async function probeLlm() {
  try {
    const cfg = getDoubaoSdkConfig();
    results.push({
      name: "doubao env loaded",
      status: "pass",
      detail: `base=${cfg.baseUrl || cfg.modelBaseUrl}`,
    });
  } catch (e) {
    results.push({ name: "doubao env loaded", status: "fail", detail: String(e?.message || e) });
    return;
  }
  try {
    const cfg = getDoubaoSdkConfig();
    const client = new LLMClient(new Config(cfg));
    const gen = client.stream([{ role: "user", content: "只回复一个字：好" }], {
      model: "doubao-seed-2-0-lite-260215",
      temperature: 0.2,
      streaming: true,
    });
    let out = "";
    for await (const chunk of gen) {
      const c = chunk.content;
      if (typeof c === "string") out += c;
    }
    results.push({
      name: "SDK stream lite model",
      status: out.trim() ? "pass" : "fail",
      detail: out.slice(0, 120) || "empty",
    });
  } catch (e) {
    const msg = String(e?.message || e);
    const overdue = /overdue|欠费|403/i.test(msg);
    results.push({
      name: "SDK stream lite model",
      status: overdue ? "blocked" : "fail",
      detail: msg.slice(0, 300),
    });
  }
}

await probeLlm();
console.log(JSON.stringify(results, null, 2));
const failed = results.filter((r) => r.status === "fail").length;
const blocked = results.filter((r) => r.status === "blocked").length;
process.exit(failed || blocked ? 1 : 0);
