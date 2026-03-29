import { describe, expect, it } from "vitest";

import { API_BASE_URL } from "./client";
import { chatStreamUrl } from "./chat";

describe("chatStreamUrl", () => {
  it("encodes query params correctly", () => {
    const prompt = "给我一个自然开场白 & 周末计划";
    const url = chatStreamUrl(12, 34, prompt);
    const parsed = new URL(url, "http://localhost");

    expect(url).toContain(`${API_BASE_URL}/chat/stream?`);
    expect(url).toContain("match_id=12");
    expect(url).toContain("user_id=34");
    expect(parsed.searchParams.get("prompt")).toBe(prompt);
  });
});
