import assert from "node:assert/strict";
import test from "node:test";
import { shouldWarm, WARMUP_INTERVAL_MS, warmupTargets } from "./warmup.ts";

test("warm-ups are throttled per interval", () => {
  assert.equal(shouldWarm(null, 1_000), true);
  assert.equal(shouldWarm(1_000, 1_000 + WARMUP_INTERVAL_MS - 1), false);
  assert.equal(shouldWarm(1_000, 1_000 + WARMUP_INTERVAL_MS), true);
  assert.equal(shouldWarm(5_000, 1_000), true, "clock going backwards must not block warm-ups forever");
});

test("targets are the health endpoints of the configured APIs, without duplicates", () => {
  assert.deepEqual(
    warmupTargets({
      LEARNING_API_BASE_URL: "https://learning.example/",
      PROGRESS_API_BASE_URL: "https://progress.example",
      FEEDBACK_OPS_API_BASE_URL: "https://learning.example",
    }),
    ["https://learning.example/healthz", "https://progress.example/healthz"],
  );
  assert.equal(warmupTargets({}).length, 3);
});
