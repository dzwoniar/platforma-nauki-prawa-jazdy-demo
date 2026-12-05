import assert from "node:assert/strict";
import { test } from "node:test";
import { catalogueProblems, publishBlockers } from "../readiness.mjs";
import { categoryDirectory, createDraft } from "../scaffold.mjs";
import { validateMaterial } from "../validator.mjs";

test("scaffolded drafts pass the schema and start fully blocked from publication", () => {
  for (const [category, mode] of [["B", undefined], ["C", "practice"], ["C+E", undefined]]) {
    const draft = createDraft({ id: "test-draft-01", category, topicId: "test-topic", learningMode: mode });
    assert.equal(validateMaterial(draft), true, JSON.stringify(validateMaterial.errors));
    assert.equal(draft.status, "draft");
    assert.equal(draft.reviewStatus, "unverified");
    assert.ok(publishBlockers(draft).length >= 10);
  }
  assert.equal(createDraft({ id: "x", category: "C+E", topicId: "t" }).learningMode, "practical-preparation");
  assert.equal(categoryDirectory("C+E"), "c-e");
});

test("scaffold rejects unsafe ids and invalid category/mode combinations", () => {
  assert.throws(() => createDraft({ id: "../escape", category: "B", topicId: "t" }));
  assert.throws(() => createDraft({ id: "Upper Case", category: "B", topicId: "t" }));
  assert.throws(() => createDraft({ id: "ok", category: "D", topicId: "t" }));
  assert.throws(() => createDraft({ id: "ok", category: "C+E", topicId: "t", learningMode: "theory" }));
  assert.throws(() => createDraft({ id: "ok", category: "B", topicId: "t", learningMode: "practical-preparation" }));
});

test("a complete, verified and rights-cleared material has no publish blockers", () => {
  const complete = {
    ...createDraft({ id: "complete-01", category: "B", topicId: "t" }),
    reviewStatus: "verified",
    source: { label: "Test-only placeholder", version: "test", url: "https://example.invalid/s", checkedAt: "2026-01-01" },
    officialContent: "Test-only placeholder", officialAnswer: "Test-only placeholder", explanation: "Test-only placeholder",
    reviewer: "Test reviewer", reviewedAt: "2026-01-01",
    rightsReview: { status: "cleared", basis: "Test-only placeholder", reviewer: "Test reviewer", checkedAt: "2026-01-01" },
  };
  assert.deepEqual(publishBlockers(complete), []);
  assert.equal(validateMaterial({ ...complete, status: "published" }), true, JSON.stringify(validateMaterial.errors));
  assert.ok(publishBlockers({ ...complete, rightsReview: { ...complete.rightsReview, status: "pending" } }).some((b) => b.includes("prawa")));
});

test("catalogue checks catch duplicate ids and mismatched file names", () => {
  const problems = catalogueProblems([
    { file: "content/packages/b/a-01.json", material: { id: "a-01" } },
    { file: "content/packages/c/a-01.json", material: { id: "a-01" } },
    { file: "content/packages/b/wrong.json", material: { id: "b-02" } },
  ]);
  assert.equal(problems.length, 2);
  assert.ok(problems.some((p) => p.includes("już użyte")));
  assert.ok(problems.some((p) => p.includes("b-02.json")));
});

test("catalogue checks catch duplicate transfer-check option ids", async () => {
  const { catalogueProblems } = await import("../readiness.mjs");
  const material = { id: "dup-options", transferCheck: { options: [{ id: "a" }, { id: "a" }] } };
  assert.match(catalogueProblems([{ file: "content/packages/b/dup-options.json", material }]).join("\n"), /powtórzone id/);
});
