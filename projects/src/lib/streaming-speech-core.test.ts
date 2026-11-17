import assert from "node:assert/strict";
import test from "node:test";

import {
  consumeSseData,
  takeSpeakable,
  textFromSsePayload,
} from "./streaming-speech-core.ts";

test("speaks a finished clause before the rest of the reply", () => {
  const first = takeSpeakable("我在。后面还没说完");
  assert.deepEqual(first.pieces, ["我在。"]);
  assert.equal(first.rest, "后面还没说完");
  const rest = takeSpeakable(first.rest, true);
  assert.deepEqual(rest.pieces, ["后面还没说完"]);
});

test("does not speak a short fragment with no break", () => {
  const held = takeSpeakable("还在说");
  assert.deepEqual(held.pieces, []);
  assert.equal(held.rest, "还在说");
});

test("keeps an SSE line that arrives split across chunks", () => {
  const first = consumeSseData('data: {"content":"你');
  assert.deepEqual(first.payloads, []);
  assert.equal(first.rest, 'data: {"content":"你');
  const second = consumeSseData(`${first.rest}好"}\n\n`);
  assert.deepEqual(second.payloads, ['{"content":"你好"}']);
  assert.equal(textFromSsePayload(second.payloads[0]).text, "你好");
});
