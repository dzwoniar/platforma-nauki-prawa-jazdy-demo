import assert from "node:assert/strict";
import test from "node:test";
import {
  emptyOutbox,
  enqueue,
  MAX_OUTBOX_ENTRIES,
  MAX_SEND_ATTEMPTS,
  parseOutbox,
  recordFailedAttempt,
  removeEntry,
  sendFeedback,
} from "./feedback-outbox.ts";

const entry = (key, overrides = {}) => ({
  idempotencyKey: `feedback-key-${String(key).padStart(4, "0")}`,
  materialId: "m-1",
  signal: "unclear",
  queuedAt: "2026-12-02T10:00:00.000Z",
  attempts: 0,
  ...overrides,
});

test("queue dedupes by idempotency key, survives storage round-trip and drops invalid entries", () => {
  let outbox = enqueue(emptyOutbox(), entry("a"));
  outbox = enqueue(outbox, entry("a"));
  outbox = enqueue(outbox, entry("b", { comment: "Niejasne." }));
  assert.equal(outbox.entries.length, 2);
  assert.deepEqual(parseOutbox(JSON.stringify(outbox)), outbox);
  const tampered = { version: 1, entries: [entry("c"), { idempotencyKey: "x" }] };
  assert.deepEqual(parseOutbox(JSON.stringify(tampered)).entries.map((item) => item.idempotencyKey), [entry("c").idempotencyKey]);
  assert.deepEqual(parseOutbox("{"), emptyOutbox());
});

test("queue is bounded and gives up after repeated failures", () => {
  let outbox = emptyOutbox();
  for (let index = 0; index < MAX_OUTBOX_ENTRIES + 2; index += 1) outbox = enqueue(outbox, entry(String(index)));
  assert.equal(outbox.entries.length, MAX_OUTBOX_ENTRIES);
  let single = enqueue(emptyOutbox(), entry("z", { attempts: MAX_SEND_ATTEMPTS - 1 }));
  single = recordFailedAttempt(single, entry("z").idempotencyKey);
  assert.equal(single.entries.length, 0);
  assert.equal(removeEntry(enqueue(emptyOutbox(), entry("y")), entry("y").idempotencyKey).entries.length, 0);
});

test("classifies delivery outcomes and reuses the same idempotency key", async () => {
  const calls = [];
  const respond = (status, body) => async (url, init) => {
    calls.push(init.headers["Idempotency-Key"]);
    return new Response(JSON.stringify(body), { status });
  };
  assert.deepEqual(await sendFeedback(entry("a"), respond(202, { feedbackId: "f-1", status: "received" })), { kind: "sent", feedbackId: "f-1" });
  assert.deepEqual(await sendFeedback(entry("a"), respond(503, { error: "feedback_unavailable" })), { kind: "retry" });
  assert.deepEqual(await sendFeedback(entry("a"), respond(400, { error: "invalid_feedback" })), { kind: "rejected" });
  assert.deepEqual(await sendFeedback(entry("a"), async () => { throw new TypeError("Failed to fetch"); }), { kind: "retry" });
  assert.ok(calls.every((key) => key === entry("a").idempotencyKey));
});
