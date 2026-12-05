import assert from "node:assert/strict";
import { test } from "node:test";
import { parseDemoState } from "./demo-state.ts";

test("accepts saved category-only demo settings", () => {
  assert.deepEqual(parseDemoState(JSON.stringify({ version: 1, category: "B", savedAt: "2026-12-01T10:00:00.000Z" })), {
    version: 1,
    category: "B",
    savedAt: "2026-12-01T10:00:00.000Z",
  });
});

test("accepts a complete optional diagnosis", () => {
  const state = {
    version: 1,
    category: "C+E",
    savedAt: "2026-12-01T10:00:00.000Z",
    diagnosis: {
      goal: "within-quarter",
      confidence: 2,
      difficultAreas: "Zrozumienie sytuacji",
      formats: ["text", "diagram"],
      firstStep: "explanation-first",
    },
  };

  assert.deepEqual(parseDemoState(JSON.stringify(state)), state);
});

test("rejects malformed or out-of-range stored values", () => {
  assert.equal(parseDemoState("{"), null);
  assert.equal(parseDemoState(JSON.stringify({ version: 1, category: "D", savedAt: "now" })), null);
  assert.equal(parseDemoState(JSON.stringify({
    version: 1,
    category: "C",
    savedAt: "now",
    diagnosis: { goal: "unsure", confidence: 9, difficultAreas: "", formats: ["text"], firstStep: "answer-first" },
  })), null);
  assert.equal(parseDemoState(JSON.stringify({
    version: 1,
    category: "C",
    savedAt: "now",
    diagnosis: { goal: "unsure", confidence: 2, difficultAreas: "", formats: [], firstStep: "answer-first" },
  })), null);
});
