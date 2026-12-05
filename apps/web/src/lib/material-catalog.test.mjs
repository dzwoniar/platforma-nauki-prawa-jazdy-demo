import assert from "node:assert/strict";
import { test } from "node:test";
import { parseMaterialCatalog } from "./material-catalog.ts";

const material = {
  id: "test-material",
  category: "C+E",
  learningMode: "practical-preparation",
  topicId: "test-topic",
  source: { label: "Test-only placeholder", version: "test", url: "https://example.invalid/material", checkedAt: "2026-01-01" },
  officialContent: "Test-only placeholder question",
  officialAnswer: "Test-only placeholder answer",
  explanation: "Test-only placeholder explanation",
};

test("accepts a published C+E practical material", () => {
  assert.deepEqual(parseMaterialCatalog({ items: [material] }), [material]);
});

test("accepts an empty published catalog", () => {
  assert.deepEqual(parseMaterialCatalog({ items: [] }), []);
});

test("rejects unsafe, incomplete, duplicate, or mismatched materials", () => {
  assert.equal(parseMaterialCatalog({ items: [{ ...material, source: { ...material.source, url: "javascript:alert(1)" } }] }), null);
  assert.equal(parseMaterialCatalog({ items: [{ ...material, officialAnswer: "" }] }), null);
  assert.equal(parseMaterialCatalog({ items: [{ ...material, source: { ...material.source, checkedAt: "2026-02-31" } }] }), null);
  assert.equal(parseMaterialCatalog({ items: [{ ...material, learningMode: "theory" }] }), null);
  assert.equal(parseMaterialCatalog({ items: [material, material] }), null);
});

test("accepts an optional transfer check and rejects malformed ones", async () => {
  const { parseMaterialCatalog } = await import("./material-catalog.ts");
  const base = {
    id: "tc-1", category: "B", learningMode: "theory", topicId: "t",
    source: { label: "Test-only", version: "1", url: "https://example.invalid/x", checkedAt: "2026-01-01" },
    officialContent: "Q", officialAnswer: "A", explanation: "E",
  };
  const transferCheck = {
    scenario: "S", question: "Q?",
    options: [{ id: "a", text: "Yes", correct: true, feedback: "F1" }, { id: "b", text: "No", correct: false, feedback: "F2" }],
  };
  const [parsed] = parseMaterialCatalog({ items: [{ ...base, transferCheck }] });
  assert.equal(parsed.transferCheck.options.length, 2);
  assert.equal(parseMaterialCatalog({ items: [base] })[0].transferCheck, undefined);
  const twoCorrect = { ...transferCheck, options: transferCheck.options.map((option) => ({ ...option, correct: true })) };
  const duplicateIds = { ...transferCheck, options: transferCheck.options.map((option) => ({ ...option, id: "a" })) };
  for (const invalid of [twoCorrect, duplicateIds, { ...transferCheck, options: [transferCheck.options[0]] }]) {
    assert.equal(parseMaterialCatalog({ items: [{ ...base, transferCheck: invalid }] }), null);
  }
});

test("groups materials by topic in order and counts practised ones", async () => {
  const { groupByTopic } = await import("./material-catalog.ts");
  const m = (id, topicId) => ({ id, topicId });
  const groups = groupByTopic([m("a", "piesi-przejscie"), m("b", "rowerzysci"), m("c", "piesi-przejscie")], new Set(["c"]));
  assert.deepEqual(groups.map((g) => [g.label, g.materials.map((x) => x.id), g.practised]), [["Piesi", ["a", "c"], 1], ["Rowerzyści", ["b"], 0]]);
  assert.equal(groupByTopic([m("x", "nowy-temat")], new Set())[0].label, "nowy-temat");
});

test("title, illustration and category slugs", async () => {
  const { lessonTitle, categoryFromSlug, slugForCategory } = await import("./material-catalog.ts");
  assert.equal(lessonTitle({ title: "Tytuł", officialAnswer: "x" }), "Tytuł");
  assert.equal(lessonTitle({ officialAnswer: "Pierwsze zdanie. Drugie." }), "Pierwsze zdanie.");
  assert.equal(categoryFromSlug("ce"), "C+E");
  assert.equal(categoryFromSlug("x"), null);
  assert.equal(slugForCategory("C+E"), "ce");
});
