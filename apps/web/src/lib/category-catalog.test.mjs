import assert from "node:assert/strict";
import { test } from "node:test";
import { parseCategoryCatalog } from "./category-catalog.ts";

test("accepts the complete B, C, and practical C+E catalog", () => {
  const catalog = {
    items: [
      { code: "B", name: "Samochód osobowy", scope: "theory-and-practice" },
      { code: "C", name: "Samochód ciężarowy", scope: "theory-and-practice" },
      { code: "C+E", name: "Zespół pojazdów", scope: "practical-preparation" },
    ],
  };

  assert.deepEqual(parseCategoryCatalog(catalog), catalog.items);
});

test("rejects incomplete, duplicate, or malformed catalogs", () => {
  assert.equal(parseCategoryCatalog({ items: [] }), null);
  assert.equal(parseCategoryCatalog({ items: [
    { code: "B", name: "Samochód", scope: "theory-and-practice" },
    { code: "B", name: "Powtórzona", scope: "theory-and-practice" },
    { code: "C+E", name: "Zespół", scope: "practical-preparation" },
  ] }), null);
  assert.equal(parseCategoryCatalog({ items: [
    { code: "B", name: "", scope: "theory-and-practice" },
    { code: "C", name: "Ciężarowy", scope: "theory-and-practice" },
    { code: "C+E", name: "Zespół", scope: "practical-preparation" },
  ] }), null);
});
