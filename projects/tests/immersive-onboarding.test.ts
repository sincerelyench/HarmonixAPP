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
} from "../src/lib/ai-tab";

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
