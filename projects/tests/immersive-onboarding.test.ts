import test from "node:test";
import assert from "node:assert/strict";
import {
  IMMERSIVE_ONBOARDING_DONE_KEY,
  getPostLoginRoute,
  hasCompletedImmersiveOnboarding,
} from "../src/lib/onboarding-status";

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
