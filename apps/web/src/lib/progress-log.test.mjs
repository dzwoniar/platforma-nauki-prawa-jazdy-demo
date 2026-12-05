import assert from "node:assert/strict";
import test from "node:test";
import {
  appendProgressEvent,
  buildLocalDataExport,
  createProgressEvent,
  emptyProgressLog,
  MAX_PROGRESS_EVENTS,
  parseProgressLog,
  summarizeProgress,
} from "./progress-log.ts";

const at = (minute) => new Date(Date.UTC(2026, 11, 2, 10, minute));

test("parses empty storage as an empty log and rejects tampered entries", () => {
  assert.deepEqual(parseProgressLog(null), emptyProgressLog());
  assert.equal(parseProgressLog("{"), null);
  assert.equal(parseProgressLog(JSON.stringify({ version: 1, events: [{ eventId: "nope" }] })), null);
  const answerWithoutResult = { eventId: "11111111-1111-4111-8111-111111111111", occurredAt: at(0).toISOString(), activityType: "answer", materialId: "m-1" };
  assert.equal(parseProgressLog(JSON.stringify({ version: 1, events: [answerWithoutResult] })), null);
});

test("appending is idempotent by eventId and keeps chronological order", () => {
  const later = createProgressEvent("did-not-understand", "m-1", { now: at(5) });
  const earlier = createProgressEvent("answer", "m-1", { now: at(1), correct: true });
  let log = appendProgressEvent(emptyProgressLog(), later);
  log = appendProgressEvent(log, earlier);
  log = appendProgressEvent(log, later);
  assert.deepEqual(log.events.map((event) => event.eventId), [earlier.eventId, later.eventId]);
  assert.deepEqual(parseProgressLog(JSON.stringify(log)), log);
});

test("bounds stored history to the newest events", () => {
  let log = emptyProgressLog();
  for (let index = 0; index < MAX_PROGRESS_EVENTS + 3; index += 1) {
    log = appendProgressEvent(log, createProgressEvent("explanation-check", "m-1", { now: new Date(Date.UTC(2026, 0, 1, 0, 0, index)) }));
  }
  assert.equal(log.events.length, MAX_PROGRESS_EVENTS);
  assert.equal(log.events[0].occurredAt, new Date(Date.UTC(2026, 0, 1, 0, 0, 3)).toISOString());
});

test("marks materials for review after a mistake or not understanding, and clears after a correct answer", () => {
  let log = emptyProgressLog();
  log = appendProgressEvent(log, createProgressEvent("answer", "m-1", { now: at(1), correct: false }));
  log = appendProgressEvent(log, createProgressEvent("did-not-understand", "m-2", { now: at(2) }));
  log = appendProgressEvent(log, createProgressEvent("answer", "m-2", { now: at(3), correct: true }));
  const summary = Object.fromEntries(summarizeProgress(log).map((item) => [item.materialId, item]));
  assert.equal(summary["m-1"].needsReview, true);
  assert.equal(summary["m-2"].needsReview, false);
  assert.equal(summary["m-2"].notUnderstood, 1);
  assert.equal(summary["m-2"].correctAnswers, 1);
});

test("export contains only local settings and progress", () => {
  const log = appendProgressEvent(emptyProgressLog(), createProgressEvent("answer", "m-1", { now: at(1), correct: true }));
  const exported = buildLocalDataExport(JSON.stringify({ version: 1, category: "C" }), log, at(9));
  assert.deepEqual(Object.keys(exported).sort(), ["exportedAt", "progress", "scope", "settings"]);
  assert.equal(exported.settings.category, "C");
  assert.equal(buildLocalDataExport("{", log).settings, null);
});

test("merging local and account history counts every event once", async () => {
  const { mergeProgressLogs, parseAccountEvents, summarizeProgress } = await import("./progress-log.ts");
  const a = { eventId: "11111111-1111-4111-8111-111111111111", occurredAt: "2026-12-01T10:00:00.000Z", activityType: "answer", materialId: "m-1", correct: false };
  const b = { eventId: "22222222-2222-4222-8222-222222222222", occurredAt: "2026-12-02T10:00:00.000Z", activityType: "answer", materialId: "m-1", correct: true };
  const merged = mergeProgressLogs({ version: 1, events: [a] }, [b, a]);
  assert.deepEqual(merged.events.map((event) => event.eventId), [a.eventId, b.eventId]);
  const [summary] = summarizeProgress(merged);
  assert.equal(summary.answers, 2);
  assert.equal(summary.needsReview, false);

  assert.deepEqual(parseAccountEvents({ version: 1, events: [a, { eventId: "x" }, { ...b, materialId: undefined }] }), [a]);
  assert.equal(parseAccountEvents({ events: "nope" }), null);
});

test("scenario-check carries correct and drives needsReview", async () => {
  const { createProgressEvent, emptyProgressLog, appendProgressEvent, parseProgressEvent, summarizeProgress } = await import("./progress-log.ts");
  let log = emptyProgressLog();
  log = appendProgressEvent(log, createProgressEvent("scenario-check", "m", { correct: false, now: new Date("2026-01-01T10:00:00Z") }));
  assert.equal(summarizeProgress(log)[0].needsReview, true);
  log = appendProgressEvent(log, createProgressEvent("scenario-check", "m", { correct: true, now: new Date("2026-01-01T10:01:00Z") }));
  assert.equal(summarizeProgress(log)[0].needsReview, false);
  assert.equal(summarizeProgress(log)[0].answers, 0);
  const base = { eventId: "11111111-1111-4111-8111-111111111111", occurredAt: "2026-01-01T10:00:00Z", materialId: "m" };
  assert.equal(parseProgressEvent({ ...base, activityType: "did-not-understand", correct: true }), null);
  assert.ok(parseProgressEvent({ ...base, activityType: "scenario-check" }));
});

test("review queue lists only known materials that need review, oldest first", async () => {
  const { reviewQueue } = await import("./progress-log.ts");
  const progress = [
    { materialId: "new", answers: 1, correctAnswers: 0, notUnderstood: 0, needsReview: true, lastActivityAt: "2026-01-02T00:00:00Z" },
    { materialId: "old", answers: 1, correctAnswers: 0, notUnderstood: 0, needsReview: true, lastActivityAt: "2026-01-01T00:00:00Z" },
    { materialId: "ok", answers: 1, correctAnswers: 1, notUnderstood: 0, needsReview: false, lastActivityAt: "2026-01-01T00:00:00Z" },
    { materialId: "gone", answers: 1, correctAnswers: 0, notUnderstood: 0, needsReview: true, lastActivityAt: "2025-01-01T00:00:00Z" },
  ];
  assert.deepEqual(reviewQueue(["new", "old", "ok"], progress), ["old", "new"]);
});
