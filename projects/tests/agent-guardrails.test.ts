import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ARCHIVE_PROBES } from "../src/lib/ai-tab";
import {
  IOS_DEFAULT_TTS_SPEAKER,
  IOS_MALE_TTS_SPEAKER,
  speakerForUserGender,
  toHttpTtsSpeaker,
} from "../src/lib/tts-speaker";

const projectRoot = fileURLToPath(new URL("../", import.meta.url));

function readProject(relativePath: string): string {
  return readFileSync(resolve(projectRoot, relativePath), "utf8");
}

test("guest onboarding continuation opens the archive chat, never the bot list", () => {
  const finishSource = readProject("src/components/immersive-first-login.tsx");
  assert.match(
    finishSource,
    /window\.location\.replace\(withBasePath\("\/ai\?mode=archive"\)\)/,
  );
  assert.doesNotMatch(finishSource, /\/ai\?onboard=archive/);

  for (const page of ["src/app/login/page.tsx", "src/app/register/page.tsx"]) {
    const source = readProject(page);
    assert.match(source, /getOnboardingContinueRoute/);
    assert.match(source, /guestId\s*\?/);
  }
});

test("guest chat keeps a visible registration escape hatch", () => {
  const source = readProject("src/app/ai/page.tsx");
  assert.match(source, /体验模式 · 注册后保存你的记录/);
  assert.match(source, /href="\/register"/);
});

test("archive progress keeps the 24-probe contract", () => {
  assert.equal(ARCHIVE_PROBES.length, 24);
});

test("Doubao HTTP TTS keeps jupiter→uranus mapping and gender-opposite defaults", () => {
  assert.equal(speakerForUserGender("男"), IOS_DEFAULT_TTS_SPEAKER);
  assert.equal(speakerForUserGender("女"), IOS_MALE_TTS_SPEAKER);
  assert.equal(
    toHttpTtsSpeaker(IOS_DEFAULT_TTS_SPEAKER),
    "zh_female_vv_uranus_bigtts",
  );
  assert.equal(
    toHttpTtsSpeaker(IOS_MALE_TTS_SPEAKER),
    "zh_male_m191_uranus_bigtts",
  );
  const browserTts = readProject("src/lib/browser-tts.ts");
  assert.match(
    browserTts,
    /const allowBrowser = opts\.allowBrowserFallback === true;/,
  );
});

test("next.config keeps Coze SDK server-external for page-data collection", () => {
  const config = readProject("next.config.ts");
  assert.match(config, /serverExternalPackages/);
  for (const pkg of [
    "coze-coding-dev-sdk",
    "@langchain/core",
    "@langchain/openai",
  ]) {
    assert.ok(config.includes(`'${pkg}'`), `missing ${pkg} in serverExternalPackages`);
  }
});

test("mobile web hides archive topic chips and keeps transcript readable with keyboard", () => {
  const css = readProject("src/app/globals.css");
  assert.match(css, /\.ha2-archive-topic-chips/);
  assert.match(css, /max-width:\s*767px/);
  assert.match(css, /data-ha2-keyboard="open"/);
  assert.match(css, /\.ha2-chat-transcript/);
  assert.match(css, /min-height:\s*8rem/);
  assert.match(css, /\.ha2-archive-topic-chips:not\(\.ha2-archive-topic-chips-main\)/);
  assert.match(css, /\.ha2-archive-topic-chips-main/);
  assert.match(css, /max-height:\s*2rem/);

  for (const file of [
    "src/app/ai/page.tsx",
    "src/components/steps/chat-step.tsx",
  ]) {
    const source = readProject(file);
    assert.match(source, /ha2-archive-topic-chips/, `${file} must mark archive topic chips`);
    assert.match(source, /ha2-chat-transcript/, `${file} must mark the chat transcript`);
  }

  const onboarding = readProject("src/components/immersive-first-login.tsx");
  assert.match(onboarding, /ha2-chat-transcript/, "onboarding must mark the chat transcript");
  assert.doesNotMatch(onboarding, /选个话题开始/);
  assert.match(onboarding, /开始柔和/);
  assert.match(onboarding, /startingDirect \? "正在准备…" : "开始"/);
  assert.doesNotMatch(onboarding, /开始高效/);
  assert.match(onboarding, /label: "柔和"/);
  assert.match(onboarding, /label: "高效"/);
  assert.match(onboarding, /选择你的性别/);
  assert.match(onboarding, /value: "male", label: "男"/);
  assert.match(onboarding, /value: "female", label: "女"/);
  assert.match(onboarding, /value: "other", label: "其他"/);
  assert.match(onboarding, /JSON.stringify\(\{ gender \}\)/);
  assert.match(onboarding, /对话进度/);
  assert.match(onboarding, /style === "direct"/);
  assert.match(onboarding, /DIRECT_ONBOARD_DIMENSIONS/);
  assert.match(onboarding, /ha2-archive-topic-chips-main/);

  const mainBot = readProject("src/app/ai/page.tsx");
  assert.match(mainBot, /ha2-archive-topic-chips-main/);
  assert.match(mainBot, /DIRECT_ONBOARD_DIMENSIONS/);
  assert.match(mainBot, /firstDirectIndexForGroup/);
  assert.match(mainBot, /ARCHIVE_FIRST_TOPIC_CHIPS/);
  assert.match(mainBot, /withDirectArchiveOpening/);
  assert.match(mainBot, /DIRECT_ARCHIVE_OPENING_MESSAGE/);

  const hook = readProject("src/hooks/use-visual-viewport-lock.ts");
  assert.match(hook, /keyboardOpen/);
  assert.match(hook, /isChatKeyboardOpen/);
});

test("companion Today card stays around half a screen and keeps details reachable", () => {
  const card = readProject("src/components/today-brief-card.tsx");
  const css = readProject("src/app/globals.css");
  assert.match(card, /ha2-today-brief/);
  assert.match(card, /max-h-\[50dvh\]/);
  assert.match(card, /detailsOpen/);
  assert.match(card, /详情：建议说明、新闻和最近消息/);
  assert.match(card, /onChat\(/);
  assert.match(css, /\.ha2-today-brief/);
  assert.match(css, /max-height:\s*50dvh/);
});

test("onboarding hides intro topic chips and shows efficient theme chips in chat", () => {
  const source = readProject("src/components/immersive-first-login.tsx");
  assert.doesNotMatch(source, /选个话题开始/);
  assert.doesNotMatch(source, /我想聊别的/);
  assert.match(source, /DIRECT_ONBOARD_QUESTIONS/);
  assert.match(source, /DIRECT_ONBOARD_DIMENSIONS/);
  assert.match(source, /firstDirectIndexForGroup/);
  assert.match(source, /对话进度/);
  assert.match(source, /请选择性别/);
  assert.match(source, /disabled=\{finishing \|\| savingGender \|\| !gender\}/);
  assert.doesNotMatch(source, /TOPIC_DIRECT_QUESTION_ID/);
  assert.doesNotMatch(source, /32 题/);
});

test("main archive bot can switch 柔和/高效 anytime and persist the choice", () => {
  const source = readProject("src/app/ai/page.tsx");
  assert.match(source, /label: "柔和"/);
  assert.match(source, /label: "高效"/);
  assert.match(source, /writeStoredArchiveChatStyle/);
  assert.match(source, /onboarding_v11_style/);
  assert.match(source, /archiveChatStyle === "direct"/);
  assert.match(source, /DIRECT_ONBOARD_DIMENSIONS\.map/);
});

test("ha2 miniprogram has a valid appid and all tab pages exist", () => {
  const projectConfig = JSON.parse(readProject("project.config.json")) as {
    appid?: string;
  };
  assert.ok(projectConfig.appid);
  assert.notEqual(projectConfig.appid, "__LOCAL_WECHAT_APPID__");

  const appJson = JSON.parse(readProject("miniprogram/app.json")) as {
    pages?: string[];
    tabBar?: { list?: Array<{ pagePath: string }> };
  };
  const pages = appJson.pages ?? [];
  for (const item of appJson.tabBar?.list ?? []) {
    assert.ok(
      pages.includes(item.pagePath),
      `${item.pagePath} is missing from app.json pages`,
    );
    assert.ok(
      existsSync(resolve(projectRoot, "miniprogram", `${item.pagePath}.ts`)),
      `${item.pagePath}.ts is missing`,
    );
  }
});
