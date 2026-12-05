import assert from "node:assert/strict";
import test from "node:test";
import { upstreamTimeoutMs } from "./upstream.ts";

test("upstream timeout defaults, accepts a longer deploy value and stays bounded", () => {
  assert.equal(upstreamTimeoutMs(3_000, {}), 3_000);
  assert.equal(upstreamTimeoutMs(3_000, { UPSTREAM_TIMEOUT_MS: "60000" }), 60_000);
  assert.equal(upstreamTimeoutMs(10_000, { UPSTREAM_TIMEOUT_MS: "5000" }), 10_000);
  assert.equal(upstreamTimeoutMs(3_000, { UPSTREAM_TIMEOUT_MS: "999999" }), 90_000);
  assert.equal(upstreamTimeoutMs(3_000, { UPSTREAM_TIMEOUT_MS: "abc" }), 3_000);
  assert.equal(upstreamTimeoutMs(3_000, { UPSTREAM_TIMEOUT_MS: "10" }), 3_000);
});
