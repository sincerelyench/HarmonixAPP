import test from "node:test";
import assert from "node:assert/strict";
import {
  IMMERSIVE_ONBOARDING_DONE_KEY,
  getOnboardingContinueRoute,
  getPostLoginRoute,
  hasCompletedImmersiveOnboarding,
} from "../src/lib/onboarding-status";
import {
  ARCHIVE_FIRST_ENTRIES,
  ARCHIVE_FIRST_OTHER_SEND,
  ARCHIVE_FIRST_SKIP_SEND,
  ARCHIVE_OPENING_FRAME,
  archiveOpeningMessage,
} from "../src/lib/ai-tab";
import {
  DIRECT_ONBOARD_DIMENSIONS,
  DIRECT_ONBOARD_QUESTIONS,
} from "../src/lib/direct-onboard-questions";
import {
  ARCHIVE_BOT_NAME_QUESTION,
  buildArchiveNameContinuation,
  directAssistantPrompt,
  DIRECT_ARCHIVE_OPENING_MESSAGE,
  ensureArchiveBotNamePrompt,
  ensureDirectArchiveOpening,
  extractArchiveBotName,
  firstDirectIndexForGroup,
  isArchiveBotNameQuestion,
  isArchiveThreadAwaitingBotName,
  isArchiveThreadOnlyBotNamePrompt,
  isDirectArchiveAssistantText,
  isGentleArchiveOpening,
  mergeArchiveStyleThreads,
  nextDirectQuestionIndex,
  parseArchiveChatStyle,
  parseArchiveProactiveDisplay,
  readStoredArchiveStyleThread,
  refreshLegacyArchiveDisplayText,
  splitArchiveThreadByStyle,
  stripArchiveBotNamePrompt,
  withDirectArchiveOpening,
  writeStoredArchiveStyleThread,
} from "../src/lib/archive-chat-style";
import { sanitizeAssistantDisplayText } from "../src/lib/chat-display";
import {
  emptyHomeBotPrefs,
  mergeHomeBotPrefs,
  normalizeHomeBotPrefs,
} from "../src/lib/home-bots";

const baseUser = {
  id: "u1",
  email: "u1@example.com",
  nickname: null,
  age: null,
  gender: null,
  profile: { city: "杭州" },
};

test("first login routes to the immersive 婚恋档案 onboarding before main UI", () => {
  assert.equal(hasCompletedImmersiveOnboarding(baseUser), false);
  assert.equal(getPostLoginRoute(baseUser), "/onboarding");
});

test("completed first-run onboarding routes to main AI tab", () => {
  const done = {
    ...baseUser,
    profile: {
      city: "杭州",
      onboarding_v11_completed_at: "2026-12-19T00:00:00.000Z",
    },
  };
  assert.equal(hasCompletedImmersiveOnboarding(done), true);
  assert.equal(getPostLoginRoute(done), "/ai");
});

test("completed onboarding resumes the self-discovery bot, not the bot list", () => {
  const done = {
    ...baseUser,
    profile: {
      city: "杭州",
      onboarding_v11_completed_at: "2026-12-19T00:00:00.000Z",
    },
  };
  assert.equal(getOnboardingContinueRoute(done), "/ai?mode=archive");
  assert.equal(getOnboardingContinueRoute(baseUser), "/onboarding");
  assert.equal(getOnboardingContinueRoute(null), "/onboarding");
});

test("null or malformed state never claims completion", () => {
  assert.equal(hasCompletedImmersiveOnboarding(null), false);
  assert.equal(
    hasCompletedImmersiveOnboarding({ ...baseUser, profile: {} }),
    false,
  );
  assert.equal(
    getPostLoginRoute({ ...baseUser, profile: null }),
    "/onboarding",
  );
  assert.equal(typeof IMMERSIVE_ONBOARDING_DONE_KEY, "string");
});


test("first-conversation onboarding exposes exact opening and four entries", () => {
  assert.equal(
    ARCHIVE_OPENING_FRAME,
    "比起你的条件，我们更想知道你是谁。不如从一个你愿意聊的话题开始。",
  );
  assert.deepEqual(
    ARCHIVE_FIRST_ENTRIES.map((entry) => entry.label),
    ["心动与审美", "过去与遗憾", "未来生活", "被理解的瞬间"],
  );
  assert.equal(
    ARCHIVE_FIRST_ENTRIES[0].ask,
    "有没有一个电影、小说或剧集里的人物，让你觉得如果现实中遇到这样的人，你可能会爱上 TA？也可以是真实生活中的人。",
  );
  assert.equal(
    ARCHIVE_FIRST_ENTRIES[1].ask,
    "如果你愿意聊过去，上一段感情中，有没有一件事是你现在仍然觉得遗憾的？",
  );
  assert.equal(
    ARCHIVE_FIRST_ENTRIES[2].ask,
    "想象五年后的一个普通星期天，你希望自己和爱人正在做什么？",
  );
  assert.equal(
    ARCHIVE_FIRST_ENTRIES[3].ask,
    "有没有一个瞬间，别人做了一件很小的事，却让你觉得自己被真正理解了？",
  );
  assert.equal(ARCHIVE_FIRST_OTHER_SEND, "我想聊别的");
  assert.equal(ARCHIVE_FIRST_SKIP_SEND, "暂时跳过");
});

test("efficient archive interview asks the direct questions across 8 dimensions", () => {
  assert.deepEqual([...DIRECT_ONBOARD_DIMENSIONS], [
    "个人背景",
    "家庭环境",
    "成长经历",
    "情感经历",
    "性格与沟通",
    "生活方式",
    "婚恋规划",
    "伴侣期待",
  ]);
  assert.equal(DIRECT_ONBOARD_QUESTIONS.length, 32);
  assert.deepEqual(
    [...new Set(DIRECT_ONBOARD_QUESTIONS.map((item) => item.group))],
    [...DIRECT_ONBOARD_DIMENSIONS],
  );
  for (const dimension of DIRECT_ONBOARD_DIMENSIONS) {
    assert.equal(
      DIRECT_ONBOARD_QUESTIONS.filter((item) => item.group === dimension).length,
      3 + 1,
      `${dimension} should have 4 questions`,
    );
  }
  assert.equal(
    DIRECT_ONBOARD_QUESTIONS[0].question,
    "可以简单介绍一下你的个人情况吗？包括年龄、籍贯、学历、毕业院校、身高等。",
  );
  assert.equal(
    DIRECT_ONBOARD_QUESTIONS[31].question,
    "你希望伴侣能够满足你哪些情感需求？你认为自己又能够为伴侣和这段关系提供什么？",
  );
  const joined = DIRECT_ONBOARD_QUESTIONS.map((item) => item.question).join("\n");
  for (const banned of ["心动与审美", "心动审美", "过去与遗憾", "过去遗憾", "未来生活", "被理解的瞬间"]) {
    assert.equal(joined.includes(banned), false, `efficient questions must not wrap ${banned}`);
  }
});

test("archive chat style helpers resume the next unanswered direct question", () => {
  assert.equal(parseArchiveChatStyle("direct"), "direct");
  assert.equal(parseArchiveChatStyle("flexible"), "flexible");
  assert.equal(parseArchiveChatStyle("other"), "flexible");
  assert.equal(nextDirectQuestionIndex([]), 0);
  assert.equal(
    nextDirectQuestionIndex([
      { role: "assistant", content: DIRECT_ONBOARD_QUESTIONS[0].question },
      { role: "user", content: "我 28 岁，在杭州。" },
    ]),
    1,
  );
  assert.equal(directAssistantPrompt(0), DIRECT_ONBOARD_QUESTIONS[0].question);
  assert.match(directAssistantPrompt(32), /8 个方面已经聊完了/);
  assert.equal(firstDirectIndexForGroup("家庭环境", []), 4);
  assert.equal(
    firstDirectIndexForGroup("家庭环境", [
      { role: "assistant", content: DIRECT_ONBOARD_QUESTIONS[4].question },
    ]),
    5,
  );
  assert.equal(
    firstDirectIndexForGroup("个人背景", [
      { role: "assistant", content: DIRECT_ONBOARD_QUESTIONS[0].question },
      { role: "assistant", content: DIRECT_ONBOARD_QUESTIONS[1].question },
      { role: "assistant", content: DIRECT_ONBOARD_QUESTIONS[2].question },
      { role: "assistant", content: DIRECT_ONBOARD_QUESTIONS[3].question },
    ]),
    0,
  );
  assert.equal(isDirectArchiveAssistantText(DIRECT_ONBOARD_QUESTIONS[0].question), true);
  assert.equal(isDirectArchiveAssistantText("欢迎你，我是你的合拍 AI"), false);
});

test("efficient archive opening introduces the 8 themes and drops story-topic copy", () => {
  for (const dimension of DIRECT_ONBOARD_DIMENSIONS) {
    assert.equal(
      DIRECT_ARCHIVE_OPENING_MESSAGE.includes(dimension),
      true,
      `efficient opening must introduce ${dimension}`,
    );
  }
  for (const banned of [
    "心动与审美",
    "过去与遗憾",
    "未来生活",
    "被理解的瞬间",
    "我想聊别的",
    "暂时跳过",
  ]) {
    assert.equal(
      DIRECT_ARCHIVE_OPENING_MESSAGE.includes(banned),
      false,
      `efficient opening must not recommend ${banned}`,
    );
  }
  const gentle =
    "你好 阿宁。比起你的条件，我们更想知道你是谁。不如从一个你愿意聊的话题开始。很多人会从「心动与审美」聊起，你也可以选更想聊的话题，或说「我想聊别的」「暂时跳过」。";
  assert.equal(isGentleArchiveOpening(gentle), true);
  assert.deepEqual(withDirectArchiveOpening([{ role: "assistant", content: gentle }]), [
    { role: "assistant", content: DIRECT_ARCHIVE_OPENING_MESSAGE },
  ]);
});

test("legacy persisted archive copy is normalized for display only", () => {
  const oldProactive = [
    "早上好，我是「自我发现」。今天是 1月1日。",
    "档案进展：自我发现细节 3/24，已确认档案字段 8/102。",
  ].join("\n");
  const refreshed = refreshLegacyArchiveDisplayText(oldProactive);
  assert.equal(refreshed.includes("自我发现"), false);
  assert.match(refreshed, /早上好，我是 VIA。今天是 1月1日。/);
  assert.match(refreshed, /了解进展：已聊 3\/24，已确认档案字段 8\/102。/);

  const oldDirectOpening = `我们按这 8 个方面直接了解你：${DIRECT_ONBOARD_DIMENSIONS.join("、")}。你可以点上面的主题切换，或直接回答下面的问题。`;
  assert.equal(
    refreshLegacyArchiveDisplayText(oldDirectOpening),
    DIRECT_ARCHIVE_OPENING_MESSAGE,
  );
  assert.equal(
    refreshLegacyArchiveDisplayText("欢迎你，我是你的 VIA——陪你做自我发现的 personal 社交 agent。"),
    "欢迎你，我是你的 VIA——陪你慢慢认识自己的 personal 社交 agent。",
  );
});

test("archive proactive message is parsed into progress + question for display", () => {
  const current = [
    "早上好，我是 VIA。今天是 1月1日。",
    "想起一句话：我们爱上的，常常不是条件表上的人，而是某个瞬间让心里「咯噔」一下的人。",
    "了解进展：已聊 0/24，已确认档案字段 0/102。",
    "今天想听你讲个故事（理想关系）：",
    "「有没有一个电影、小说或剧集里的人物，让你觉得如果现实中遇到这样的人，你可能会爱上 TA？也可以是真实生活中的人。」",
    "不用写很多，一两句真实的就好；不想聊这个，回「换一个」我换一题。",
  ].join("\n");
  assert.deepEqual(parseArchiveProactiveDisplay(current), {
    probesDone: 0,
    probesTotal: 24,
    settledFields: 0,
    totalFields: 102,
    topicLabel: "理想关系",
    question:
      "有没有一个电影、小说或剧集里的人物，让你觉得如果现实中遇到这样的人，你可能会爱上 TA？也可以是真实生活中的人。",
    canSwitch: true,
  });

  const legacy = [
    "早上好，我是「自我发现」。今天是 1月1日。",
    "档案进展：自我发现细节 3/24，已确认档案字段 8/102。",
    "今天想听你讲个故事（心动与审美）：",
    "「你最近一次心动是因为什么？」",
    "不用写很多，一两句真实的就好；不想聊这个，回「换一个」我换一题。",
  ].join("\n");
  const parsedLegacy = parseArchiveProactiveDisplay(legacy);
  assert.equal(parsedLegacy?.probesDone, 3);
  assert.equal(parsedLegacy?.probesTotal, 24);
  assert.equal(parsedLegacy?.settledFields, 8);
  assert.equal(parsedLegacy?.totalFields, 102);
  assert.equal(parsedLegacy?.topicLabel, "心动与审美");
  assert.equal(parsedLegacy?.question, "你最近一次心动是因为什么？");

  const withoutFields = [
    "了解进展：已聊 5/24。",
    "今天想听你讲个故事（生活价值观）：",
    "「你理想中的周末怎么过？」",
  ].join("\n");
  assert.deepEqual(parseArchiveProactiveDisplay(withoutFields), {
    probesDone: 5,
    probesTotal: 24,
    settledFields: null,
    totalFields: null,
    topicLabel: "生活价值观",
    question: "你理想中的周末怎么过？",
    canSwitch: false,
  });

  const truncated = [
    "了解进展：已聊 1/24。",
    "今天想听你讲个故事（自我觉察）：",
    "「如果没有人知道，你最想改变自己的哪一点",
  ].join("\n");
  assert.equal(
    parseArchiveProactiveDisplay(truncated)?.question,
    "如果没有人知道，你最想改变自己的哪一点",
  );

  assert.equal(parseArchiveProactiveDisplay("今天天气不错"), null);
  assert.equal(parseArchiveProactiveDisplay("了解进展：已聊 0/24。"), null);
});

test("leaked seed tool-call markup is stripped from assistant display text", () => {
  const leaked =
    '<seed:tool_call><function name="event"><parameter name="event" string="parameter" string="true">{"type":"user_message"}</parameter></function></seed:tool_call>';
  assert.equal(sanitizeAssistantDisplayText(leaked), "");
  assert.equal(
    sanitizeAssistantDisplayText(`前文\n${leaked}\n后文`),
    "前文\n\n后文",
  );
  assert.equal(
    sanitizeAssistantDisplayText('正在想<seed:tool_call><function name="x">'),
    "正在想",
  );
  assert.equal(
    sanitizeAssistantDisplayText("正常的中文回复，没有标记。"),
    "正常的中文回复，没有标记。",
  );
});

test("leaked profile block and markdown emphasis are stripped for friendly text", () => {
  const leaked = [
    "<profile>",
    "# 自我发现档案",
    "- **昵称**：朋友",
    "- **心动与审美**：会被电影里沉稳睿智、年长、事业更成功、且对自己温和的男性角色吸引；现实中也容易对这类男性心动",
    "</profile>",
    "",
    "我听到一个很清晰的画面：**比你成熟、走在前面，但不居高临下，反而把温和留给你**。那种心动可能不只是\"他厉害\"，而是\"他那么稳，却愿意对我柔软\"——被这样的人看见和善待，会让人觉得自己是特别的。",
    "",
    "想多问一句：你记得最早让你有这种感觉的，是哪个角色或哪个人吗？是他做了什么、说了什么，让你心里\"咯噔\"一下？",
  ].join("\n");
  const cleaned = sanitizeAssistantDisplayText(leaked);
  assert.equal(cleaned.includes("<profile>"), false);
  assert.equal(cleaned.includes("</profile>"), false);
  assert.equal(cleaned.includes("自我发现档案"), false);
  assert.equal(cleaned.includes("**"), false);
  assert.equal(cleaned.startsWith("我听到一个很清晰的画面：比你成熟"), true);
  assert.equal(cleaned.includes("想多问一句：你记得最早让你有这种感觉的"), true);

  assert.equal(
    sanitizeAssistantDisplayText("正在记录<profile>\n# 档案\n内容"),
    "正在记录",
  );
  assert.equal(
    sanitizeAssistantDisplayText("## 标题\n**加粗**正文"),
    "标题\n加粗正文",
  );
});

test("legacy mixed archive thread splits so direct questions never stay in 柔和", () => {
  const gentleOpening =
    "你好 阿宁。比起你的条件，我们更想知道你是谁。不如从一个你愿意聊的话题开始。很多人会从「心动与审美」聊起，你也可以选更想聊的话题，或说「我想聊别的」「暂时跳过」。";
  const gentleReply = "我听到一个很清晰的画面：你希望那个人成熟而温和。";
  const workQuestion = DIRECT_ONBOARD_QUESTIONS[1].question;
  assert.match(workQuestion, /工作/);
  assert.match(workQuestion, /收入/);
  const mixed = [
    { role: "assistant", content: gentleOpening },
    { role: "user", content: "我喜欢电影里沉稳睿智的人。" },
    { role: "assistant", content: gentleReply },
    { role: "assistant", content: DIRECT_ONBOARD_QUESTIONS[0].question },
    { role: "user", content: "我 28 岁，在杭州，本科。" },
    { role: "assistant", content: workQuestion },
  ];
  const split = splitArchiveThreadByStyle(mixed);
  assert.deepEqual(
    split.flexible.map((m) => m.role),
    ["assistant", "user", "assistant"],
  );
  assert.equal(
    split.flexible.some((m) => m.content === workQuestion),
    false,
  );
  assert.equal(
    split.flexible.some((m) => m.content.includes("你目前从事什么工作")),
    false,
  );
  assert.deepEqual(
    split.direct.map((m) => m.role),
    ["assistant", "user", "assistant"],
  );
  const direct = ensureDirectArchiveOpening(split.direct);
  assert.equal(direct[0].content, DIRECT_ARCHIVE_OPENING_MESSAGE);
  assert.equal(direct[1].content, DIRECT_ONBOARD_QUESTIONS[0].question);
  assert.equal(direct[3].content, workQuestion);
});

test("柔和 and 高效 keep separate threads when switching styles", () => {
  const gentle = [
    { role: "assistant" as const, content: "你好 阿宁。比起你的条件，我们更想知道你是谁。" },
    { role: "user" as const, content: "柔和里聊过的电影。" },
    { role: "assistant" as const, content: "我听见了那个心动的瞬间。" },
  ];
  const direct = [
    { role: "assistant" as const, content: DIRECT_ARCHIVE_OPENING_MESSAGE },
    { role: "assistant" as const, content: DIRECT_ONBOARD_QUESTIONS[0].question },
    { role: "user" as const, content: "我 28 岁，在杭州。" },
    { role: "assistant" as const, content: DIRECT_ONBOARD_QUESTIONS[1].question },
  ];

  // Server archive currently holds 柔和; 高效 comes from the browser cache.
  const mergedFromFlexible = mergeArchiveStyleThreads({
    serverThread: gentle,
    stored: { flexible: gentle.slice(0, 1), direct },
  });
  assert.deepEqual(mergedFromFlexible.flexible, gentle);
  assert.deepEqual(mergedFromFlexible.direct, direct);

  // Server archive currently holds 高效; 柔和 comes from the browser cache.
  const mergedFromDirect = mergeArchiveStyleThreads({
    serverThread: direct,
    stored: { flexible: gentle, direct: [] },
  });
  assert.deepEqual(mergedFromDirect.flexible, gentle);
  assert.equal(mergedFromDirect.direct[0].content, DIRECT_ARCHIVE_OPENING_MESSAGE);
  assert.equal(
    mergedFromDirect.flexible.some((m) => m.content === DIRECT_ONBOARD_QUESTIONS[1].question),
    false,
  );

  // Legacy direct thread without the 8-theme opening gets it back.
  const legacyDirect = mergeArchiveStyleThreads({
    serverThread: [{ role: "assistant", content: DIRECT_ONBOARD_QUESTIONS[1].question }],
    stored: null,
  });
  assert.equal(legacyDirect.flexible.length, 0);
  assert.deepEqual(legacyDirect.direct, [
    { role: "assistant", content: DIRECT_ARCHIVE_OPENING_MESSAGE },
    { role: "assistant", content: DIRECT_ONBOARD_QUESTIONS[1].question },
  ]);
});

test("browser cache stores 柔和 and 高效 threads under separate style slots", () => {
  const store = new Map<string, string>();
  const globalWithWindow = globalThis as { window?: unknown };
  const previousWindow = globalWithWindow.window;
  globalWithWindow.window = {
    localStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
    },
  };
  try {
    writeStoredArchiveStyleThread("u1", "flexible", [
      { role: "assistant", content: "柔和开场" },
      { role: "user", content: "柔和回答" },
    ]);
    writeStoredArchiveStyleThread("u1", "direct", [
      { role: "assistant", content: DIRECT_ARCHIVE_OPENING_MESSAGE },
      { role: "assistant", content: DIRECT_ONBOARD_QUESTIONS[0].question },
    ]);
    assert.deepEqual(readStoredArchiveStyleThread("u1", "flexible"), [
      { role: "assistant", content: "柔和开场" },
      { role: "user", content: "柔和回答" },
    ]);
    assert.deepEqual(readStoredArchiveStyleThread("u1", "direct"), [
      { role: "assistant", content: DIRECT_ARCHIVE_OPENING_MESSAGE },
      { role: "assistant", content: DIRECT_ONBOARD_QUESTIONS[0].question },
    ]);

    writeStoredArchiveStyleThread("u1", "flexible", [
      { role: "assistant", content: "柔和开场" },
    ]);
    // Updating one style must not erase the other style's cached thread.
    assert.equal(readStoredArchiveStyleThread("u1", "direct").length, 2);
  } finally {
    if (previousWindow === undefined) {
      delete globalWithWindow.window;
    } else {
      globalWithWindow.window = previousWindow;
    }
  }
});


test("bot naming question leads both 柔和 and 高效 before normal chat", () => {
  assert.equal(ARCHIVE_BOT_NAME_QUESTION, "你希望我叫什么名字？");
  assert.equal(isArchiveBotNameQuestion("你希望我叫什么名字？"), true);
  assert.equal(isArchiveBotNameQuestion("你好"), false);

  assert.equal(extractArchiveBotName("小七"), "小七");
  assert.equal(extractArchiveBotName("叫你小七吧"), "小七");
  assert.equal(extractArchiveBotName("我希望你叫小七"), "小七");
  assert.equal(extractArchiveBotName("以后你就叫阿澈吧"), "阿澈");
  assert.equal(extractArchiveBotName("随便"), "VIA");
  assert.equal(extractArchiveBotName(" "), "VIA");

  const pending = [
    { role: "assistant" as const, content: ARCHIVE_BOT_NAME_QUESTION },
  ];
  assert.equal(isArchiveThreadAwaitingBotName(pending), true);

  const gentle = buildArchiveNameContinuation({
    style: "flexible",
    name: "小七",
    flexibleOpening: archiveOpeningMessage("", "小七"),
  });
  assert.equal(gentle[0].content, "好的，以后你可以叫我「小七」。");
  assert.match(gentle[1].content, /我是你的 小七/);
  assert.equal(isArchiveThreadAwaitingBotName([...pending, ...gentle]), false);
  assert.equal(archiveOpeningMessage("", "小七").includes("VIA"), false);

  const direct = buildArchiveNameContinuation({
    style: "direct",
    name: "小七",
    flexibleOpening: archiveOpeningMessage("", "小七"),
  });
  assert.equal(direct[0].content, "好的，以后你可以叫我「小七」。");
  assert.equal(direct[1].content, DIRECT_ARCHIVE_OPENING_MESSAGE);
  assert.equal(direct[2].content, DIRECT_ONBOARD_QUESTIONS[0].question);

  // Pending naming keeps the question first and never prepends direct opening.
  assert.deepEqual(ensureDirectArchiveOpening(pending), pending);
  assert.deepEqual(withDirectArchiveOpening(pending), pending);

  // Existing unnamed threads receive the naming question as the next line.
  const existing = [
    { role: "assistant" as const, content: "我听到一个很清晰的画面：你希望那个人成熟而温和。" },
    { role: "user" as const, content: "嗯，是的。" },
  ];
  const prompted = ensureArchiveBotNamePrompt(existing, "");
  assert.equal(prompted.length, existing.length + 1);
  assert.equal(prompted[prompted.length - 1].content, ARCHIVE_BOT_NAME_QUESTION);
  assert.equal(isArchiveThreadAwaitingBotName(prompted), true);
  assert.equal(isArchiveThreadOnlyBotNamePrompt(prompted), false);
  assert.equal(ensureArchiveBotNamePrompt(prompted, "").length, prompted.length);
  assert.deepEqual(stripArchiveBotNamePrompt(prompted), existing);
  assert.deepEqual(ensureArchiveBotNamePrompt(existing, "小七"), existing);
  assert.equal(isArchiveThreadOnlyBotNamePrompt(pending), true);

  const existingFlex = buildArchiveNameContinuation({
    style: "flexible",
    name: "小七",
    flexibleOpening: archiveOpeningMessage("", "小七"),
    existingThread: true,
  });
  assert.deepEqual(existingFlex, [
    { role: "assistant", content: "好的，以后你可以叫我「小七」。" },
  ]);
  const existingDirect = buildArchiveNameContinuation({
    style: "direct",
    name: "小七",
    flexibleOpening: archiveOpeningMessage("", "小七"),
    existingThread: true,
    directResumePrompt: DIRECT_ONBOARD_QUESTIONS[1].question,
  });
  assert.deepEqual(existingDirect, [
    { role: "assistant", content: "好的，以后你可以叫我「小七」。" },
    { role: "assistant", content: DIRECT_ONBOARD_QUESTIONS[1].question },
  ]);
});

test("naming exchange stays in its own style thread when splitting and merging", () => {
  const namingDirect = [
    { role: "assistant", content: ARCHIVE_BOT_NAME_QUESTION },
    { role: "user", content: "小七" },
    { role: "assistant", content: "好的，以后你可以叫我「小七」。" },
    { role: "assistant", content: DIRECT_ARCHIVE_OPENING_MESSAGE },
    { role: "assistant", content: DIRECT_ONBOARD_QUESTIONS[0].question },
  ];
  const split = splitArchiveThreadByStyle(namingDirect);
  assert.deepEqual(split.direct, namingDirect);
  assert.deepEqual(split.flexible, []);

  const pendingDirect = [
    { role: "assistant" as const, content: ARCHIVE_BOT_NAME_QUESTION },
  ];
  const pendingSplit = splitArchiveThreadByStyle(pendingDirect, "direct");
  assert.deepEqual(pendingSplit.direct, pendingDirect);
  assert.deepEqual(pendingSplit.flexible, []);
  const mergedPending = mergeArchiveStyleThreads({
    serverThread: pendingDirect,
    stored: { flexible: [], direct: [] },
    activeStyle: "direct",
  });
  assert.deepEqual(mergedPending.direct, pendingDirect);
  assert.deepEqual(mergedPending.flexible, []);

  const merged = mergeArchiveStyleThreads({
    serverThread: namingDirect,
    stored: { flexible: [], direct: [] },
    activeStyle: "direct",
  });
  assert.deepEqual(merged.direct, namingDirect);
});

test("primary bot name survives profile merge even without other bot prefs", () => {
  const local = emptyHomeBotPrefs();
  const merged = mergeHomeBotPrefs(local, {
    home_bots: { primaryBotName: "小七" },
  });
  assert.equal(merged.primaryBotName, "小七");
  assert.deepEqual(normalizeHomeBotPrefs({ primaryBotName: " 小七 " }).primaryBotName, "小七");

  // Clearing the name persists when the profile explicitly carries an empty name.
  const withName = { ...emptyHomeBotPrefs(), primaryBotName: "小七" };
  const cleared = mergeHomeBotPrefs(withName, {
    home_bots: { primaryBotName: "" },
  });
  assert.equal(cleared.primaryBotName, "");
});
