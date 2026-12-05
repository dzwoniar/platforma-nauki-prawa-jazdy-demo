import assert from "node:assert/strict";
import { test } from "node:test";
import { explanationBlocks, learningPoints, lessonAfter, lessonStatus, nextLesson, streakDays } from "./learning-stats.ts";

const p = (over) => ({ materialId: "m", answers: 0, correctAnswers: 0, notUnderstood: 0, checksPassed: 0, needsReview: false, lastActivityAt: "2026-01-01T00:00:00Z", ...over });
const ev = (activityType, occurredAt, correct) => ({ eventId: "x", occurredAt, activityType, materialId: "m", ...(correct === undefined ? {} : { correct }) });

test("lesson status from progress", () => {
  assert.equal(lessonStatus(undefined), "new");
  assert.equal(lessonStatus(p({ needsReview: true })), "review");
  assert.equal(lessonStatus(p({ checksPassed: 1 })), "mastered");
  assert.equal(lessonStatus(p({})), "started");
});

test("points and streak", () => {
  const log = { version: 1, events: [ev("scenario-check", "2026-03-10T10:00:00", true), ev("explanation-check", "2026-03-09T10:00:00"), ev("scenario-check", "2026-03-07T10:00:00", false)] };
  assert.equal(learningPoints(log), 15);
  assert.equal(streakDays(log, new Date("2026-03-10T20:00:00")), 2);
  assert.equal(streakDays(log, new Date("2026-03-11T08:00:00")), 2);
  assert.equal(streakDays(log, new Date("2026-03-13T08:00:00")), 0);
});

test("next lesson prefers oldest review, then new", () => {
  const mats = [{ id: "a" }, { id: "b" }, { id: "c" }];
  const progress = new Map([
    ["a", p({ materialId: "a", checksPassed: 1 })],
    ["b", p({ materialId: "b", needsReview: true, lastActivityAt: "2026-01-02T00:00:00Z" })],
  ]);
  assert.equal(nextLesson(mats, progress).id, "b");
  progress.set("b", p({ materialId: "b", checksPassed: 1 }));
  assert.equal(nextLesson(mats, progress).id, "c");
  progress.set("c", p({ materialId: "c", checksPassed: 1 }));
  assert.equal(nextLesson(mats, progress), null);
  assert.equal(lessonAfter(mats, "a").id, "b");
  assert.equal(lessonAfter(mats, "c"), null);
});

test("explanation blocks: text, steps and callouts", () => {
  const blocks = explanationBlocks("Zasada.\n\nCo robisz:\n1. Raz.\n2. Dwa.\n\nWyjątek: tramwaj.");
  assert.deepEqual(blocks, [
    { kind: "text", text: "Zasada." },
    { kind: "text", text: "Co robisz:" },
    { kind: "steps", items: ["Raz.", "Dwa."] },
    { kind: "callout", label: "Wyjątek", text: "tramwaj." },
  ]);
});
