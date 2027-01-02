import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { archiveDepthFromMessages } from "../src/lib/ai-tab";
import { composeArchiveProactiveMessage } from "../src/lib/archive-proactive";
import {
  composeUnderstandingParagraph,
  THIN_UNDERSTANDING,
} from "../src/lib/understanding-paragraph";

const projectRoot = fileURLToPath(new URL("../", import.meta.url));

function readProject(relativePath: string): string {
  return readFileSync(resolve(projectRoot, relativePath), "utf8");
}

test("efficient answers advance archive detail progress", () => {
  const before = archiveDepthFromMessages([
    {
      role: "assistant",
      content: "可以简单介绍一下你的个人情况吗？包括年龄、籍贯、学历、毕业院校、身高等。",
    },
  ]);
  assert.equal(before.done, 0);

  const afterFirst = archiveDepthFromMessages([
    {
      role: "assistant",
      content: "可以简单介绍一下你的个人情况吗？包括年龄、籍贯、学历、毕业院校、身高等。",
    },
    { role: "user", content: "我今年二十八岁，杭州人，本科学历，身高一米七。" },
  ]);
  assert.equal(afterFirst.done, 1);

  const afterSecond = archiveDepthFromMessages([
    {
      role: "assistant",
      content: "可以简单介绍一下你的个人情况吗？包括年龄、籍贯、学历、毕业院校、身高等。",
    },
    { role: "user", content: "我今年二十八岁，杭州人，本科学历，身高一米七。" },
    {
      role: "assistant",
      content: "你目前从事什么工作？工作性质、收入水平以及工作强度大概是怎样的？",
    },
    { role: "user", content: "我现在做产品经理，工作节奏比较忙，收入还可以。" },
  ]);
  assert.equal(afterSecond.done, 2);
});

test("progress bar stays visible while the mobile composer is focused", () => {
  const onboarding = readProject("src/components/immersive-first-login.tsx");
  const mainBot = readProject("src/app/ai/page.tsx");
  assert.match(onboarding, /对话进度/);
  assert.doesNotMatch(
    onboarding,
    /ha2-keyboard-collapse[^"]*对话进度|对话进度[\s\S]{0,80}ha2-keyboard-collapse/,
  );
  assert.match(
    onboarding,
    /<div className="mx-5 mb-2 shrink-0 rounded-2xl bg-white\/5 px-4 py-3">\s*<div className="flex items-center justify-between text-\[10px\] text-\[#a5adc2\]">\s*<span>对话进度<\/span>/,
  );
  assert.match(
    mainBot,
    /<div className="mx-5 mb-2 shrink-0 rounded-2xl bg-white\/5 px-4 py-3">\s*<div className="flex items-center justify-between text-\[10px\] text-\[#9C95A8\]">\s*<span>对话进度<\/span>/,
  );
});

test("archive proactive copy states both progress numbers and remaining topics", () => {
  const text = composeArchiveProactiveMessage({
    dateKey: "2026-12-29",
    probeAsk: "你现在每天具体在忙什么？",
    topicLabel: "工作与日常",
    probesDone: 3,
    probesTotal: 24,
    settledFields: 5,
    totalFields: 102,
    remainingTopics: ["工作与日常", "理想关系"],
  });
  assert.equal(
    text,
    "自我发现 3/24\n档案 5/102\n还可以聊：工作与日常、理想关系\n你现在每天具体在忙什么？",
  );
});

test("understanding paragraph uses stored facts and stays honest when thin", () => {
  assert.equal(composeUnderstandingParagraph({}), THIN_UNDERSTANDING);
  const paragraph = composeUnderstandingParagraph({
    fields: {
      age: { field_key: "age", status: "confirmed", value: 28 },
      origin: { field_key: "origin", status: "confirmed", value: "杭州" },
    },
    memories: [{ content: "我现在做产品经理，工作节奏比较忙，收入还可以。" }],
    userLines: ["我今年二十八岁，杭州人，本科学历，身高一米七。"],
  });
  assert.match(paragraph, /^目前了解到：/);
  assert.match(paragraph, /年龄28|28/);
  assert.match(paragraph, /杭州/);
  assert.match(paragraph, /产品经理/);
  assert.doesNotMatch(paragraph, /匹配分/);
  assert.doesNotMatch(paragraph, /你说过/);
  const repeated = composeUnderstandingParagraph({
    fields: {
      occupation: {
        field_key: "occupation",
        status: "confirmed",
        value: "我现在做产品经理，工作节奏比较忙，收入还可以。",
      },
    },
    memories: [{ content: "我现在做产品经理，工作节奏比较忙，收入还可以。" }],
    userLines: ["我现在做产品经理，工作节奏比较忙，收入还可以。"],
  });
  assert.equal(
    repeated,
    "目前了解到：我现在做产品经理，工作节奏比较忙，收入还可以。",
  );
});
