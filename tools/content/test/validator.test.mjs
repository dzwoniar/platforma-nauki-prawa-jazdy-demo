import assert from "node:assert/strict";
import { test } from "node:test";
import { validateMaterial } from "../validator.mjs";

const draft = {
  id: "draft-placeholder",
  category: "C+E",
  learningMode: "practical-preparation",
  topicId: "unselected-topic",
  status: "draft",
  reviewStatus: "unverified",
};

const publishablePlaceholder = {
  ...draft,
  status: "published",
  reviewStatus: "verified",
  source: {
    label: "Test-only placeholder",
    version: "test",
    url: "https://example.invalid/material",
    checkedAt: "2026-01-01",
  },
  officialContent: "Test-only placeholder question",
  officialAnswer: "Test-only placeholder answer",
  explanation: "Test-only placeholder explanation",
  reviewer: "Test reviewer",
  reviewedAt: "2026-01-01",
  rightsReview: {
    status: "cleared",
    basis: "Test-only placeholder",
    reviewer: "Test reviewer",
    checkedAt: "2026-01-01",
  },
};

test("accepts a draft that is clearly not publishable", () => {
  assert.equal(validateMaterial(draft), true);
});

test("requires verified content, rights, and source details before publication", () => {
  assert.equal(validateMaterial({ ...draft, status: "published" }), false);

  const pendingRights = structuredClone(publishablePlaceholder);
  pendingRights.rightsReview.status = "pending";
  assert.equal(validateMaterial(pendingRights), false);

  const sourceWithoutUrl = structuredClone(publishablePlaceholder);
  delete sourceWithoutUrl.source.url;
  assert.equal(validateMaterial(sourceWithoutUrl), false);
});

test("keeps C+E materials in practical preparation", () => {
  assert.equal(validateMaterial({ ...draft, learningMode: "theory" }), false);
});

test("accepts a test-only publishable-shaped placeholder", () => {
  assert.equal(validateMaterial(publishablePlaceholder), true);
});

const transferCheck = {
  scenario: "Test-only scenario",
  question: "Test-only question?",
  options: [
    { id: "a", text: "Right", correct: true, feedback: "Because." },
    { id: "b", text: "Wrong", correct: false, feedback: "Because not." },
  ],
};

test("accepts an optional transfer check with exactly one correct option", () => {
  assert.equal(validateMaterial({ ...publishablePlaceholder, transferCheck }), true, JSON.stringify(validateMaterial.errors));
  assert.equal(validateMaterial({ ...draft, transferCheck: null }), true);
});

test("rejects transfer checks without exactly one correct option or with missing feedback", () => {
  const none = { ...transferCheck, options: transferCheck.options.map((option) => ({ ...option, correct: false })) };
  const two = { ...transferCheck, options: transferCheck.options.map((option) => ({ ...option, correct: true })) };
  const single = { ...transferCheck, options: [transferCheck.options[0]] };
  const noFeedback = { ...transferCheck, options: [transferCheck.options[0], { id: "b", text: "Wrong", correct: false }] };
  for (const invalid of [none, two, single, noFeedback]) {
    assert.equal(validateMaterial({ ...draft, transferCheck: invalid }), false);
  }
});
